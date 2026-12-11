import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import Countdown from "@/components/events/Countdown";
import EventMosaic from "@/components/events/EventMosaic";
import EventSound from "@/components/events/EventSound";
import NewYearBashPromo from "@/components/events/NewYearBashPromo";
import Footer from "@/components/Footer";
import Nav from "@/components/Nav";
import { priceLabel } from "@/components/home/WhatsOn";
import { newYearBash, showNewYearBash } from "@/content/new-year-bash";
import { eventCovers, isEventUpload } from "@/lib/event-media";
import { getEvents } from "@/lib/backend";
import { dateParts, fmtClock, fmtDayShort } from "@/lib/time";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Events & Tickets",
  description: "Discover live music, festivals and celebrations at Crown Palace, Sagar, and book tickets online.",
  openGraph: { images: [eventCovers[0].src] },
};

export const dynamic = "force-dynamic";

export default async function EventsPage() {
  const { list, featuredId, now, unavailable } = await getEvents();
  const showBash = showNewYearBash(now);
  const calendar = showBash ? list.filter((event) => event.slug !== newYearBash.slug) : list;
  const featured = calendar.find((event) => event.id === featuredId);
  const featuredDate = featured && dateParts(featured.startsAt);

  return (
    <>
      <Nav overlay />
      <main id="main" className={styles.page}>
        <header className={styles.hero}>
          <Image className={styles.backdrop} src={eventCovers[0].src} fill alt="" sizes="100vw" preload />
          <div className={styles.shade} aria-hidden="true" />
          <div className={styles.sparkles} aria-hidden="true"><i /><i /><i /><i /><i /></div>
          <div className={`wrap ${styles.heroContent}`}>
            <div className={styles.intro}>
              <p className={styles.kicker}><span aria-hidden="true" /> Events at Crown Palace</p>
              <h1 className={styles.title}>Nights worth <em>celebrating.</em></h1>
              <p className={styles.lede}>Live music, festive feasts and evenings under the stars in Sagar.</p>
              <a className={styles.primary} href="#calendar">Explore events <span aria-hidden="true">↓</span></a>
            </div>
            <div className={styles.heroFoot}>
              <EventSound />
              {featured && featuredDate && (
                <Link className={styles.spotlight} href={`/events/${featured.slug}`}>
                  <span className={styles.spotDate}><strong>{featuredDate.day}</strong>{featuredDate.month.slice(0, 3)}</span>
                  <span className={styles.spotCopy}>
                    <span>{featured.featured ? "Featured event" : "Up next"}</span>
                    <strong>{featured.title}</strong>
                    <small>{fmtClock(featured.startsAt)}</small>
                  </span>
                  <span className={styles.spotArrow} aria-hidden="true">↗</span>
                </Link>
              )}
            </div>
          </div>
        </header>

        <EventMosaic />
        <section className={styles.calendar} id="calendar" aria-labelledby="calendar-title">
          <div className="wrap">
            <div className={styles.calendarHead}>
              <div>
                <p className={styles.kicker}><span aria-hidden="true" /> The calendar</p>
                <h2 id="calendar-title">Coming up</h2>
              </div>
              {featured && (
                <div className={styles.timer}>
                  <p>{fmtDayShort(featured.startsAt)} · {featured.title}</p>
                  <Countdown startsAt={featured.startsAt} endsAt={featured.endsAt} serverNow={now} />
                </div>
              )}
            </div>

            {showBash && <NewYearBashPromo heading="h3" />}
            {calendar.length ? (
              <ul className={styles.cards}>
                {calendar.map((event) => {
                  const date = dateParts(event.startsAt);
                  const href = `/events/${event.slug}`;
                  return (
                    <li key={event.id} className={styles.card} data-theme={event.theme ?? "gold"}>
                      <Link href={href} className={styles.cover} tabIndex={-1} aria-hidden="true">
                        {event.image ? <Image
                          src={event.image.src}
                          alt={event.image.alt}
                          fill
                          sizes="(max-width: 600px) 100vw, (max-width: 1000px) 50vw, 32vw"
                          unoptimized={isEventUpload(event.image.src)}
                          style={{ objectPosition: event.image.focus ?? "center" }}
                        /> : <span className={styles.coverArt}><span /></span>}
                        <span className={styles.datePlate}><strong>{date.day}</strong>{date.month.slice(0, 3)}</span>
                      </Link>
                      <div className={styles.cardBody}>
                        {event.category && <p className={styles.category}>{event.category}</p>}
                        <h3><Link href={href}>{event.title}</Link></h3>
                        <p className={styles.teaser}>{event.teaser}</p>
                        <p className={styles.eventWhen}>{date.weekday}, {date.day} {date.month.slice(0, 3)} · {fmtClock(event.startsAt)}</p>
                        <div className={styles.cardFoot}>
                          <span>{event.soldOut ? "Sold out" : priceLabel(event.priceFrom)}</span>
                          <Link href={event.soldOut ? href : `${href}#tickets`} className={styles.cardLink} aria-label={`${event.soldOut ? "View" : "Book tickets for"} ${event.title}`}>
                            {event.soldOut ? "Event details" : "Book tickets"} <span aria-hidden="true">↗</span>
                          </Link>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : !showBash && (
              <div className={styles.empty}>
                <p>{unavailable ? "The event calendar is temporarily unavailable." : "New events will be announced here."}</p>
              </div>
            )}
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
