import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import MobileBar from "@/components/events/MobileBar";
import TicketPanel from "@/components/events/TicketPanel";
import Footer from "@/components/Footer";
import Nav from "@/components/Nav";
import { newYearBash as bash } from "@/content/new-year-bash";
import { fullAddress, mapsLink } from "@/content/site";
import { adminUrl, getEvent, HOLD_MINUTES, MAX_TICKETS_PER_ORDER } from "@/lib/backend";
import { fmtLong, rupees } from "@/lib/dates";
import { fmtWhen } from "@/lib/time";
import MidnightCountdown from "./MidnightCountdown";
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
  const availableTiers = bookingTiers.filter(({ remaining }) => remaining > 0);
  const ended = event ? Date.parse(event.endsAt) <= (detail?.now ?? Date.now()) : false;
  const [primaryContact] = bash.contacts;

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
              <p className={styles.heroDate}>{event ? `${fmtWhen(event.startsAt, event.endsAt)} IST` : fmtLong(bash.date)}</p>
              <h1 className={styles.title}>
                <span>The Crown</span>{" "}New Year{" "}<em>Bash 2.0</em>
              </h1>
              <p className={styles.lede}>Ring in 2027 with a live DJ set and a belly dance performance at Crown Palace, Sagar.</p>
              <div className={styles.actions}>
                <a href="#tickets" className={styles.primary}>View passes <span aria-hidden="true">↘</span></a>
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

        <section id="tickets" className={styles.passes} aria-labelledby="passes-title">
          <div className="wrap">
            <h2 id="passes-title">Choose your pass</h2>
            <p className={styles.passIntro}>Every pass includes a cover redeemable against drinks at the event.</p>
            <ul className={styles.passGrid}>
              {bash.passes.map((pass) => (
                <li className={styles.passBox} key={pass.artwork}>
                  <div className={styles.ticket}>
                    <h3>{pass.name}</h3>
                    <strong>{rupees(pass.price)}</strong>
                    <p>{rupees(pass.drinksCover)} drinks cover included</p>
                  </div>
                  <div className={styles.passDetails}>
                    <p>{pass.admission}</p>
                    <details className={styles.artwork}>
                      <summary>View artwork<span className="visually-hidden"> for {pass.name}</span></summary>
                      <a href={`/images/events/new-year-bash/${pass.artwork}`} target="_blank" rel="noreferrer">
                        <Image src={`/images/events/new-year-bash/${pass.artwork}`} alt={`Front and back of the ${pass.name}. Open full-size artwork.`}
                          width={2918} height={2156} sizes="(max-width: 540px) 90vw, (max-width: 1020px) 44vw, 325px" />
                      </a>
                    </details>
                  </div>
                </li>
              ))}
            </ul>

            <div className={styles.passLayout}>
              <div>
                <h3 className={styles.rulesTitle}>Before you come</h3>
                <ul className={styles.rules}>
                  <li>Present your pass at the entrance and keep it with you. Entry requires your pass.</li>
                  <li>Food service closes at {bash.foodCloses} IST.</li>
                  <li>Outside food and drinks are prohibited.</li>
                </ul>
              </div>
              <div id="checkout" className={styles.booking}>
                {detail?.preview ? <p>Staff preview</p>
                  : event?.status === "cancelled" ? <p>This event has been cancelled. Contact Crown Palace for booking enquiries.</p>
                  : ended ? <p>This event has ended.</p>
                  : event && detail?.open && bookingTiers.length ? (
                    <TicketPanel
                      eventId={event.id}
                      title={event.title}
                      salesOpen={detail.open}
                      maxTotal={MAX_TICKETS_PER_ORDER}
                      holdMinutes={HOLD_MINUTES}
                      tiers={bookingTiers}
                    />
                  ) : (
                    <>
                      <p>Call Crown Palace to check pass availability.</p>
                      <a className={styles.primary} href={`tel:${primaryContact.number}`}>Call for passes</a>
                    </>
                  )}
              </div>
            </div>
          </div>
        </section>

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
        {detail?.open && availableTiers.length > 0 && (
          <MobileBar title="New Year’s Eve passes" price={`From ${rupees(Math.min(...availableTiers.map(({ price }) => price)))}`} target="checkout" />
        )}
      </main>
      <Footer />
    </>
  );
}
