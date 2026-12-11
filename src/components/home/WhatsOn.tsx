import Link from "next/link";
import Countdown from "@/components/events/Countdown";
import Frame from "@/components/Frame";
import type { EventSummary } from "@/lib/backend";
import { rupees } from "@/lib/dates";
import { dateParts, fmtClock, fmtDayShort, fmtWhen } from "@/lib/time";
import styles from "./WhatsOn.module.css";

export function priceLabel(n: number) {
  return n === 0 ? "Free" : `From ${rupees(n)} + GST`;
}

/**
 * The first thing after the hero whenever there's something on: the headline event large,
 * with a live countdown and a direct way to book; anything else coming up in a short list.
 */
export default function WhatsOn({ headline, others, serverNow }: { headline: EventSummary; others: EventSummary[]; serverNow: number }) {
  const d = dateParts(headline.startsAt);
  const href = `/events/${headline.slug}`;

  return (
    <section id="whats-on" className={styles.section} aria-labelledby="whats-on-title">
      <div className="wrap">
        <div className={styles.head}>
          <h2 id="whats-on-title" className={styles.title} data-split>
            What&rsquo;s on
          </h2>
          <Link href="/events" className={`link ${styles.all}`}>
            All events
          </Link>
        </div>

        <article className={styles.feature} aria-labelledby="headline-title">
          <Link href={href} className={styles.media} aria-hidden="true" tabIndex={-1} data-cursor="Tickets">
            {headline.image ? (
              <Frame image={headline.image} position={headline.image.focus} ratio="5 / 4" parallax={10} sizes="(max-width: 900px) 100vw, 56vw" />
            ) : <span className={styles.mediaFallback} />}
          </Link>

          <div className={styles.info}>
            <p className={styles.date} aria-hidden="true">
              <span className={styles.day}>{d.day}</span>
              <span className={styles.month}>
                {d.month}
                <span className="muted">
                  {d.weekday}, {fmtClock(headline.startsAt)}
                </span>
              </span>
            </p>
            <h3 id="headline-title" className={styles.name}>
              <Link href={href}>{headline.title}</Link>
            </h3>
            <p className={styles.teaser}>{headline.teaser}</p>

            <Countdown startsAt={headline.startsAt} endsAt={headline.endsAt} serverNow={serverNow} />

            <dl className={styles.facts}>
              <div>
                <dt>When</dt>
                <dd>{fmtWhen(headline.startsAt, headline.endsAt)}</dd>
              </div>
              <div>
                <dt>Tickets</dt>
                <dd>{headline.soldOut ? "Sold out" : priceLabel(headline.priceFrom)}</dd>
              </div>
            </dl>

            <div className={styles.actions}>
              {!headline.soldOut && (
                <Link href={`${href}#tickets`} className="btn btn-solid">
                  <span>Book tickets</span>
                </Link>
              )}
              <Link href={href} className="link">
                See the programme
              </Link>
            </div>
            {headline.lowNote && !headline.soldOut && <p className={styles.low}>{headline.lowNote}</p>}
          </div>
        </article>

        {others.length > 0 && (
          <ul className={styles.list} aria-label="Also coming up">
            {others.map((e) => (
              <li key={e.id}>
                <span className={styles.rule} data-rule aria-hidden="true" />
                <Link href={`/events/${e.slug}`} className={styles.row}>
                  <span className={styles.rowDate}>{fmtDayShort(e.startsAt)}</span>
                  <span className={styles.rowTitle}>{e.title}</span>
                  <span className={styles.rowPrice}>{e.soldOut ? "Sold out" : priceLabel(e.priceFrom)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
