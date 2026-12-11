import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import Footer from "@/components/Footer";
import Nav from "@/components/Nav";
import { newYearBash as bash } from "@/content/new-year-bash";
import { fullAddress, mapsLink } from "@/content/site";
import { adminUrl, getEvent, HOLD_MINUTES, MAX_TICKETS_PER_ORDER } from "@/lib/backend";
import { fmtLong } from "@/lib/dates";
import { fmtWhen } from "@/lib/time";
import MidnightCountdown from "./MidnightCountdown";
import PassBooking from "./PassBooking";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

type Search = Promise<{ preview?: string }>;

export async function generateMetadata({ searchParams }: { searchParams: Search }): Promise<Metadata> {
  const description = "Celebrate New Year’s Eve at Crown Palace, Sagar, with a DJ set, live belly dance and passes for solo guests, couples and groups.";
  return {
    title: bash.title,
    description,
    alternates: { canonical: bash.href },
    openGraph: { title: bash.title, description, images: [bash.hero.src] },
    ...((await searchParams).preview ? { robots: { index: false, follow: false } } : {}),
  };
}

export default async function NewYearBashPage({ searchParams }: { searchParams: Search }) {
  const { preview } = await searchParams;
  const detail = await getEvent(bash.slug, preview).catch((error) => {
    console.error("[new year booking]", error);
    return null;
  });
  const event = detail?.event;
  const bookingTiers = (event?.tiers ?? [])
    .filter(({ price, admits }) => bash.passes.some((pass) => price === pass.price && admits === pass.guests))
    .map((tier) => ({ ...tier, remaining: detail?.inventory[tier.id]?.remaining ?? 0 }));
  const ended = event ? Date.parse(event.endsAt) <= (detail?.now ?? Date.now()) : false;
  const booking = event && detail?.open && bookingTiers.length > 0 ? {
    eventId: event.id, title: event.title, tiers: bookingTiers, holdMinutes: HOLD_MINUTES, maxTotal: MAX_TICKETS_PER_ORDER,
  } : null;
  const canBook = booking?.tiers.some(({ remaining }) => remaining > 0);
  const notice = detail?.preview ? "Staff preview"
    : event?.status === "cancelled" ? "This event has been cancelled. Contact Crown Palace for booking enquiries."
    : ended ? "This event has ended."
    : "Online booking is currently unavailable.";

  return (
    <>
      <Nav overlay />
      <main id="main" className={styles.page}>
        <header className={styles.hero}>
          <div className={styles.heroArt} aria-hidden="true">
            <Image src={bash.hero.src} alt="" fill preload sizes="(max-width: 800px) 100vw, 66vw" />
          </div>
          <div className={styles.heroShade} aria-hidden="true" />

          <div className={`wrap ${styles.heroLayout}`}>
            <Link className={styles.back} href={detail?.preview ? `${adminUrl()}/admin/events` : "/events"}>
              <span aria-hidden="true">←</span> {detail?.preview ? "Events dashboard" : "All events"}
            </Link>

            <div className={styles.heroMain}>
              <Image className={styles.logo} src={bash.logo} alt="The Crown Palace" width={2146} height={733} sizes="220px" />
              <p className={styles.heroDate}>{event && !event.dateOnly ? `${fmtWhen(event.startsAt, event.endsAt)} IST` : fmtLong(bash.date)}</p>
              <h1 className={styles.title}>
                <span>The Crown</span>{" "}New Year{" "}<em>Bash 2.0</em>
              </h1>
              <p className={styles.lede}>Ring in 2027 with a live DJ set and a belly dance performance at Crown Palace, Sagar.</p>
              <div className={styles.actions}>
                <a href="#tickets" className={styles.primary}>{canBook ? "Book passes" : "View passes"} <span aria-hidden="true">↘</span></a>
                <a href="#lineup" className={styles.heroLink}>Meet the lineup <span aria-hidden="true">↓</span></a>
              </div>
            </div>

            {event?.status !== "cancelled" && !ended && (
              <div className={styles.clock}>
                <p>Countdown to 2027</p>
                <MidnightCountdown serverNow={detail?.now ?? Date.now()} />
              </div>
            )}
          </div>
        </header>

        <section id="lineup" className={styles.lineup} aria-labelledby="lineup-title">
          <div className="wrap">
            <div className={styles.sectionHead}>
              <h2 id="lineup-title">The lineup</h2>
              <a href={bash.instagramPost} className={styles.textLink} target="_blank" rel="noreferrer">Instagram post <span aria-hidden="true">↗</span></a>
            </div>
            <ul className={styles.artists}>
              {bash.lineup.map(({ role, name, handle }) => (
                <li className={styles.artist} key={handle}>
                  <a href={`https://www.instagram.com/${handle}/`} target="_blank" rel="noreferrer">
                    <span className={styles.artistRole}>{role}</span>
                    <h3>{name}</h3>
                    <span className={styles.artistHandle}>@{handle} <span aria-hidden="true">↗</span></span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <PassBooking booking={booking} notice={notice} />

        <section className={styles.venue} aria-labelledby="venue-title">
          <div className={`wrap ${styles.venueLayout}`}>
            <div>
              <h2 id="venue-title">Getting here</h2>
              <p>The Crown Palace</p>
              <address>{fullAddress()}</address>
            </div>
            <a className={styles.directions} href={mapsLink()} target="_blank" rel="noreferrer">Get directions <span aria-hidden="true">↗</span></a>
            <div className={styles.contact}>
              <h3>Event enquiries</h3>
              {bash.contacts.map(({ number, label }) => <a className={styles.textLink} key={number} href={`tel:${number}`}>{label}</a>)}
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
