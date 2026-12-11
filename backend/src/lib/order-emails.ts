import type { Db } from "mongodb";
import QRCode from "qrcode";
import { fullAddress, site } from "../content/site";
import { rupees } from "./dates";
import { GST_PERCENT } from "./gst";
import { orderState, reconcilePayment, salesOpen } from "./events";
import { records } from "./store";
import { fmtWhen } from "./time";
import type { Order, TicketedEvent } from "./types";

const POLL_MS = 5_000;
const RETRY_MS = 2 * 60_000;
// End retries before Resend's 24-hour idempotency window expires.
const RETRY_WINDOW_MS = 23 * 60 * 60_000;
const writeConcern = { w: "majority" } as const;
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[char]!));

function emailConfig() {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) return;
  const from = process.env.RESEND_FROM_EMAIL?.trim();
  const publicSite = URL.parse(process.env.PUBLIC_SITE_URL?.trim() ?? "");
  if (!from || !publicSite || !["http:", "https:"].includes(publicSite.protocol)) {
    console.warn("[order emails] Set RESEND_FROM_EMAIL and PUBLIC_SITE_URL in the backend environment to enable delivery.");
    return;
  }
  return { key, from, origin: publicSite.origin };
}

async function confirmation(order: Order, event: TicketedEvent, origin: string) {
  const ticketsUrl = new URL(`/tickets/${encodeURIComponent(order.ref)}`, origin);
  ticketsUrl.searchParams.set("k", order.token);
  const details = [
    `Booking reference: ${order.ref}`,
    `${fmtWhen(event.startsAt, event.endsAt, event.dateOnly)}${event.dateOnly ? " · Event time to be announced" : " IST"}`,
    `${site.legalName}, ${fullAddress()}`,
    order.amount
      ? `Paid: ${rupees(order.amount)}${order.gst ? ` (${rupees(order.subtotal ?? order.amount - order.gst)} + ${rupees(order.gst)} GST at ${GST_PERCENT}%)` : ""}`
      : "Free booking",
  ];
  const passes = await Promise.all(order.tickets.map(async (ticket) => {
    // The public site forwards this check-in path to the configured staff dashboard.
    const checkIn = new URL("/admin/check-in", origin);
    checkIn.searchParams.set("code", ticket.code);
    const qr = await QRCode.toBuffer(checkIn.href, { width: 256, errorCorrectionLevel: "M" });
    return {
      label: `${ticket.tierName} · Admits ${ticket.admits} · ${ticket.code}`,
      attachment: { filename: `${ticket.code}.png`, content: qr.toString("base64"), content_id: ticket.code },
    };
  }));
  const intro = `Hi ${order.name}, your booking for ${event.title} is confirmed.`;
  const instructions = event.status === "cancelled" || event.deletedAt
    ? "This event is unavailable. Contact the front desk with your booking reference."
    : "Show each QR ticket at the entrance. You can also open or print your passes using your private link.";

  return {
    subject: `Your tickets for ${event.title}`,
    text: [intro, details.join("\n"), instructions, ...passes.map(({ label }) => label), ticketsUrl.href].join("\n\n"),
    html: [
      `<p>${escapeHtml(intro)}</p>`,
      `<p>${details.map(escapeHtml).join("<br>")}</p>`,
      `<p>${escapeHtml(instructions)}</p>`,
      `<p><a href="${escapeHtml(ticketsUrl.href)}">Open your tickets</a></p>`,
      ...passes.map(({ label, attachment }) =>
        `<p>${escapeHtml(label)}<br><img src="cid:${escapeHtml(attachment.content_id)}" width="192" height="192" alt="${escapeHtml(label)}"></p>`),
    ].join(""),
    attachments: passes.map(({ attachment }) => attachment),
  };
}

function unpaidReminder(order: Order, event: TicketedEvent, origin: string) {
  const eventUrl = new URL(`/events/${encodeURIComponent(event.slug)}`, origin);
  const statusUrl = new URL(`/tickets/${encodeURIComponent(order.ref)}`, origin);
  statusUrl.searchParams.set("k", order.token);
  const intro = `Hi ${order.name}, payment for ${event.title} (booking ${order.ref}) was not completed, so your ticket hold has ended.`;
  const nextStep = "If your account was debited, check your booking status before trying again.";

  return {
    subject: `Payment incomplete for ${event.title}`,
    text: [intro, nextStep, `Check booking status: ${statusUrl.href}`, `Book again: ${eventUrl.href}`].join("\n\n"),
    html: [
      `<p>${escapeHtml(intro)}</p>`,
      `<p>${escapeHtml(nextStep)}</p>`,
      `<p><a href="${escapeHtml(statusUrl.href)}">Check booking status</a></p>`,
      `<p><a href="${escapeHtml(eventUrl.href)}">Book again</a></p>`,
    ].join(""),
  };
}

export function startOrderEmails(db: Db) {
  const config = emailConfig();
  if (!config) return;
  const { key, from, origin } = config;
  const orders = records(db, "orders");
  const events = records(db, "events");
  const dueField = "data.emailDelivery.nextAttemptAt";

  async function deliver(order: Order, now: number) {
    const delivery = order.emailDelivery!;
    const match = { _id: order.ref, [dueField]: delivery.nextAttemptAt, "data.emailDelivery.kind": delivery.kind };
    const complete = () => orders.updateOne(match, { $unset: { "data.emailDelivery": "" } }, { writeConcern });
    try {
      const event = (await events.findOne({ _id: order.eventId }))?.data;
      if (!order.email || !event || now - Date.parse(delivery.firstAttemptAt!) >= RETRY_WINDOW_MS) {
        await complete();
        return;
      }

      const confirmed = delivery.kind === "confirmation";
      const status = orderState(order, now);
      const eligible = confirmed
        ? status === "paid" && order.tickets.length > 0
        : (status === "expired" || status === "cancelled") && Boolean(order.razorpayOrderId) && salesOpen(event, now);
      if (!eligible) {
        await complete();
        return;
      }
      if (!confirmed && !(await reconcilePayment(order)).unpaid) return;

      const message = confirmed ? await confirmation(order, event, origin) : unpaidReminder(order, event, origin);
      // Payment verification may have replaced a reminder while Razorpay was being checked.
      const statuses = confirmed ? ["paid"] : ["pending", "cancelled"];
      if (!await orders.findOne({ ...match, "data.status": { $in: statuses } }, { projection: { _id: 1 } })) return;
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
          "Idempotency-Key": `order-${delivery.kind}/${order.ref}`,
        },
        body: JSON.stringify({ from, to: [order.email], ...message }),
        signal: AbortSignal.timeout(10_000),
      });
      await response.body?.cancel().catch(() => undefined);
      if (!response.ok) throw new Error(`Resend returned HTTP ${response.status}.`);
      await complete();
    } catch (error) {
      console.error("[order emails] delivery failed", order.ref, delivery.kind, error);
    }
  }

  async function poll() {
    let waitMs = POLL_MS;
    try {
      const now = Date.now();
      const nowIso = new Date(now).toISOString();
      // Move the due time while claiming so another backend instance can't take the same email.
      const claimed = await orders.findOneAndUpdate({ [dueField]: { $lte: nowIso } }, [{
        $set: {
          [dueField]: new Date(now + RETRY_MS).toISOString(),
          "data.emailDelivery.firstAttemptAt": { $ifNull: ["$data.emailDelivery.firstAttemptAt", nowIso] },
        },
      }], { sort: { [dueField]: 1 }, returnDocument: "after", writeConcern });
      if (claimed) {
        waitMs = 1_000;
        await deliver(claimed.data, now);
      }
    } catch (error) {
      console.error("[order emails] queue check failed", error);
    } finally {
      setTimeout(poll, waitMs).unref();
    }
  }

  void orders.createIndex({ [dueField]: 1 }, { sparse: true })
    .catch((error) => console.error("[order emails] index setup failed", error))
    .then(poll);
}
