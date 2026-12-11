"use client";

import { useRouter } from "next/navigation";
import { useEffect, useImperativeHandle, useMemo, useState, type Ref } from "react";
import { count, rupees } from "@/lib/dates";
import styles from "./TicketPanel.module.css";

export type TierView = {
  id: string;
  name: string;
  price: number;
  admits: number;
  note: string | null;
  maxPerOrder: number;
  remaining: number;
};

export type TicketPanelHandle = { selectTier: (tierId: string) => boolean };

type Props = {
  eventId: string;
  title: string;
  tiers: TierView[];
  salesOpen: boolean;
  maxTotal: number;
  holdMinutes: number;
  ref?: Ref<TicketPanelHandle>;
};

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

type Stage = "idle" | "starting" | "paying" | "verifying";

export default function TicketPanel({ eventId, title, tiers, salesOpen, maxTotal, holdMinutes, ref }: Props) {
  const router = useRouter();
  const firstOpen = tiers.find((t) => t.remaining > 0);
  const [qty, setQty] = useState<Record<string, number>>(() => (firstOpen ? { [firstOpen.id]: 1 } : {}));
  const [contact, setContact] = useState({ name: "", phone: "", email: "" });
  const [company, setCompany] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ kind: "error" | "note"; text: string } | null>(null);
  const [stage, setStage] = useState<Stage>("idle");

  useImperativeHandle(ref, () => ({
    selectTier(tierId) {
      const tier = tiers.find(({ id }) => id === tierId);
      if (stage !== "idle" || !salesOpen || !tier || tier.remaining <= 0) return false;
      setQty((current) => ({ [tierId]: Math.min(current[tierId] || 1, tier.remaining, tier.maxPerOrder, maxTotal) }));
      setMessage(null);
      setErrors((current) => ({ ...current, items: "" }));
      return true;
    },
  }), [maxTotal, salesOpen, stage, tiers]);

  // Remember contact details on this device for the next booking.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(CONTACT_KEY) ?? "null");
      if (saved && typeof saved === "object") setContact((c) => ({ ...c, ...saved }));
    } catch {}
  }, []);

  const totals = useMemo(() => {
    let n = 0;
    let admits = 0;
    let amount = 0;
    for (const t of tiers) {
      const q = qty[t.id] ?? 0;
      n += q;
      admits += q * t.admits;
      amount += q * t.price;
    }
    return { n, admits, amount };
  }, [qty, tiers]);

  const change = (t: TierView, delta: number) => {
    setMessage(null);
    setErrors((e) => ({ ...e, items: "" }));
    setQty((q) => {
      const current = q[t.id] ?? 0;
      const others = totals.n - current;
      const cap = Math.min(t.maxPerOrder, t.remaining, maxTotal - others);
      return { ...q, [t.id]: Math.max(0, Math.min(cap, current + delta)) };
    });
  };

  const set = (k: keyof typeof contact, v: string) => {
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

  async function book() {
    setMessage(null);
    const local: Record<string, string> = {};
    if (totals.n === 0) local.items = "Choose at least one ticket.";
    if (contact.name.trim().length < 2) local.name = "Enter your name.";
    if (contact.phone.replace(/\D/g, "").length < 10) local.phone = "Enter a 10-digit mobile number.";
    if (Object.values(local).some(Boolean)) {
      setErrors(local);
      return;
    }
    try {
      localStorage.setItem(CONTACT_KEY, JSON.stringify(contact));
    } catch {}

    setStage("starting");
    let json: Record<string, any>;
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId,
          items: Object.entries(qty).filter(([, q]) => q > 0).map(([tierId, q]) => ({ tierId, qty: q })),
          ...contact,
          company,
        }),
      });
      json = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (json.errors) setErrors(json.errors);
        setMessage({ kind: "error", text: json.error ?? "Check the details above and try again." });
        setStage("idle");
        if (res.status === 409) router.refresh();
        return;
      }
    } catch {
      setMessage({ kind: "error", text: "The booking didn't go through. Check your connection and try again." });
      setStage("idle");
      return;
    }

    const { ref, token } = json as { ref: string; token: string };
    const ticketsUrl = `/tickets/${ref}?k=${token}&new=1`;
    if (json.free) {
      router.push(ticketsUrl);
      return;
    }

    if (!(await loadCheckout()) || !window.Razorpay) {
      await cancel(ref, token);
      setMessage({ kind: "error", text: "The payment window didn't load. Check your connection and try again." });
      setStage("idle");
      return;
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
      theme: { color: "#14221f" },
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
  }

  const busy = stage !== "idle";
  const buttonText =
    stage === "starting"
      ? "Holding your tickets…"
      : stage === "paying"
        ? "Waiting for payment…"
        : stage === "verifying"
          ? "Confirming payment…"
          : totals.n === 0
            ? "Choose your tickets"
            : totals.amount === 0
              ? `Get ${totals.n === 1 ? "free pass" : `${totals.n} free passes`}`
              : `Pay ${rupees(totals.amount)}`;

  if (!salesOpen || !firstOpen) {
    return (
      <div className={`${styles.panel} on-dark`}>
        <p className={styles.title}>Tickets</p>
        <p className={styles.closed}>{salesOpen ? "Tickets are currently sold out." : "Ticket sales for this event have closed."}</p>
      </div>
    );
  }

  return (
    <div className={`${styles.panel} on-dark`}>
      <p className={styles.title}>Tickets</p>

      <ul className={styles.tiers} data-field="items">
        {tiers.map((t) => {
          const q = qty[t.id] ?? 0;
          const soldOut = t.remaining === 0;
          const low = !soldOut && t.remaining <= 10;
          return (
            <li key={t.id} className={styles.tier} data-active={q > 0} data-soldout={soldOut}>
              <div className={styles.tierInfo}>
                <span className={styles.tierName}>{t.name}</span>
                <span className={styles.tierMeta}>
                  {t.price === 0 ? "Free" : rupees(t.price)}
                  {t.admits > 1 ? `, admits ${t.admits}` : ""}
                </span>
                {t.note && <span className={styles.tierNote}>{t.note}</span>}
                {low && <span className={styles.tierLow}>Only {t.remaining} left</span>}
              </div>
              {soldOut ? (
                <span className={styles.soldOut}>Sold out</span>
              ) : (
                <div className={styles.stepper} role="group" aria-label={`${t.name} tickets`}>
                  <button type="button" onClick={() => change(t, -1)} disabled={q === 0 || busy} aria-label={`One fewer ${t.name}`}>
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                      <path d="M3 8H13" stroke="currentColor" strokeWidth="1.2" />
                    </svg>
                  </button>
                  <output aria-live="polite">{q}</output>
                  <button
                    type="button"
                    onClick={() => change(t, 1)}
                    disabled={busy || q >= Math.min(t.maxPerOrder, t.remaining) || totals.n >= maxTotal}
                    aria-label={`One more ${t.name}`}
                  >
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                      <path d="M3 8H13M8 3V13" stroke="currentColor" strokeWidth="1.2" />
                    </svg>
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {errors.items && <p className={styles.error}>{errors.items}</p>}

      <div className={styles.total} aria-live="polite">
        <span className={styles.totalLabel}>
          {totals.n === 0
            ? "No tickets chosen"
            : `${count(totals.n)} ${totals.n === 1 ? "ticket" : "tickets"}${totals.admits !== totals.n ? `, admits ${totals.admits}` : ""}`}
        </span>
        <span className={styles.totalFig}>{rupees(totals.amount)}</span>
      </div>

      <div className={styles.fields}>
        <div className={styles.field}>
          <label htmlFor="t-name">Your name</label>
          <input id="t-name" autoComplete="name" value={contact.name} onChange={(e) => set("name", e.target.value)} aria-invalid={!!errors.name} disabled={busy} />
          {errors.name && <p className={styles.error}>{errors.name}</p>}
        </div>
        <div className={styles.field}>
          <label htmlFor="t-phone">Mobile number</label>
          <div className={styles.phone}>
            <span aria-hidden="true">+91</span>
            <input
              id="t-phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              value={contact.phone}
              onChange={(e) => set("phone", e.target.value)}
              aria-invalid={!!errors.phone}
              disabled={busy}
            />
          </div>
          {errors.phone && <p className={styles.error}>{errors.phone}</p>}
        </div>
        <div className={styles.field}>
          <label htmlFor="t-email">
            Email <span className={styles.optional}>(optional)</span>
          </label>
          <input id="t-email" type="email" autoComplete="email" value={contact.email} onChange={(e) => set("email", e.target.value)} aria-invalid={!!errors.email} disabled={busy} />
          {errors.email && <p className={styles.error}>{errors.email}</p>}
        </div>
        <div className="visually-hidden" aria-hidden="true">
          <label htmlFor="t-company">Company</label>
          <input id="t-company" tabIndex={-1} autoComplete="off" value={company} onChange={(e) => setCompany(e.target.value)} />
        </div>
      </div>

      {message && (
        <p className={message.kind === "error" ? styles.error : styles.note} role={message.kind === "error" ? "alert" : "status"}>
          {message.text}
        </p>
      )}

      <button type="button" className={`btn btn-solid ${styles.pay}`} onClick={book} disabled={busy || totals.n === 0}>
        <span>{buttonText}</span>
      </button>
      <p className={styles.fine}>
        {totals.amount === 0
          ? "Your passes appear on screen straight away."
          : `Secure payment by Razorpay: UPI, cards, net banking and wallets. Your tickets are held for ${holdMinutes} minutes while you pay and appear on screen as soon as it goes through.`}
      </p>
      <p className="visually-hidden">Booking for {title}</p>
    </div>
  );
}
