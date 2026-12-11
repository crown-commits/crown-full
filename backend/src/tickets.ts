import express, { type Request } from "express";
import { addDays } from "./lib/dates";
import {
  attachRazorpayOrder, cancelPendingOrder, createOrder, HOLD_MINUTES, markPaid, OrderError,
  orderState, reconcile, tokenMatches, validateOrder,
} from "./lib/events";
import {
  createRazorpayOrder, ensureCaptured, razorpayConfigured, razorpayKeyId,
  verifyPaymentSignature, verifyWebhookSignature,
} from "./lib/razorpay";
import { rupees } from "./lib/dates";
import { GST_PERCENT, toPaise, withGst } from "./lib/gst";
import { readDB } from "./lib/store";
import { throttled } from "./lib/throttle";
import { icsStamp, istDate } from "./lib/time";
import { fullAddress, site } from "./content/site";

export const ticketRoutes = express.Router();
const json = express.json({ limit: "24kb" });
const text = (value: unknown) => typeof value === "string" ? value : "";

async function buyerOrder(ref: unknown, token: unknown) {
  if (typeof ref !== "string" || typeof token !== "string" || !ref || !token) return undefined;
  const { orders } = await readDB();
  return orders.find((order) => order.ref === ref && tokenMatches(token, order.token));
}

function clientAddress(req: Request) {
  return req.ip ?? "local";
}

ticketRoutes.post("/orders", json, async (req, res) => {
  res.set("Cache-Control", "no-store");
  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
    return res.status(400).json({ error: "Send the booking as JSON." });
  }
  if (text(req.body.company).trim()) return res.status(400).json({ error: "Request rejected." });
  if (throttled(`orders:${clientAddress(req)}`, 20)) {
    return res.status(429).json({ error: "Too many attempts from this connection. Try again in a while." });
  }
  const input = validateOrder(req.body);
  if (!input.ok) return res.status(422).json({ errors: input.errors });

  let order;
  try {
    order = await createOrder(input.data);
  } catch (error) {
    if (error instanceof OrderError) return res.status(error.status).json({ error: error.message });
    throw error;
  }
  if (order.amount === 0) return res.status(201).json({ ref: order.ref, token: order.token, free: true });
  if (!razorpayConfigured()) {
    await cancelPendingOrder(order.ref);
    return res.status(503).json({ error: "Online payment is currently unavailable. Contact the front desk to book." });
  }

  const { events } = await readDB();
  const event = events.find((item) => item.id === order.eventId)!;
  const { subtotal, gst } = order.subtotal === undefined ? withGst(order.amount) : { subtotal: order.subtotal, gst: order.gst ?? 0 };
  const passes = order.items.map((item) => `${item.qty} × ${item.name}`).join(", ");
  // Razorpay shows this under the merchant name, so guests see how the total is made up.
  const description = `${passes} · ${rupees(subtotal)} + ${rupees(gst)} GST (${GST_PERCENT}%)`.slice(0, 255);
  try {
    const rzp = await createRazorpayOrder(toPaise(order.amount), order.ref, {
      ref: order.ref, event: event.slug, passes: passes.slice(0, 250),
      subtotal: rupees(subtotal), gst: `${rupees(gst)} (${GST_PERCENT}%)`, total: rupees(order.amount),
    });
    await attachRazorpayOrder(order.ref, rzp.id);
    return res.status(201).json({
      ref: order.ref, token: order.token, keyId: razorpayKeyId(), razorpayOrderId: rzp.id,
      amount: rzp.amount, currency: rzp.currency, description, eventTitle: event.title, holdMinutes: HOLD_MINUTES,
      subtotal, gst, total: order.amount, gstPercent: GST_PERCENT,
      prefill: { name: order.name, contact: order.phone, email: order.email ?? undefined },
    });
  } catch (error) {
    console.error("[orders] Razorpay order failed", order.ref, error);
    await cancelPendingOrder(order.ref);
    return res.status(502).json({ error: "Payment could not be started. Try again in a minute." });
  }
});

ticketRoutes.post("/orders/verify", json, async (req, res) => {
  res.set("Cache-Control", "no-store");
  const order = await buyerOrder(req.body?.ref, req.body?.token);
  if (!order) return res.status(404).json({ error: "Booking not found." });
  const orderId = text(req.body.razorpay_order_id);
  const payment = text(req.body.razorpay_payment_id);
  if (order.razorpayOrderId !== orderId || !verifyPaymentSignature(orderId, payment, text(req.body.razorpay_signature))) {
    return res.status(400).json({ error: "The payment could not be verified." });
  }
  if (order.status === "paid" || order.status === "refunded") return res.json({ ok: true, status: order.status });
  try {
    await ensureCaptured(payment, toPaise(order.amount), orderId);
  } catch (error) {
    console.error("[orders] Payment confirmation pending", order.ref, error);
    return res.status(202).json({ status: "pending" });
  }
  const paid = await markPaid({ ref: order.ref }, payment);
  return res.json({ ok: true, status: paid?.status });
});

ticketRoutes.get("/orders/status", async (req, res) => {
  res.set("Cache-Control", "no-store");
  const order = await buyerOrder(req.query.ref, req.query.k);
  if (!order) return res.status(404).json({ error: "Booking not found." });
  return res.json({ status: orderState(await reconcile(order)) });
});

ticketRoutes.get("/tickets/:ref", async (req, res) => {
  const order = await buyerOrder(req.params.ref, req.query.k);
  if (!order) return res.status(404).json({ error: "Booking not found." });
  const [checked, db] = await Promise.all([reconcile(order), readDB()]);
  const event = db.events.find((item) => item.id === checked.eventId);
  if (!event) return res.status(404).json({ error: "Event not found." });
  return res.json({
    order: { ...checked, token: undefined, emailDelivery: undefined }, status: orderState(checked),
    event: { slug: event.slug, title: event.title, startsAt: event.startsAt, endsAt: event.endsAt, dateOnly: event.dateOnly,
      cancelled: event.status === "cancelled" || Boolean(event.deletedAt) },
  });
});

const escapeCalendar = (value: string) => value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");

ticketRoutes.get("/orders/ics", async (req, res) => {
  const order = await buyerOrder(req.query.ref, req.query.k);
  if (!order || order.status !== "paid") return res.sendStatus(404);
  const { events } = await readDB();
  const event = events.find((item) => item.id === order.eventId);
  if (!event) return res.sendStatus(404);
  const startDate = istDate(event.startsAt);
  const timing = event.dateOnly ? [
    `DTSTART;VALUE=DATE:${startDate.replaceAll("-", "")}`,
    `DTEND;VALUE=DATE:${addDays(startDate, 1).replaceAll("-", "")}`,
  ] : [`DTSTART:${icsStamp(event.startsAt)}`, `DTEND:${icsStamp(event.endsAt)}`];
  const calendar = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Crown Palace Sagar//Tickets//EN", "CALSCALE:GREGORIAN", "BEGIN:VEVENT",
    `UID:${order.ref}@crownpalace`, `DTSTAMP:${icsStamp(new Date().toISOString())}`,
    ...timing, `SUMMARY:${escapeCalendar(event.title)}`,
    `LOCATION:${escapeCalendar(`${site.legalName}, ${fullAddress()}`)}`,
    `DESCRIPTION:${escapeCalendar(`Booking ${order.ref}. ${order.tickets.length} ticket(s).`)}`,
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  return res.set("Content-Type", "text/calendar; charset=utf-8")
    .set("Content-Disposition", `attachment; filename="${event.slug}.ics"`).send(calendar);
});

ticketRoutes.post("/orders/cancel", json, async (req, res) => {
  res.set("Cache-Control", "no-store");
  const order = await buyerOrder(req.body?.ref, req.body?.token);
  if (!order) return res.status(404).json({ error: "Booking not found." });
  const checked = await reconcile(order);
  const status = checked.status === "pending" ? await cancelPendingOrder(order.ref) : checked.status;
  return res.json({ status });
});

type RazorpayHook = {
  event: string;
  payload?: {
    payment?: { entity?: { id: string; order_id: string; status: string; amount: number } };
    order?: { entity?: { id: string; status: string; amount_paid: number } };
  };
};

ticketRoutes.post("/razorpay/webhook", express.raw({ type: "application/json", limit: "256kb" }), async (req, res) => {
  if (!process.env.RAZORPAY_WEBHOOK_SECRET) return res.status(404).json({ error: "Webhook not configured." });
  const raw = Buffer.isBuffer(req.body) ? req.body.toString("utf8") : "";
  if (!raw || !verifyWebhookSignature(raw, req.get("x-razorpay-signature") ?? "")) {
    return res.status(400).json({ error: "Bad signature." });
  }
  let hook: RazorpayHook;
  try {
    hook = JSON.parse(raw);
  } catch {
    return res.status(400).json({ error: "Invalid webhook data." });
  }
  const payment = hook?.payload?.payment?.entity;
  const entity = hook?.payload?.order?.entity;
  const orderId = entity?.id ?? payment?.order_id;
  if (orderId && (hook.event === "payment.captured" || hook.event === "order.paid")) {
    const { orders } = await readDB();
    const order = orders.find((item) => item.razorpayOrderId === orderId);
    if (order && (payment?.status === "captured" && payment.amount === toPaise(order.amount) ||
      entity?.status === "paid" && entity.amount_paid === toPaise(order.amount))) {
      await markPaid({ ref: order.ref }, payment?.id ?? null);
    }
  }
  return res.json({ ok: true });
});

