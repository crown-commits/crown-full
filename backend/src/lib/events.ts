import crypto from "node:crypto";
import { normalisePhone } from "./phone";
import { ensureCaptured, orderPayments } from "./razorpay";
import { mutateDB } from "./store";
import type { DB, Order, OrderItem, Ticket, TicketedEvent } from "./types";

/** Seats stay held this long while the visitor pays. Checkout closes a minute earlier. */
export const HOLD_MINUTES = 15;
export const MAX_TICKETS_PER_ORDER = 10;

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
function randomCode(n: number) {
  return Array.from(crypto.randomBytes(n), (b) => ALPHABET[b % ALPHABET.length]).join("");
}

// ───────── Reading ─────────

/** Published events that haven't ended, soonest first. */
export function upcomingEvents(db: DB, now = Date.now()): TicketedEvent[] {
  return db.events
    .filter((e) => !e.deletedAt && e.status === "published" && Date.parse(e.endsAt) > now)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

/** The event to put in front of visitors: the next featured one, else simply the next one. */
export function headlineEvent(list: TicketedEvent[]): TicketedEvent | null {
  return list.find((e) => e.featured) ?? list[0] ?? null;
}

export function getEventBySlug(db: DB, slug: string) {
  return db.events.find((e) => e.slug === slug && !e.deletedAt && e.status !== "draft");
}

export type TierAvailability = Record<string, { sold: number; held: number; remaining: number }>;

function holding(o: Order, now: number) {
  return o.status === "pending" && Date.parse(o.holdExpiresAt) > now;
}

export function availability(db: DB, event: TicketedEvent, now = Date.now(), excludeRef?: string): TierAvailability {
  const out: TierAvailability = {};
  for (const t of event.tiers) out[t.id] = { sold: 0, held: 0, remaining: t.capacity };
  for (const o of db.orders) {
    if (o.eventId !== event.id || o.ref === excludeRef) continue;
    const paid = o.status === "paid";
    const held = holding(o, now);
    if (!paid && !held) continue;
    for (const it of o.items) {
      const a = out[it.tierId];
      if (!a) continue;
      if (paid) a.sold += it.qty;
      else a.held += it.qty;
    }
  }
  for (const t of event.tiers) out[t.id].remaining = Math.max(0, t.capacity - out[t.id].sold - out[t.id].held);
  return out;
}

export function salesOpen(event: TicketedEvent, now = Date.now()) {
  return !event.deletedAt && event.status === "published" && Date.parse(event.endsAt) > now;
}

/** Lowest paid price, so a free children's pass doesn't make a paid event look free. */
export function priceFrom(event: TicketedEvent) {
  const paid = event.tiers.filter((t) => t.price > 0).map((t) => t.price);
  return paid.length ? Math.min(...paid) : 0;
}

/** A small, serialisable summary for cards and client components. */
export type EventSummary = {
  id: string;
  slug: string;
  title: string;
  teaser: string;
  startsAt: string;
  endsAt: string;
  image: TicketedEvent["image"];
  featured: boolean;
  category: string | undefined;
  theme: TicketedEvent["theme"];
  priceFrom: number;
  remaining: number;
  capacity: number;
  soldOut: boolean;
  /** "Family table for four: 9 left" when a tier is nearly gone. */
  lowNote: string | null;
};

export function summarise(db: DB, e: TicketedEvent, now = Date.now()): EventSummary {
  const av = availability(db, e, now);
  const remaining = e.tiers.reduce((n, t) => n + av[t.id].remaining, 0);
  const capacity = e.tiers.reduce((n, t) => n + t.capacity, 0);
  const low = e.tiers
    .filter((t) => av[t.id].remaining > 0 && av[t.id].remaining <= Math.max(10, t.capacity * 0.25))
    .sort((a, b) => av[a.id].remaining - av[b.id].remaining)[0];
  return {
    id: e.id,
    slug: e.slug,
    title: e.title,
    teaser: e.teaser,
    startsAt: e.startsAt,
    endsAt: e.endsAt,
    image: e.image,
    featured: e.featured,
    category: e.category,
    theme: e.theme,
    priceFrom: priceFrom(e),
    remaining,
    capacity,
    soldOut: remaining === 0,
    lowNote: low ? `${low.name}: ${av[low.id].remaining} left` : null,
  };
}

// ───────── Orders ─────────

export type OrderInput = {
  eventId: string;
  items: { tierId: string; qty: number }[];
  name: string;
  phone: string;
  email: string | null;
};

export type OrderErrors = Partial<Record<"items" | "name" | "phone" | "email" | "event", string>>;

export function validateOrder(body: Record<string, unknown>):
  | { ok: true; data: OrderInput }
  | { ok: false; errors: OrderErrors } {
  const errors: OrderErrors = {};
  const eventId = typeof body.eventId === "string" ? body.eventId : "";
  if (!eventId) errors.event = "Choose an event.";

  const rawItems = Array.isArray(body.items) ? body.items : [];
  const quantities = new Map<string, number>();
  for (const item of rawItems) {
    const tierId = item?.tierId;
    const qty = item?.qty;
    if (typeof tierId !== "string" || !tierId || !Number.isSafeInteger(qty) || qty < 1) {
      errors.items = "Check your ticket selection.";
      break;
    }
    quantities.set(tierId, (quantities.get(tierId) ?? 0) + qty);
  }
  const items = Array.from(quantities, ([tierId, qty]) => ({ tierId, qty }));
  const total = items.reduce((n, i) => n + i.qty, 0);
  if (total === 0) errors.items = "Choose at least one ticket.";
  else if (total > MAX_TICKETS_PER_ORDER) errors.items = `You can book up to ${MAX_TICKETS_PER_ORDER} tickets at a time.`;

  const name = typeof body.name === "string" ? body.name.trim().slice(0, 80) : "";
  if (name.length < 2) errors.name = "Enter your name.";
  const phone = normalisePhone(typeof body.phone === "string" ? body.phone : "");
  if (!phone) errors.phone = "Enter a 10-digit mobile number.";
  const email = typeof body.email === "string" ? body.email.trim().slice(0, 120) : "";
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Check the email address.";

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, data: { eventId, items, name, phone: phone!, email: email || null } };
}

export class OrderError extends Error {
  constructor(
    message: string,
    public status = 409,
  ) {
    super(message);
  }
}

function issueTickets(items: OrderItem[], orders: Order[]): Ticket[] {
  const codes = new Set(orders.flatMap((order) => order.tickets.map((ticket) => ticket.code)));
  const out: Ticket[] = [];
  for (const it of items) {
    for (let i = 0; i < it.qty; i++) {
      let code: string;
      do code = `CPT-${randomCode(4)}-${randomCode(4)}`;
      while (codes.has(code));
      codes.add(code);
      out.push({ code, tierId: it.tierId, tierName: it.name, admits: it.admits, checkedInAt: null });
    }
  }
  return out;
}

/** Holds the seats. Free orders are confirmed (and ticketed) straight away. */
export function createOrder(input: OrderInput): Promise<Order> {
  return mutateDB((db) => {
    const event = db.events.find((e) => e.id === input.eventId);
    const now = Date.now();
    if (!event || !salesOpen(event, now)) throw new OrderError("Tickets for this event aren't on sale.", 410);

    const av = availability(db, event, now);
    const items: OrderItem[] = [];
    for (const { tierId, qty } of input.items) {
      const tier = event.tiers.find((t) => t.id === tierId);
      if (!tier) throw new OrderError("One of those ticket types no longer exists. Reload the page.", 422);
      if (qty > tier.maxPerOrder) throw new OrderError(`${tier.name}: up to ${tier.maxPerOrder} per booking.`, 422);
      if (qty > av[tier.id].remaining) {
        throw new OrderError(
          av[tier.id].remaining === 0
            ? `${tier.name} just sold out.`
            : `Only ${av[tier.id].remaining} ${tier.name} left. Lower the number and try again.`,
        );
      }
      items.push({ tierId, name: tier.name, price: tier.price, admits: tier.admits, qty });
    }

    const amount = items.reduce((n, i) => n + i.price * i.qty, 0);
    const iso = new Date(now).toISOString();
    const taken = new Set(db.orders.map((o) => o.ref));
    let ref: string;
    do ref = `CPT${event.startsAt.slice(2, 4)}${event.startsAt.slice(5, 7)}-${randomCode(4)}`;
    while (taken.has(ref));

    const order: Order = {
      ref,
      token: crypto.randomBytes(12).toString("base64url"),
      eventId: event.id,
      items,
      amount,
      name: input.name,
      phone: input.phone,
      email: input.email,
      status: amount === 0 ? "paid" : "pending",
      razorpayOrderId: null,
      razorpayPaymentId: null,
      holdExpiresAt: new Date(now + HOLD_MINUTES * 60_000).toISOString(),
      paidAt: amount === 0 ? iso : null,
      tickets: amount === 0 ? issueTickets(items, db.orders) : [],
      needsReview: false,
      createdAt: iso,
      updatedAt: iso,
      source: "web",
    };
    if (order.email && order.status === "paid") {
      order.emailDelivery = { kind: "confirmation", nextAttemptAt: iso };
    }
    db.orders.push(order);
    return order;
  });
}

export function attachRazorpayOrder(ref: string, razorpayOrderId: string) {
  return mutateDB((db) => {
    const o = db.orders.find((x) => x.ref === ref);
    if (o) {
      if (o.email && o.status === "pending" && !o.razorpayOrderId) {
        o.emailDelivery = { kind: "unpaid", nextAttemptAt: o.holdExpiresAt };
      }
      o.razorpayOrderId = razorpayOrderId;
      o.updatedAt = new Date().toISOString();
    }
  });
}

/** Releases the seats of an unpaid order (checkout closed, or payment couldn't start). */
export function cancelPendingOrder(ref: string) {
  return mutateDB((db) => {
    const o = db.orders.find((x) => x.ref === ref);
    if (o && o.status === "pending") {
      o.status = "cancelled";
      o.updatedAt = new Date().toISOString();
    }
    return o?.status;
  });
}

/** Confirms an order and issues its tickets. Safe to call more than once. */
export function markPaid(match: { ref?: string; razorpayOrderId?: string }, paymentId: string | null) {
  return mutateDB((db) => {
    const o = db.orders.find((x) => (match.ref ? x.ref === match.ref : x.razorpayOrderId === match.razorpayOrderId));
    if (!o) return null;
    if (o.status === "paid" || o.status === "refunded") return o;

    const now = Date.now();
    const event = db.events.find((e) => e.id === o.eventId);
    if (event && (o.status !== "pending" || Date.parse(o.holdExpiresAt) <= now)) {
      // The hold lapsed before payment landed. Honour the payment, but flag it if that oversells a tier.
      const av = availability(db, event, now, o.ref);
      if (o.items.some((it) => it.qty > (av[it.tierId]?.remaining ?? 0))) o.needsReview = true;
    }
    o.status = "paid";
    o.razorpayPaymentId = paymentId ?? o.razorpayPaymentId;
    o.paidAt = new Date(now).toISOString();
    o.updatedAt = o.paidAt;
    o.tickets = issueTickets(o.items, db.orders);
    if (o.email) o.emailDelivery = { kind: "confirmation", nextAttemptAt: o.paidAt };
    return o;
  });
}

/**
 * For a pending order, asks Razorpay whether a payment went through (for example when the
 * visitor closed the tab before the browser confirmed it) and confirms the order if so.
 */
export async function reconcilePayment(order: Order) {
  if ((order.status !== "pending" && order.status !== "cancelled") || !order.razorpayOrderId) {
    return { order, unpaid: false };
  }
  const payments = await orderPayments(order.razorpayOrderId);
  const payment = payments.find((p) => p.status === "captured" || p.status === "authorized");
  if (!payment) return { order, unpaid: payments.every((p) => p.status === "failed") };

  await ensureCaptured(payment.id, order.amount * 100, order.razorpayOrderId);
  return { order: (await markPaid({ ref: order.ref }, payment.id)) ?? order, unpaid: false };
}

export async function reconcile(order: Order): Promise<Order> {
  try {
    return (await reconcilePayment(order)).order;
  } catch (err) {
    console.error("[orders] reconcile failed", order.ref, err);
    return order;
  }
}

export function tokenMatches(a: string, b: string) {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

/** Public status of an order, folding expired holds into "expired". */
export function orderState(o: Order, now = Date.now()) {
  if (o.status === "pending" && Date.parse(o.holdExpiresAt) <= now) return "expired" as const;
  return o.status;
}
