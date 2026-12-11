import crypto from "node:crypto";

/**
 * Razorpay over its REST API (no SDK needed).
 * Keys come from RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET. The secret never leaves the server.
 * RAZORPAY_WEBHOOK_SECRET is optional; when set, /api/razorpay/webhook accepts payment events.
 */
const API = "https://api.razorpay.com/v1";

export function razorpayConfigured() {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

export function razorpayKeyId() {
  return process.env.RAZORPAY_KEY_ID ?? "";
}

function auth() {
  const id = process.env.RAZORPAY_KEY_ID;
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!id || !secret) throw new Error("Razorpay keys are not set.");
  return `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`;
}

async function call<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method: init?.method ?? "GET",
    headers: { Authorization: auth(), "Content-Type": "application/json" },
    body: init?.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
  });
  const json = (await res.json().catch(() => ({}))) as T & { error?: { description?: string } };
  if (!res.ok) {
    throw new Error(`Razorpay ${res.status}: ${json.error?.description ?? "request failed"}`);
  }
  return json;
}

export type RazorpayOrder = { id: string; amount: number; currency: string; status: string; receipt: string };
export type RazorpayPayment = { id: string; order_id: string; status: string; amount: number; method: string };

/** Amount in paise. */
export function createRazorpayOrder(amount: number, receipt: string, notes: Record<string, string>) {
  return call<RazorpayOrder>("/orders", { method: "POST", body: { amount, currency: "INR", receipt, notes } });
}

export async function orderPayments(razorpayOrderId: string): Promise<RazorpayPayment[]> {
  const res = await call<{ items: RazorpayPayment[] }>(`/orders/${razorpayOrderId}/payments`);
  if (!Array.isArray(res?.items)) throw new Error("Razorpay did not return the order's payments.");
  return res.items;
}

/** If the account captures manually, capture an authorised payment so it isn't auto-refunded. */
export async function ensureCaptured(paymentId: string, amountPaise: number, orderId: string) {
  const path = `/payments/${encodeURIComponent(paymentId)}`;
  let payment = await call<RazorpayPayment>(path);
  if (payment.order_id !== orderId || payment.amount !== amountPaise) throw new Error("Payment details did not match the order.");
  if (payment.status === "authorized") {
    try {
      payment = await call<RazorpayPayment>(`${path}/capture`, { method: "POST", body: { amount: amountPaise, currency: "INR" } });
    } catch {
      // The webhook or another request can capture the same payment in parallel.
      payment = await call<RazorpayPayment>(path);
    }
  }
  if (payment.status !== "captured") throw new Error("Payment capture has not completed.");
}

function safeEqualHex(a: string, b: string) {
  const ba = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

/** Checkout success signature: HMAC-SHA256(order_id + "|" + payment_id, key_secret). */
export function verifyPaymentSignature(orderId: string, paymentId: string, signature: string) {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret || !orderId || !paymentId || !signature) return false;
  const expected = crypto.createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex");
  return safeEqualHex(expected, signature);
}

export function verifyWebhookSignature(rawBody: string, signature: string) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !signature) return false;
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  return safeEqualHex(expected, signature);
}
