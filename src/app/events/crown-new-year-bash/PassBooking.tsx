"use client";

import { useEffect, useRef, useState } from "react";
import type { TierView } from "@/components/events/TicketPanel";
import { preloadCheckout, useCheckout } from "@/components/events/useCheckout";
import { newYearBash as bash } from "@/content/new-year-bash";
import { count, rupees } from "@/lib/dates";
import { GST_PERCENT, withGst } from "@/lib/pricing";
import styles from "./page.module.css";

export type PassCheckout = {
  eventId: string;
  title: string;
  tiers: TierView[];
  holdMinutes: number;
  maxTotal: number;
};

const LOW_STOCK = 20;
const STEPS = ["Passes", "Details", "Pay"];

function scrollToEl(el: HTMLElement | null) {
  if (!el) return;
  if (window.__lenis) window.__lenis.scrollTo(el, { offset: -90 });
  else el.scrollIntoView({ behavior: "smooth", block: "start" });
}

function GuestsIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="6.5" r="3.2" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <path d="M3.5 17c.8-3.3 3.3-5 6.5-5s5.7 1.7 6.5 5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function PassBooking({ booking, notice }: { booking: PassCheckout | null; notice: string }) {
  const passes = bash.passes.map((pass) => ({
    ...pass,
    tier: booking?.tiers.find(({ price, admits }) => price === pass.price && admits === pass.guests),
  }));
  const maxTotal = booking?.maxTotal ?? 10;
  const holdMinutes = booking?.holdMinutes ?? 15;
  const [qty, setQty] = useState<Record<string, number>>({});
  const {
    contact, setField, company, setCompany, errors, setErrors, message, setMessage, stage, busy, book,
  } = useCheckout({ eventId: booking?.eventId ?? "", holdMinutes, theme: "#6e2538" });
  const summary = useRef<HTMLElement>(null);
  const [barVisible, setBarVisible] = useState(false);

  const lines = passes.flatMap((pass) => {
    const q = pass.tier ? qty[pass.tier.id] ?? 0 : 0;
    return pass.tier && q > 0 ? [{ ...pass, tierId: pass.tier.id, qty: q }] : [];
  });
  const n = lines.reduce((sum, line) => sum + line.qty, 0);
  const guests = lines.reduce((sum, line) => sum + line.qty * line.guests, 0);
  const drinks = lines.reduce((sum, line) => sum + line.qty * line.drinksCover, 0);
  const { subtotal, gst, total } = withGst(lines.reduce((sum, line) => sum + line.qty * line.price, 0));
  const detailsDone = contact.name.trim().length >= 2 && contact.phone.replace(/\D/g, "").length >= 10;
  const step = n === 0 ? 1 : !detailsDone ? 2 : 3;
  const onSale = passes.some(({ tier }) => tier && tier.remaining > 0);
  const fromPrice = Math.min(...passes.filter(({ tier }) => tier && tier.remaining > 0).map(({ price }) => price));

  const change = (tier: TierView, delta: number) => {
    setMessage(null);
    setErrors((current) => ({ ...current, items: "" }));
    if (delta > 0) preloadCheckout();
    setQty((current) => {
      const q = current[tier.id] ?? 0;
      const cap = Math.min(tier.maxPerOrder, tier.remaining, maxTotal - (n - q));
      return { ...current, [tier.id]: Math.max(0, Math.min(cap, q + delta)) };
    });
  };

  const pay = async () => {
    const ok = await book(lines.map(({ tierId, qty: q }) => ({ tierId, qty: q })));
    if (!ok) {
      requestAnimationFrame(() => summary.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
    }
  };

  // Phones: a bar pinned to the bottom with the live total until the order summary is on screen.
  useEffect(() => {
    const panel = summary.current;
    const hero = document.getElementById("bash-hero");
    if (!panel) return;
    let panelIn = false;
    let heroIn = true;
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === panel) panelIn = entry.isIntersecting;
        else heroIn = entry.isIntersecting;
      }
      setBarVisible(!panelIn && !heroIn);
    }, { rootMargin: "0px 0px -12% 0px" });
    io.observe(panel);
    if (hero) io.observe(hero);
    return () => io.disconnect();
  }, []);

  const buttonText =
    stage === "starting" ? "Holding your passes…"
      : stage === "paying" ? "Complete payment in the Razorpay window"
        : stage === "verifying" ? "Confirming payment…"
          : n === 0 ? "Add a pass to continue"
            : `Pay ${rupees(total)} securely`;

  return (
    <section id="tickets" className={styles.passes} aria-labelledby="passes-title">
      <div className="wrap">
        <div className={styles.passesHead}>
          <div>
            <p className={styles.eyebrow}>Passes</p>
            <h2 id="passes-title">Choose your pass</h2>
          </div>
          <p className={styles.passIntro}>
            Prices are per pass, plus {GST_PERCENT}% GST. Every pass includes a cover you redeem against drinks at the event.
            Book up to {count(maxTotal)} passes in one go.
          </p>
        </div>

        <div className={styles.bookingLayout}>
          <ul className={styles.passGrid}>
            {passes.map((pass) => {
              const { tier } = pass;
              const q = tier ? qty[tier.id] ?? 0 : 0;
              const available = Boolean(tier && tier.remaining > 0);
              const low = tier && available && tier.remaining <= LOW_STOCK;
              const atCap = tier ? q >= Math.min(tier.maxPerOrder, tier.remaining) || n >= maxTotal : true;
              const priced = withGst(pass.price);
              return (
                <li key={pass.name} className={styles.pass} data-selected={q > 0} data-available={available}>
                  <div className={styles.passTop}>
                    <div className={styles.passHead}>
                      <h3>{pass.name}</h3>
                      <span className={styles.passGuests}>
                        <GuestsIcon /> Admits {pass.guests}
                      </span>
                    </div>
                    <p className={styles.passPrice}>
                      <strong>{rupees(pass.price)}</strong>
                      <span>+ {GST_PERCENT}% GST</span>
                    </p>
                    <p className={styles.passTotal}>
                      {rupees(priced.total)} total incl. {rupees(priced.gst)} GST
                    </p>
                    {q > 0 && (
                      <span className={styles.passCheck} aria-hidden="true">
                        <CheckIcon />
                      </span>
                    )}
                  </div>
                  <div className={styles.passBody}>
                    <ul className={styles.perks}>
                      <li>
                        <CheckIcon />
                        <span><strong>{rupees(pass.drinksCover)}</strong> drinks cover included</span>
                      </li>
                      {pass.guests > 1 && (
                        <li>
                          <CheckIcon />
                          <span>Works out to {rupees(pass.price / pass.guests)} per guest + GST</span>
                        </li>
                      )}
                      <li>
                        <CheckIcon />
                        <span>{pass.admission}</span>
                      </li>
                    </ul>
                    {low && <p className={styles.low}>Only {tier.remaining} left</p>}
                    <div className={styles.passAction}>
                      {!booking ? (
                        <span className={styles.passStatus}>Not on sale online</span>
                      ) : !tier ? (
                        <span className={styles.passStatus}>Unavailable online</span>
                      ) : !available ? (
                        <span className={styles.passStatus}>Sold out</span>
                      ) : q === 0 ? (
                        <button type="button" className={styles.add} onClick={() => change(tier, 1)} disabled={busy || n >= maxTotal}
                          aria-label={`Add ${pass.name}`}>
                          Add pass <span aria-hidden="true">+</span>
                        </button>
                      ) : (
                        <div className={styles.stepper} role="group" aria-label={`${pass.name} quantity`}>
                          <button type="button" onClick={() => change(tier, -1)} disabled={busy} aria-label={`One fewer ${pass.name}`}>
                            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8H13" stroke="currentColor" strokeWidth="1.6" /></svg>
                          </button>
                          <output aria-live="polite" aria-label={`${q} ${pass.name}`}>{q}</output>
                          <button type="button" onClick={() => change(tier, 1)} disabled={busy || atCap} aria-label={`One more ${pass.name}`}>
                            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8H13M8 3V13" stroke="currentColor" strokeWidth="1.6" /></svg>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          <aside id="checkout" ref={summary} className={styles.summary} aria-labelledby="summary-title" tabIndex={-1}>
            <ol className={styles.steps}>
              {STEPS.map((label, i) => {
                const state = i + 1 < step ? "done" : i + 1 === step ? "current" : "todo";
                return (
                  <li key={label} data-state={state} aria-current={state === "current" ? "step" : undefined}>
                    <span>{state === "done" ? <CheckIcon /> : i + 1}</span>
                    {label}
                  </li>
                );
              })}
            </ol>
            <h3 id="summary-title" className={styles.summaryTitle}>Your order</h3>

            {!booking ? (
              <div className={styles.closed}>
                <p>{notice}</p>
                <p>Call {bash.contacts.map(({ number, label }, i) => (
                  <span key={number}>{i > 0 && " or "}<a href={`tel:${number}`}>{label}</a></span>
                ))} for passes.</p>
              </div>
            ) : (
              <>
                {lines.length === 0 ? (
                  <p className={styles.empty}>{onSale ? "Add a pass to see your total, including GST." : "All passes are sold out."}</p>
                ) : (
                  <ul className={styles.lines}>
                    {lines.map((line) => (
                      <li key={line.tierId}>
                        <span>{line.name} <small>× {line.qty}</small></span>
                        <span>{rupees(line.price * line.qty)}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {errors.items && <p className={styles.error}>{errors.items}</p>}

                <dl className={styles.totals} aria-live="polite">
                  <div><dt>Subtotal</dt><dd>{rupees(subtotal)}</dd></div>
                  <div><dt>GST ({GST_PERCENT}%)</dt><dd>{rupees(gst)}</dd></div>
                  <div className={styles.grand}><dt>Total payable</dt><dd>{rupees(total)}</dd></div>
                </dl>
                {n > 0 && (
                  <p className={styles.includes}>
                    {count(n)} {n === 1 ? "pass" : "passes"} · admits {count(guests)} · {rupees(drinks)} drinks cover included
                  </p>
                )}

                <div className={styles.fields}>
                  <div className={styles.field}>
                    <label htmlFor="nyb-name">Full name</label>
                    <input id="nyb-name" autoComplete="name" value={contact.name} onChange={(e) => setField("name", e.target.value)}
                      aria-invalid={!!errors.name} aria-describedby={errors.name ? "nyb-name-error" : undefined} disabled={busy} />
                    {errors.name && <p id="nyb-name-error" className={styles.error}>{errors.name}</p>}
                  </div>
                  <div className={styles.field}>
                    <label htmlFor="nyb-phone">Mobile number</label>
                    <div className={styles.phone}>
                      <span aria-hidden="true">+91</span>
                      <input id="nyb-phone" type="tel" inputMode="numeric" autoComplete="tel-national" value={contact.phone}
                        onChange={(e) => setField("phone", e.target.value)} aria-invalid={!!errors.phone}
                        aria-describedby={errors.phone ? "nyb-phone-error" : undefined} disabled={busy} />
                    </div>
                    {errors.phone && <p id="nyb-phone-error" className={styles.error}>{errors.phone}</p>}
                  </div>
                  <div className={styles.field}>
                    <label htmlFor="nyb-email">Email <span>(optional, for a copy of your passes)</span></label>
                    <input id="nyb-email" type="email" autoComplete="email" value={contact.email} onChange={(e) => setField("email", e.target.value)}
                      aria-invalid={!!errors.email} aria-describedby={errors.email ? "nyb-email-error" : undefined} disabled={busy} />
                    {errors.email && <p id="nyb-email-error" className={styles.error}>{errors.email}</p>}
                  </div>
                  <div className="visually-hidden" aria-hidden="true">
                    <label htmlFor="nyb-company">Company</label>
                    <input id="nyb-company" tabIndex={-1} autoComplete="off" value={company} onChange={(e) => setCompany(e.target.value)} />
                  </div>
                </div>

                {message && (
                  <p className={message.kind === "error" ? styles.error : styles.note} role={message.kind === "error" ? "alert" : "status"}>
                    {message.text}
                  </p>
                )}

                <button type="button" className={styles.payButton} onClick={pay} disabled={busy || n === 0} data-busy={busy}>
                  {busy && <span className={styles.spinner} aria-hidden="true" />}
                  <span>{buttonText}</span>
                </button>

                <ul className={styles.trust}>
                  <li>
                    <svg viewBox="0 0 20 20" aria-hidden="true"><rect x="4" y="9" width="12" height="8" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.4" /><path d="M7 9V6.5a3 3 0 0 1 6 0V9" fill="none" stroke="currentColor" strokeWidth="1.4" /></svg>
                    Secure checkout by Razorpay: UPI, cards, net banking and wallets
                  </li>
                  <li>
                    <svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="3" width="5" height="5" fill="none" stroke="currentColor" strokeWidth="1.4" /><rect x="12" y="3" width="5" height="5" fill="none" stroke="currentColor" strokeWidth="1.4" /><rect x="3" y="12" width="5" height="5" fill="none" stroke="currentColor" strokeWidth="1.4" /><path d="M12 12h2v2h-2zM15 15h2v2h-2z" fill="currentColor" /></svg>
                    QR passes open on screen as soon as payment goes through
                  </li>
                  <li>
                    <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" strokeWidth="1.4" /><path d="M10 6v4l2.5 2" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>
                    Your passes are held for {holdMinutes} minutes while you pay
                  </li>
                </ul>
              </>
            )}
            <p className="visually-hidden">Booking for {booking?.title ?? bash.title}</p>
          </aside>
        </div>
      </div>

      {booking && onSale && (
        <div className={styles.mobileBar} data-show={barVisible} aria-hidden={!barVisible}>
          <div>
            <strong>{n > 0 ? rupees(total) : `From ${rupees(fromPrice)}`}</strong>
            <span>{n > 0 ? `${count(n)} ${n === 1 ? "pass" : "passes"} · incl. ${GST_PERCENT}% GST` : `+ ${GST_PERCENT}% GST per pass`}</span>
          </div>
          <button type="button" tabIndex={barVisible ? 0 : -1} onClick={() => {
            if (n > 0) {
              scrollToEl(summary.current);
              summary.current?.focus({ preventScroll: true });
            } else scrollToEl(document.getElementById("tickets"));
          }}>
            {n > 0 ? "Checkout" : "Book passes"} <span aria-hidden="true">→</span>
          </button>
        </div>
      )}
    </section>
  );
}
