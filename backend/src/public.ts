import express from "express";
import { validPreview } from "./lib/admin-session";
import { availability, getEventBySlug, headlineEvent, priceFrom, salesOpen, summarise, upcomingEvents } from "./lib/events";
import { readDB } from "./lib/store";

export const publicRoutes = express.Router();
publicRoutes.use((_req, res, next) => { res.set("Cache-Control", "no-store"); next(); });
//ok
publicRoutes.get("/events", async (_req, res) => {
  const db = await readDB();
  const now = Date.now();
  const upcoming = upcomingEvents(db, now);
  res.json({ now, featuredId: headlineEvent(upcoming)?.id ?? null, list: upcoming.map((event) => summarise(db, event, now)) });
});

publicRoutes.get("/events/:slug", async (req, res) => {
  const db = await readDB();
  const requested = db.events.find((event) => event.slug === req.params.slug && !event.deletedAt);
  const preview = Boolean(requested && validPreview(requested.id, req.query.preview));
  const event = preview ? requested : getEventBySlug(db, req.params.slug);
  if (!event) return res.status(404).json({ error: "Event not found." });
  const now = Date.now();
  return res.json({
    event, preview, now, inventory: availability(db, event, now), open: !preview && salesOpen(event, now),
    from: priceFrom(event),
    others: upcomingEvents(db, now).filter((other) => other.id !== event.id).slice(0, 3).map((other) => summarise(db, other, now)),
  });
});
