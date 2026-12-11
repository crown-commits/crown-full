"use client";

import { useRef } from "react";
import MobileBar from "@/components/events/MobileBar";
import TicketPanel, { type TicketPanelHandle, type TierView } from "@/components/events/TicketPanel";
import { newYearBash as bash } from "@/content/new-year-bash";
import { rupees } from "@/lib/dates";
import styles from "./page.module.css";

export type PassCheckout = {
  eventId: string;
  title: string;
  tiers: TierView[];
  holdMinutes: number;
  maxTotal: number;
};

export default function PassBooking({ booking, notice }: { booking: PassCheckout | null; notice: string }) {
  const panel = useRef<TicketPanelHandle>(null);
  const checkout = useRef<HTMLDivElement>(null);
  const available = booking?.tiers.filter((tier) => tier.remaining > 0) ?? [];

  return (
    <section id="tickets" className={styles.passes} aria-labelledby="passes-title">
      <div className="wrap">
        <h2 id="passes-title">Choose your pass</h2>
        <p className={styles.passIntro}>Every pass includes a cover redeemable against drinks at the event.</p>
        <ul className={styles.passGrid}>
          {bash.passes.map((pass) => {
            const tier = booking?.tiers.find(({ price, admits }) => price === pass.price && admits === pass.guests);
            return (
              <li className={styles.passBox} key={pass.name}>
                <div className={styles.ticket}>
                  <h3>{pass.name}</h3>
                  <strong>{rupees(pass.price)}</strong>
                  <p>{rupees(pass.drinksCover)} drinks cover included</p>
                </div>
                <div className={styles.passDetails}>
                  <p>{pass.admission}</p>
                  {tier && tier.remaining > 0 ? (
                    <a href="#checkout" className={styles.primary} aria-label={`Book ${pass.name}`} onClick={(event) => {
                      if (panel.current?.selectTier(tier.id)) checkout.current?.focus({ preventScroll: true });
                      else event.preventDefault();
                    }}>
                      Book pass <span aria-hidden="true">↘</span>
                    </a>
                  ) : booking && <span className={styles.passAvailability}>{tier ? "Sold out" : "Unavailable online"}</span>}
                </div>
              </li>
            );
          })}
        </ul>

        <div className={styles.passLayout}>
          <div>
            <h3 className={styles.rulesTitle}>Before you come</h3>
            <ul className={styles.rules}>
              <li>Present your pass at the entrance and keep it with you during the event.</li>
              <li>Food service closes at {bash.foodCloses} IST.</li>
              <li>Outside food and drinks are prohibited.</li>
            </ul>
          </div>
          <div id="checkout" ref={checkout} className={styles.booking} role="region" aria-label="Online checkout" tabIndex={-1}>
            {booking ? <TicketPanel {...booking} salesOpen ref={panel} /> : <p>{notice}</p>}
          </div>
        </div>
      </div>
      {available.length > 0 && (
        <MobileBar title="New Year’s Eve passes" price={`From ${rupees(Math.min(...available.map(({ price }) => price)))}`} target="checkout" />
      )}
    </section>
  );
}
