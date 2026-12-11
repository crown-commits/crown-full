import express, { type Request } from "express";
import { adminEnabled, ADMIN_TTL_MS, createAdminSession, previewToken, validAdminSession } from "./lib/admin-session";
import { availability, orderState } from "./lib/events";
import { readDB } from "./lib/store";
import { throttled } from "./lib/throttle";
import type { Order } from "./lib/types";
import { checkInTicket, deleteEvent, saveEvent } from "./event-editor";
import { finishMediaUpload, prepareMediaUpload } from "./event-images";

export const staffRoutes = express.Router();
const json = express.json({ limit: "320kb" });
const bearer = (req: Request) => req.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
const text = (value: unknown) => typeof value === "string" ? value.trim() : "";
staffRoutes.use((_req, res, next) => { res.set("Cache-Control", "no-store"); next(); });

staffRoutes.get("/session", (req, res) => {
  res.json({ enabled: adminEnabled(), signedIn: validAdminSession(bearer(req)) });
});

staffRoutes.post("/session", json, async (req, res) => {
  if (!adminEnabled()) return res.status(503).json({ error: "Staff access is disabled." });
  if (throttled(`staff-sign-in:${req.ip}`, 30)) return res.status(429).json({ error: "Too many sign-in attempts. Try again later." });
  const token = createAdminSession(text(req.body?.password));
  if (!token) {
    await new Promise((resolve) => setTimeout(resolve, 600));
    return res.status(401).json({ error: "Incorrect password." });
  }
  return res.json({ token, maxAge: ADMIN_TTL_MS / 1000 });
});

staffRoutes.use((req, res, next) => {
  if (!validAdminSession(bearer(req))) return res.status(401).json({ error: "Sign in to the events dashboard to continue." });
  next();
});

function staffOrder({ token: _token, emailDelivery: _emailDelivery, ...record }: Order) {
  return record;
}

staffRoutes.get("/dashboard", async (_req, res) => {
  const db = await readDB();
  const { events, orders } = db;
  const now = Date.now();
  res.json({
    now, events, orders: orders.map((order) => ({ ...staffOrder(order), displayStatus: orderState(order, now) })),
    inventory: Object.fromEntries(events.map((event) => [event.id, availability(db, event, now)])),
  });
});

staffRoutes.post("/events/media", json, async (req, res) => {
  res.status(201).json(await prepareMediaUpload(req.body?.mime, req.body?.size));
});

staffRoutes.post("/events/media/complete", json, async (req, res) => {
  res.status(201).json({ image: await finishMediaUpload(req.body?.key) });
});

staffRoutes.post("/events/check-in", json, async (req, res) => {
  const code = text(req.body?.code).toUpperCase();
  if (!/^CPT-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(code)) {
    return res.status(422).json({ error: "Enter the ticket code printed below the QR code." });
  }
  return res.json(await checkInTicket(code));
});

staffRoutes.get("/events/:id/preview", async (req, res) => {
  const { events } = await readDB();
  const event = events.find((item) => item.id === req.params.id && !item.deletedAt);
  if (!event) return res.status(404).json({ error: "Event not found." });
  return res.json({ slug: event.slug, token: previewToken(event.id) });
});

staffRoutes.post("/events", json, async (req, res) => {
  res.status(201).json({ event: await saveEvent(undefined, req.body) });
});

staffRoutes.put("/events/:id", json, async (req, res) => {
  res.json({ event: await saveEvent(req.params.id, req.body) });
});

staffRoutes.delete("/events/:id", json, async (req, res) => {
  await deleteEvent(req.params.id, req.body?.updatedAt);
  res.json({ ok: true });
});
