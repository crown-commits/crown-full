import { randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { CopyObjectCommand, DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { RequestHandler } from "express";
import { eventMediaKey, eventMediaPrefix } from "./lib/event-media";
import { OrderError } from "./lib/events";

export const mediaFormats = {
  jpg: "image/jpeg", png: "image/png", webp: "image/webp", avif: "image/avif", gif: "image/gif",
  mp4: "video/mp4", webm: "video/webm",
} as const;
const cacheControl = "public, max-age=31536000, immutable";
const maxSize = (mime: string) => (mime.startsWith("video/") ? 100 : 15) * 1024 * 1024;
const timeout = () => ({ abortSignal: AbortSignal.timeout(30_000) });

function createR2() {
  const accountId = process.env.R2_ACCOUNT_ID?.trim();
  const bucket = process.env.R2_BUCKET_NAME?.trim();
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
  if (!accountId || !bucket || !accessKeyId || !secretAccessKey) throw new OrderError("Configure Cloudflare R2 on the API server to upload media.", 503);
  return {
    bucket,
    client: new S3Client({
      region: "auto",
      endpoint: process.env.R2_ENDPOINT || `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId, secretAccessKey },
      forcePathStyle: Boolean(process.env.R2_ENDPOINT),
      requestChecksumCalculation: "WHEN_REQUIRED",
    }),
  };
}

let storage: ReturnType<typeof createR2> | undefined;
export const r2 = () => (storage ??= createR2());
export const objectKey = (key: string) => `events/${key}`;

function missing(error: unknown) {
  return error instanceof Error && (error.name === "NoSuchKey" || error.name === "NotFound");
}

export function eventMediaMime(key: string) {
  const ext = key.split(".").at(-1) as keyof typeof mediaFormats;
  return mediaFormats[ext];
}

function finalKey(key: unknown): string {
  if (typeof key !== "string" || !eventMediaKey.test(key)) throw new OrderError("Invalid media reference.", 422);
  return key;
}

export async function prepareMediaUpload(mime: unknown, size: unknown) {
  const format = Object.entries(mediaFormats).find(([, value]) => value === mime);
  if (!format) throw new OrderError("Choose a JPEG, PNG, WebP, AVIF, GIF, MP4 or WebM file.", 422);
  const [extension, contentType] = format;
  if (typeof size !== "number" || !Number.isSafeInteger(size) || size <= 0 || size > maxSize(contentType)) {
    throw new OrderError("Images can be up to 15 MB and videos up to 100 MB.", 422);
  }
  const { client, bucket } = r2();
  const key = `r2-${randomUUID()}.${extension}`;
  const url = await getSignedUrl(client, new PutObjectCommand({
    Bucket: bucket, Key: `staging/${key}`, ContentType: contentType, ContentLength: size,
  }), { expiresIn: 600, signableHeaders: new Set(["content-type", "content-length"]) });
  return { key, url, contentType };
}

export async function finishMediaUpload(rawKey: unknown) {
  const key = finalKey(rawKey);
  const mime = eventMediaMime(key);
  const { client, bucket } = r2();
  const before = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: objectKey(key) }), timeout())
    .catch((error) => { if (!missing(error)) throw error; return null; });
  if (!before) {
    const temporary = `staging/${key}`;
    const source = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: temporary }), timeout())
      .catch((error) => { if (!missing(error)) throw error; return null; });
    if (!source || source.ContentType !== mime || !source.ContentLength || source.ContentLength > maxSize(mime)) {
      throw new OrderError("The upload is incomplete or its file format could not be verified.", 422);
    }
    await client.send(new CopyObjectCommand({
      Bucket: bucket, CopySource: `${bucket}/${temporary}`, CopySourceIfMatch: source.ETag, Key: objectKey(key),
      MetadataDirective: "REPLACE", ContentType: mime, CacheControl: cacheControl,
    }), timeout());
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: temporary }), timeout())
      .catch((error) => console.error("[media staging]", error));
  }
  return {
    src: `${eventMediaPrefix}${key}`, width: 1600, height: 900, alt: "",
    kind: mime.startsWith("video/") ? "video" as const : "image" as const,
  };
}

export const serveEventMedia: RequestHandler = async (req, res) => {
  const key = req.params.key;
  if (typeof key !== "string" || !eventMediaKey.test(key)) {
    res.sendStatus(404);
    return;
  }
  const { client, bucket } = r2();
  const range = req.get("range");
  const ifNoneMatch = req.get("if-none-match");
  const input = { Bucket: bucket, Key: objectKey(key), Range: range, IfNoneMatch: ifNoneMatch };
  try {
    const file = req.method === "HEAD"
      ? await client.send(new HeadObjectCommand(input), timeout())
      : await client.send(new GetObjectCommand(input), timeout());
    res.status(file.ContentRange ? 206 : 200).set({
      "Content-Type": eventMediaMime(key),
      "Cache-Control": cacheControl,
      "X-Content-Type-Options": "nosniff",
      "Accept-Ranges": "bytes",
      ...(file.ETag ? { ETag: file.ETag } : {}),
      ...(file.ContentLength === undefined ? {} : { "Content-Length": String(file.ContentLength) }),
      ...(file.ContentRange ? { "Content-Range": file.ContentRange } : {}),
    });
    if ("Body" in file && file.Body instanceof Readable) {
      try {
        await pipeline(file.Body, res);
      } catch (error) {
        if (!req.destroyed) throw error;
      }
    } else res.end();
  } catch (error) {
    if (missing(error)) res.sendStatus(404);
    else if (error instanceof Error && error.name === "NotModified") res.status(304).end();
    else if (error instanceof Error && error.name === "InvalidRange") res.sendStatus(416);
    else throw error;
  }
};
