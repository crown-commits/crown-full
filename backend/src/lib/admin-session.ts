import crypto from "node:crypto";

export const ADMIN_COOKIE = "cp_admin";
export const ADMIN_TTL_MS = 12 * 60 * 60 * 1000;

function adminPassword() {
  return process.env.ADMIN_PASSWORD || (process.env.NODE_ENV === "production" ? null : "crownpalace-dev");
}

function sign(value: string) {
  const secret = process.env.SESSION_SECRET || `cp:${adminPassword() ?? ""}`;
  return crypto.createHmac("sha256", secret).update(value).digest("base64url");
}

function safeEqual(a: string, b: string) {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function adminEnabled() {
  return adminPassword() !== null;
}

export function validAdminSession(token?: string) {
  if (!adminEnabled() || !token) return false;
  const [expiry, signature, extra] = token.split(".");
  return !extra && /^\d+$/.test(expiry) && Number(expiry) > Date.now() &&
    Boolean(signature) && safeEqual(signature, sign(expiry));
}

export function createAdminSession(password: string) {
  const expected = adminPassword();
  if (!expected || !safeEqual(password, expected)) return null;
  const expiry = String(Date.now() + ADMIN_TTL_MS);
  return `${expiry}.${sign(expiry)}`;
}

export function previewToken(id: string) {
  const expiry = String(Date.now() + 30 * 60 * 1000);
  return `${expiry}.${sign(`preview:${id}:${expiry}`)}`;
}

export function validPreview(id: string, token: unknown) {
  if (!adminEnabled() || typeof token !== "string") return false;
  const [expiry, signature, extra] = token.split(".");
  return !extra && /^\d+$/.test(expiry) && Number(expiry) > Date.now() && Boolean(signature) &&
    safeEqual(signature, sign(`preview:${id}:${expiry}`));
}
