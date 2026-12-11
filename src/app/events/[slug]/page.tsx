import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import Countdown from "@/components/events/Countdown";
import EventMosaic from "@/components/events/EventMosaic";
import EventSound from "@/components/events/EventSound";
import MobileBar from "@/components/events/MobileBar";
import TicketPanel from "@/components/events/TicketPanel";
import Footer from "@/components/Footer";
import { priceLabel } from "@/components/home/WhatsOn";
import Nav from "@/components/Nav";
import ScrollEffects from "@/components/ScrollEffects";
import { fullAddress, mapsLink } from "@/content/site";
import { adminUrl, getEvent, HOLD_MINUTES, MAX_TICKETS_PER_ORDER } from "@/lib/backend";
import { eventCovers, isEventUpload } from "@/lib/event-media";
import { dateParts, fmtDayShort, fmtWhen } from "@/lib/time";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;
type Search = Promise<{ preview?: string }>;

export async function generateMetadata({ params, searchParams }: { params: Params; searchParams: Search }): Promise<Metadata> {
  const { slug } = await params;
  const result = await getEvent(slug, (await searchParams).preview);
  if (!result) return { title: "Event not found" };
  const { event: e, preview } = result;
  if (preview) return { title: "Staff event preview", robots: { index: false, follow: false } };
  return {
    title: e.title,
    description: e.teaser,
    openGraph: { title: `${e.title}, Crown Palace Sagar`, description: e.teaser, images: [e.image?.src ?? eventCovers[0].src] },
  };
}

export default async function EventPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { slug } = await params;
  const result = await getEvent(slug, (await searchParams).preview);
  if (!result) notFound();

  const { event, now, inventory: av, open, from, others, preview } = result;
  const ended = Date.parse(event.endsAt) <= now;
  const cancelled = event.status === "cancelled";
  const d = dateParts(event.startsAt);
  const allSold = event.tiers.every((t) => av[t.id].remaining === 0);

  return (
    <>
      <Nav overlay />
      <main id="main" className={styles.eventPage} data-theme={event.theme ?? "gold"}>
        <header className={`${styles.hero} on-dark`} data-art={!event.image}>
          {event.image ? <div className={styles.heroMedia} data-parallax="14">
            <div className={styles.heroInner} data-parallax-inner>
              <Image src={event.image.src} alt={event.image.alt} fill preload sizes="100vw"
                unoptimized={isEventUpload(event.image.src)}
                style={{ objectFit: "cover", objectPosition: event.image.focus ?? "center" }} />
            </div>
          </div> : <div className={styles.heroArt} aria-hidden="true"><i /><i /><i /></div>}
          <div className={styles.heroShade} aria-hidden="true" />
          <div className={`wrap ${styles.heroContent}`}>
            <div className={styles.heroTools}>
              <Link href={preview ? `${adminUrl()}/admin/events` : "/events"} className={styles.backLink}>
                <span aria-hidden="true">←</span> {preview ? "Events dashboard" : "All events"}
              </Link>
              <EventSound />
            </div>
            {event.category && <p className={styles.category}>{event.category}</p>}
            <p className={styles.heroDate}>
              <span className={styles.heroDay}>{d.day}</span>
              <span>
                {d.month} {d.year}
                <br />
                <span className="muted">{d.weekday}</span>
              </span>
            </p>
            <h1 className={styles.title}>
              {event.title}
            </h1>
            <div className={styles.heroRow}>
              <p className={styles.heroWhen}>
                {fmtWhen(event.startsAt, event.endsAt)}
              </p>
              {open && (
                <div className={styles.heroCta}>
                  <span className={styles.heroPrice}>{allSold ? "Sold out" : priceLabel(from)}</span>
                  {!allSold && (
                    <a href="#tickets" className="btn btn-solid">
                      <span>Book tickets</span>
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        <EventMosaic />
        <div className={`wrap ${styles.body}`}>
          <article className={styles.main}>
            {preview && <p className={styles.banner}>Staff preview</p>}
            {cancelled && <p className={styles.banner}>This event has been cancelled. If you booked, the front desk will contact you about a refund.</p>}
            {ended && !cancelled && <p className={styles.banner}>This event has ended.</p>}

            {!ended && !cancelled && (
              <div className={styles.countdown}>
                <Countdown startsAt={event.startsAt} endsAt={event.endsAt} serverNow={now} />
              </div>
            )}

            <p className={`display ${styles.lead}`}>{event.teaser}</p>
            <div className={styles.copy}>
              {event.description.map((p, index) => (
                <p key={index}>{p}</p>
              ))}
            </div>

            {event.sections?.map((section, index) => (
              <section className={styles.block} key={section.id} aria-labelledby={`section-${index}`}>
                <h2 id={`section-${index}`} className={styles.h2}>{section.title}</h2>
                <div className={styles.rich} dangerouslySetInnerHTML={{ __html: section.html }} />
              </section>
            ))}

            {event.highlights.length > 0 && (
              <section className={styles.block} aria-labelledby="included">
                <h2 id="included" className={styles.h2} data-split>
                  The evening
                </h2>
                <ul className={styles.list}>
                  {event.highlights.map((h) => (
                    <li key={h}>
                      <span className={styles.rule} aria-hidden="true" />
                      {h}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {event.goodToKnow.length > 0 && (
              <section className={styles.block} aria-labelledby="know">
                <h2 id="know" className={styles.h2} data-split>
                  Good to know
                </h2>
                <ul className={styles.list}>
                  {event.goodToKnow.map((h) => (
                    <li key={h}>
                      <span className={styles.rule} aria-hidden="true" />
                      {h}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {!!event.gallery?.length && (
              <section className={styles.block} aria-labelledby="gallery">
                <h2 id="gallery" className={styles.h2}>Gallery</h2>
                <ul className={styles.gallery}>
                  {event.gallery.map((image, index) => (
                    <li key={`${image.src}-${index}`} data-video={image.kind === "video"}>
                      {image.kind === "video" ? (
                        <video src={image.src} controls playsInline preload="none" aria-label={image.alt} />
                      ) : <Link href={image.src} target="_blank" rel="noreferrer" aria-label={`View full photo: ${image.alt}`}>
                        <Image src={image.src} alt={image.alt} fill unoptimized={isEventUpload(image.src)}
                          sizes="(max-width: 600px) 90vw, 44vw" style={{ objectFit: "cover", objectPosition: image.focus ?? "center" }} />
                      </Link>}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className={styles.block} aria-labelledby="where">
              <h2 id="where" className={styles.h2} data-split>
                Getting here
              </h2>
              <p className={styles.where}>
                Crown Palace
                <br />
                <span className="muted">{fullAddress()}</span>
              </p>
              <a className="link" href={mapsLink()} target="_blank" rel="noreferrer">
                Get directions
              </a>
            </section>
          </article>

          <aside id="tickets" className={styles.aside} aria-label="Book tickets">
            <div className={styles.ticketFrame}>
              <TicketPanel
                eventId={event.id}
                title={event.title}
                salesOpen={open && !cancelled}
                maxTotal={MAX_TICKETS_PER_ORDER}
                holdMinutes={HOLD_MINUTES}
                tiers={event.tiers.map((t) => ({
                  id: t.id,
                  name: t.name,
                  price: t.price,
                  admits: t.admits,
                  note: t.note,
                  maxPerOrder: t.maxPerOrder,
                  remaining: av[t.id].remaining,
                }))}
              />
            </div>
          </aside>
        </div>

        {others.length > 0 && (
          <section className={styles.more} aria-labelledby="more-title">
            <div className="wrap">
              <h2 id="more-title" className={styles.h2} data-split>
                Also coming up
              </h2>
              <ul className={styles.moreList}>
                {others.map((e) => (
                  <li key={e.id}>
                    <Link href={`/events/${e.slug}`} className={styles.moreCard}>
                      <span className={styles.moreImg}>
                        {e.image && <Image src={e.image.src} alt="" fill sizes="(max-width: 600px) 100vw, 34vw"
                          unoptimized={isEventUpload(e.image.src)}
                          style={{ objectFit: "cover", objectPosition: e.image.focus ?? "center" }} />}
                      </span>
                      <span className={styles.moreDate}>{fmtDayShort(e.startsAt)}</span>
                      <span className={styles.moreTitle}>{e.title}</span>
                      <span className="muted">{e.soldOut ? "Sold out" : priceLabel(e.priceFrom)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}
        {open && !allSold && <MobileBar title={event.title} price={priceLabel(from)} />}
      </main>
      <Footer />
      <ScrollEffects />
    </>
  );
}
