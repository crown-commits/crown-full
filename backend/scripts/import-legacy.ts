import { readFile } from "node:fs/promises";
import { basename, dirname, resolve } from "node:path";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { config } from "dotenv";
import { objectKey, r2 } from "../src/event-images";
import { connectStore, mutateDB } from "../src/lib/store";
import type { DB, EventImage } from "../src/lib/types";

async function main() {
  config({ path: [".env.local", ".env"], quiet: true });
  const args = process.argv.slice(2);
  const input = resolve(args.find((arg) => !arg.startsWith("--")) || "../data/bookings.json");
  const includeDemo = args.includes("--include-demo");
  const data = JSON.parse(await readFile(input, "utf8")) as Partial<DB>;
  const keep = <T extends { source?: string }>(items: T[] = []) => items.filter((item) => includeDemo || item.source !== "demo");
  const legacy: DB = {
    events: keep(data.events), orders: keep(data.orders),
  };
  const uploaded = new Map<string, string>();
  async function migrateMedia(media: EventImage) {
    if (!/^\/event-media\/local-[a-f0-9-]{36}\.webp$/.test(media.src)) return;
    const previous = uploaded.get(media.src);
    if (previous) {
      media.src = previous;
      return;
    }
    const local = basename(media.src);
    const key = local.replace(/^local-/, "r2-");
    const bytes = await readFile(resolve(dirname(input), "event-media", local));
    const { client, bucket } = r2();
    await client.send(new PutObjectCommand({ Bucket: bucket, Key: objectKey(key), Body: bytes, ContentType: "image/webp" }));
    uploaded.set(media.src, `/event-media/${key}`);
    media.src = `/event-media/${key}`;
  }

  const { client } = await connectStore();
  try {
    for (const event of legacy.events) {
      if (event.image) await migrateMedia(event.image);
      for (const media of event.gallery ?? []) await migrateMedia(media);
    }
    const counts = await mutateDB((db) => {
      function merge<T>(target: T[], source: T[], key: (item: T) => string) {
        const keys = new Set(target.map(key));
        const before = target.length;
        for (const item of source) {
          const id = key(item);
          if (!keys.has(id)) {
            target.push(item);
            keys.add(id);
          }
        }
        return target.length - before;
      }
      const existingSlugs = new Set(db.events.map((event) => event.slug));
      const events = merge(db.events, legacy.events.filter((event) => !existingSlugs.has(event.slug)), (event) => event.id);
      const eventIds = new Set(db.events.map((event) => event.id));
      return {
        events,
        orders: merge(db.orders, legacy.orders.filter((order) => eventIds.has(order.eventId)), (order) => order.ref),
      };
    });
    console.log("Imported records", counts);
  } finally {
    await client.close();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
