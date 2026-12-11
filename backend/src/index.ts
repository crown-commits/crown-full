import { config } from "dotenv";
import express, { type ErrorRequestHandler } from "express";
import { connectStore } from "./lib/store";
import { OrderError } from "./lib/events";
import { GST_PERCENT } from "./lib/gst";
import { startOrderEmails } from "./lib/order-emails";
import { staffRoutes } from "./staff";
import { ticketRoutes } from "./tickets";
import { publicRoutes } from "./public";
import { serveEventMedia } from "./event-images";

async function start() {
  const dev = process.argv.includes("--dev");
  if (!process.env.NODE_ENV) Object.assign(process.env, { NODE_ENV: dev ? "development" : "production" });
  config({ path: [".env.local", ".env"], quiet: true });
  const { db } = await connectStore();
  const app = express();
  app.disable("x-powered-by");
  const hops = Number(process.env.TRUST_PROXY_HOPS ?? 0);
  if (Number.isSafeInteger(hops) && hops > 0) app.set("trust proxy", hops);

  app.get("/api/health", async (_req, res) => {
    await db.command({ ping: 1 });
    res.json({ ok: true, gstPercent: GST_PERCENT });
  });
  app.use("/api", publicRoutes, ticketRoutes);
  app.use("/api/staff", staffRoutes);
  app.get("/event-media/:key", serveEventMedia);

  const handleError: ErrorRequestHandler = (error, _req, res, next) => {
    if (res.headersSent) return next(error);
    if (error instanceof OrderError) {
      res.status(error.status).json({ error: error.message });
      return;
    }
    if (error.status === 400 || error.status === 413) {
      res.status(error.status).json({ error: error.status === 413 ? "The request is too large." : "The request could not be read." });
      return;
    }
    console.error("[express]", error);
    res.status(500).json({ error: "Something went wrong. Please try again." });
  };
  app.use(handleError);
  const port = Number(process.env.PORT || 5000);
  app.listen(port, process.env.HOST || "0.0.0.0", () => console.log(`Crown Palace API is listening on port ${port}`))
    .on("error", (error) => { console.error(error); process.exit(1); });
  startOrderEmails(db);
}

start().catch((error) => { console.error(error); process.exit(1); });
