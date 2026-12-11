"use client";

import { useImperativeHandle, useMemo, useState, type Ref } from "react";
import { count, rupees } from "@/lib/dates";
import { GST_PERCENT, withGst } from "@/lib/pricing";
import styles from "./TicketPanel.module.css";
import { useCheckout } from "./useCheckout";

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

export default function TicketPanel({ eventId, title, tiers, salesOpen, maxTotal, holdMinutes, ref }: Props) {
  const firstOpen = tiers.find((t) => t.remaining > 0);
  const [qty, setQty] = useState<Record<string, number>>(() => (firstOpen ? { [firstOpen.id]: 1 } : {}));
  const { contact, setField: set, company, setCompany, errors, setErrors, message, setMessage, stage, busy, book: startCheckout } =
    useCheckout({ eventId, holdMinutes });

  useImperativeHandle(ref, () => ({
    selectTier(tierId) {
      const tier = tiers.find(({ id }) => id === tierId);
      if (stage !== "idle" || !salesOpen || !tier || tier.remaining <= 0) return false;
      setQty((current) => ({ [tierId]: Math.min(current[tierId] || 1, tier.remaining, tier.maxPerOrder, maxTotal) }));
      setMessage(null);
      setErrors((current) => ({ ...current, items: "" }));
      return true;
    },
  }), [maxTotal, salesOpen, stage, tiers, setErrors, setMessage]);

  const totals = useMemo(() => {
    let n = 0;
    let admits = 0;
    let subtotal = 0;
    for (const t of tiers) {
      const q = qty[t.id] ?? 0;
      n += q;
      admits += q * t.admits;
      subtotal += q * t.price;
    }
    const { gst, total } = withGst(subtotal);
    return { n, admits, subtotal, gst, amount: total };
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

  const book = () => startCheckout(Object.entries(qty).filter(([, q]) => q > 0).map(([tierId, q]) => ({ tierId, qty: q })));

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
                  {t.price === 0 ? "Free" : `${rupees(t.price)} + ${GST_PERCENT}% GST`}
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

      {totals.gst > 0 && (
        <dl className={styles.breakdown}>
          <div><dt>Ticket price</dt><dd>{rupees(totals.subtotal)}</dd></div>
          <div><dt>GST ({GST_PERCENT}%)</dt><dd>{rupees(totals.gst)}</dd></div>
        </dl>
      )}
      <div className={styles.total} aria-live="polite">
        <span className={styles.totalLabel}>
          {totals.n === 0
            ? "No tickets chosen"
            : `${count(totals.n)} ${totals.n === 1 ? "ticket" : "tickets"}${totals.admits !== totals.n ? `, admits ${totals.admits}` : ""}`}
        </span>
        <span className={styles.totalFig}>
          {rupees(totals.amount)}
          {totals.gst > 0 && <small>incl. GST</small>}
        </span>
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
