"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type RazorpayResponse = { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string };
type RazorpayInstance = { open: () => void; on: (event: string, cb: (r: { error: { description: string } }) => void) => void };
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

const CHECKOUT_SRC = "https://checkout.razorpay.com/v1/checkout.js";
const CONTACT_KEY = "cp-contact";
let checkoutRequest: Promise<boolean> | null = null;

function loadCheckout(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  checkoutRequest ??= new Promise<boolean>((resolve) => {
    const script = document.createElement("script");
    const finish = (loaded: boolean) => {
      window.clearTimeout(timeout);
      if (!loaded) script.remove();
      resolve(loaded);
    };
    const timeout = window.setTimeout(() => finish(false), 12_000);
    script.addEventListener("load", () => finish(Boolean(window.Razorpay)), { once: true });
    script.addEventListener("error", () => finish(false), { once: true });
    script.src = CHECKOUT_SRC;
    script.async = true;
    document.body.appendChild(script);
  }).finally(() => {
    checkoutRequest = null;
  });
  return checkoutRequest;
}

/** Starts loading Razorpay early (for example when the guest picks a pass) so the window opens instantly. */
export function preloadCheckout() {
  if (typeof window !== "undefined") void loadCheckout();
}

export type Stage = "idle" | "starting" | "paying" | "verifying";
export type Contact = { name: string; phone: string; email: string };
export type CheckoutMessage = { kind: "error" | "note"; text: string };

type Options = {
  eventId: string;
  holdMinutes: number;
  /** Razorpay accent colour. */
  theme?: string;
};

/** Contact details, validation and the Razorpay flow shared by every ticket checkout. */
export function useCheckout({ eventId, holdMinutes, theme = "#14221f" }: Options) {
  const router = useRouter();
  const [contact, setContact] = useState<Contact>({ name: "", phone: "", email: "" });
  const [company, setCompany] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<CheckoutMessage | null>(null);
  const [stage, setStage] = useState<Stage>("idle");

  // Remember contact details on this device for the next booking.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(CONTACT_KEY) ?? "null");
      if (saved && typeof saved === "object") setContact((c) => ({ ...c, ...saved }));
    } catch {}
  }, []);

  const setField = (k: keyof Contact, v: string) => {
    setContact((c) => ({ ...c, [k]: v }));
    setErrors((e) => ({ ...e, [k]: "" }));
  };

  async function cancel(ref: string, token: string) {
    const response = await fetch("/api/orders/cancel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ref, token }),
    }).catch(() => null);
    const state = await response?.json().catch(() => null);
    return state?.status;
  }

  /** Validates, holds the tickets and opens Razorpay. Returns false when the form needs attention. */
  async function book(items: { tierId: string; qty: number }[], expectedAmountPaise?: number) {
    setMessage(null);
    const local: Record<string, string> = {};
    if (items.length === 0) local.items = "Choose at least one ticket.";
    if (contact.name.trim().length < 2) local.name = "Enter your name.";
    if (contact.phone.replace(/\D/g, "").length < 10) local.phone = "Enter a 10-digit mobile number.";
    if (contact.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email.trim())) local.email = "Check the email address.";
    if (Object.values(local).some(Boolean)) {
      setErrors(local);
      return false;
    }
    try {
      localStorage.setItem(CONTACT_KEY, JSON.stringify(contact));
    } catch {}

    setStage("starting");
    const loading = loadCheckout();
    let json: Record<string, any>;
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventId, items, ...contact, company }),
      });
      json = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (json.errors) setErrors(json.errors);
        setMessage({ kind: "error", text: json.error ?? "Check the details above and try again." });
        setStage("idle");
        if (res.status === 409) router.refresh();
        return false;
      }
    } catch {
      setMessage({ kind: "error", text: "The booking didn't go through. Check your connection and try again." });
      setStage("idle");
      return false;
    }

    const { ref, token } = json as { ref: string; token: string };
    const ticketsUrl = `/tickets/${ref}?k=${token}&new=1`;
    if (expectedAmountPaise !== undefined && (json.free ? 0 : json.amount) !== expectedAmountPaise) {
      if (!json.free) await cancel(ref, token);
      setMessage({ kind: "error", text: "The payment amount could not be confirmed. Please contact the hotel to book." });
      setStage("idle");
      router.refresh();
      return false;
    }
    if (json.free) {
      router.push(ticketsUrl);
      return true;
    }

    if (!(await loading) || !window.Razorpay) {
      await cancel(ref, token);
      setMessage({ kind: "error", text: "The payment window didn't load. Check your connection and try again." });
      setStage("idle");
      return false;
    }

    const rzp = new window.Razorpay({
      key: json.keyId,
      order_id: json.razorpayOrderId,
      amount: json.amount,
      currency: json.currency,
      name: "Crown Palace, Sagar",
      description: json.description,
      prefill: json.prefill,
      notes: { ref },
      theme: { color: theme },
      timeout: Math.max(120, (json.holdMinutes ?? holdMinutes) * 60 - 60),
      modal: {
        confirm_close: true,
        ondismiss: async () => {
          const status = await cancel(ref, token);
          if (status === "paid") {
            router.push(ticketsUrl);
            return;
          }
          setStage("idle");
          setMessage({ kind: "note", text: status === "cancelled" ? "Checkout closed and the tickets were released." : "Checkout closed. Check your payment status before trying again." });
        },
      },
      handler: async (r: RazorpayResponse) => {
        setStage("verifying");
        await fetch("/api/orders/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ref, token, ...r }),
        }).catch(() => undefined);
        // The tickets page also checks with Razorpay, so it's safe to go there either way.
        router.push(ticketsUrl);
      },
    });
    rzp.on("payment.failed", (r) => {
      setMessage({ kind: "error", text: `${r.error.description} You can try another way to pay in the same window.` });
    });
    setStage("paying");
    rzp.open();
    return true;
  }

  return {
    contact, setField, company, setCompany, errors, setErrors, message, setMessage, stage, busy: stage !== "idle", book,
  };
}
