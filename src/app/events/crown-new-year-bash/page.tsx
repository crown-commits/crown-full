import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import Footer from "@/components/Footer";
import Nav from "@/components/Nav";
import { newYearBash as bash } from "@/content/new-year-bash";
import { fullAddress, mapsLink, site } from "@/content/site";
import { adminUrl, getEvent, HOLD_MINUTES, MAX_TICKETS_PER_ORDER } from "@/lib/backend";
import { fmtLong, rupees } from "@/lib/dates";
import { GST_PERCENT, withGst } from "@/lib/pricing";
import { fmtClock, fmtDayLong } from "@/lib/time";
import Fireworks from "./Fireworks";
import MidnightCountdown from "./MidnightCountdown";
import PassBooking from "./PassBooking";
import ShareEvent from "./ShareEvent";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

type Search = Promise<{ preview?: string }>;

const description = "Celebrate New Year’s Eve at Crown Palace, Sagar, with a DJ set, live belly dance and passes for solo guests, couples and groups.";
const siteOrigin = () => (process.env.PUBLIC_SITE_URL || site.url).replace(/\/$/, "");
const lowestPrice = Math.min(...bash.passes.map(({ price }) => price));
const capitalise = (text: string) => text[0].toUpperCase() + text.slice(1);

export async function generateMetadata({ searchParams }: { searchParams: Search }): Promise<Metadata> {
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
  const timed = event && !event.dateOnly;
  const pageUrl = `${siteOrigin()}${bash.href}`;

  const facts = [
    timed ? fmtDayLong(event.startsAt) : fmtLong(bash.date),
    timed ? `${fmtClock(event.startsAt)} till ${fmtClock(event.endsAt)} IST` : null,
    "Crown Palace, Sagar",
  ].filter(Boolean) as string[];

  const timeline = timed ? [
    { at: event.startsAt, title: "Doors open", text: "Show your QR pass at the entrance and head in." },
    { at: bash.foodClosesAt, title: "Food service closes", text: "Place your last food order before it closes." },
    { at: bash.midnight, title: "Countdown to 2027", text: "Ring in the new year together on the dance floor." },
    { at: event.endsAt, title: "Last song", text: "The party wraps up. Get home safe." },
  ].filter(({ at }) => Date.parse(at) >= Date.parse(event.startsAt) && Date.parse(at) <= Date.parse(event.endsAt))
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at)) : [];

  const faqs = [
    {
      q: "Is GST included in the pass price?",
      a: `No. Pass prices are shown before tax, and ${GST_PERCENT}% GST is added at checkout. Your order summary shows the GST and the total, and Razorpay charges exactly that total. For example, a ${rupees(bash.passes[2].price)} couple pass comes to ${rupees(withGst(bash.passes[2].price).total)}.`,
    },
    {
      q: "What is the drinks cover?",
      a: `Each pass includes a cover you redeem against drinks at the event: ${bash.passes.map((p) => `${rupees(p.drinksCover)} with the ${p.name.toLowerCase()}`).join(", ")}.`,
    },
    {
      q: "How do I get my passes?",
      a: "Your QR passes open on screen as soon as payment goes through. Add your email at checkout to get a copy. Show the QR at the entrance; each pass is scanned once.",
    },
    { q: "Can I leave and come back in?", a: "No. All passes are single entry, so keep your pass with you during the event." },
    { q: "Who can use the group pass?", a: "The group pass admits four guests, including at least two female guests." },
    { q: "Is food served?", a: `Yes. Food service closes at ${bash.foodCloses} IST. Outside food and drinks are not allowed.` },
    {
      q: "I need help with my booking.",
      a: `Call ${bash.contacts.map(({ label }) => label).join(" or ")} with your booking reference.`,
    },
  ];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: bash.title,
    description,
    startDate: event?.startsAt ?? bash.date,
    ...(event ? { endDate: event.endsAt } : {}),
    eventStatus: event?.status === "cancelled" ? "https://schema.org/EventCancelled" : "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    image: [`${siteOrigin()}${bash.hero.src}`],
    location: { "@type": "Place", name: site.legalName, address: fullAddress() },
    performer: bash.lineup.map(({ name }) => ({ "@type": "Person", name })),
    organizer: { "@type": "Organization", name: site.legalName, url: siteOrigin() },
    offers: bash.passes.map((pass) => {
      const tier = booking?.tiers.find(({ price, admits }) => price === pass.price && admits === pass.guests);
      return {
        "@type": "Offer", name: pass.name, price: withGst(pass.price).total, priceCurrency: "INR", url: pageUrl,
        availability: tier && tier.remaining > 0 ? "https://schema.org/InStock" : "https://schema.org/SoldOut",
      };
    }),
  };

  return (
    <>
      <Nav overlay />
      <main id="main" className={styles.page}>
        <header id="bash-hero" className={styles.hero}>
          <div className={styles.heroArt} aria-hidden="true">
            <Image src={bash.hero.src} alt="" fill preload sizes="(max-width: 800px) 100vw, 66vw" />
          </div>
          <Fireworks className={styles.fireworks} />
          <div className={styles.heroShade} aria-hidden="true" />

          <div className={`wrap ${styles.heroLayout}`}>
            <Link className={styles.back} href={detail?.preview ? `${adminUrl()}/admin/events` : "/events"}>
              <span aria-hidden="true">←</span> {detail?.preview ? "Events dashboard" : "All events"}
            </Link>

            <div className={styles.heroMain}>
              <Image className={styles.logo} src={bash.logo} alt="The Crown Palace" width={2146} height={733} sizes="220px" />
              <ul className={styles.facts}>
                {facts.map((fact) => <li key={fact}>{fact}</li>)}
              </ul>
              <h1 className={styles.title}>
                <span>The Crown</span>{" "}New Year{" "}<em>Bash 2.0</em>
              </h1>
              <p className={styles.lede}>Ring in 2027 with a live DJ set and a belly dance performance at Crown Palace, Sagar.</p>
              <div className={styles.actions}>
                <a href="#tickets" className={styles.primary}>
                  {canBook ? "Book your passes" : "View passes"} <span aria-hidden="true">↓</span>
                </a>
                <p className={styles.heroPrice}>
                  From <strong>{rupees(lowestPrice)}</strong> + {GST_PERCENT}% GST
                </p>
              </div>
            </div>

            {event?.status !== "cancelled" && !ended && (
              <div className={styles.clock}>
                <p>Countdown to 2027</p>
                <MidnightCountdown serverNow={detail?.now ?? Date.now()} />
                <a href="#lineup" className={styles.clockLink}>Meet the lineup <span aria-hidden="true">↓</span></a>
              </div>
            )}
          </div>
        </header>

        <div className={styles.marquee} aria-hidden="true">
          <div className={styles.marqueeTrack}>
            {[0, 1].map((copy) => (
              <p key={copy}>
                {["DJ Shriki Oswal", "Live belly dance", "Drinks cover with every pass", "Countdown to 2027", "Crown Palace, Sagar"].map((item) => (
                  <span key={item}>{item}<i>✦</i></span>
                ))}
              </p>
            ))}
          </div>
        </div>

        <section className={styles.night} aria-labelledby="night-title">
          <div className="wrap">
            <div className={styles.sectionHead}>
              <div>
                <p className={styles.eyebrow}>New Year’s Eve</p>
                <h2 id="night-title">The night</h2>
              </div>
            </div>
            <ul className={styles.highlights}>
              {bash.highlights.map(({ title, text }, i) => (
                <li key={title}>
                  <span className={styles.highlightNo}>{String(i + 1).padStart(2, "0")}</span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </li>
              ))}
            </ul>
            {timeline.length > 1 && (
              <ol className={styles.timeline} aria-label="Timings, India Standard Time">
                {timeline.map(({ at, title, text }) => (
                  <li key={title}>
                    <time dateTime={at}>{capitalise(fmtClock(at))}</time>
                    <h3>{title}</h3>
                    <p>{text}</p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </section>

        <section id="lineup" className={styles.lineup} aria-labelledby="lineup-title">
          <div className="wrap">
            <div className={styles.sectionHead}>
              <div>
                <p className={styles.eyebrow}>On stage</p>
                <h2 id="lineup-title">The lineup</h2>
              </div>
              <a href={bash.instagramPost} className={styles.textLink} target="_blank" rel="noreferrer">See the Instagram post <span aria-hidden="true">↗</span></a>
            </div>
            <ul className={styles.artists}>
              {bash.lineup.map(({ role, name, handle, act }) => (
                <li className={styles.artist} key={handle}>
                  <a href={`https://www.instagram.com/${handle}/`} target="_blank" rel="noreferrer">
                    <span className={styles.monogram} aria-hidden="true">{name.split(" ").map((part) => part[0]).join("")}</span>
                    <span className={styles.artistRole}>{role}</span>
                    <h3>{name}</h3>
                    <span className={styles.artistAct}>{act}</span>
                    <span className={styles.artistHandle}>@{handle} <span aria-hidden="true">↗</span></span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <PassBooking booking={booking} notice={notice} />

        <section className={styles.faq} aria-labelledby="faq-title">
          <div className={`wrap ${styles.faqLayout}`}>
            <div>
              <p className={styles.eyebrow}>Before you come</p>
              <h2 id="faq-title">Good to know</h2>
            </div>
            <div className={styles.faqList}>
              {faqs.map(({ q, a }, i) => (
                <details key={q} open={i === 0}>
                  <summary>{q}</summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className={styles.venue} aria-labelledby="venue-title">
          <div className={`wrap ${styles.venueLayout}`}>
            <div>
              <p className={styles.eyebrow}>Venue</p>
              <h2 id="venue-title">Getting here</h2>
              <p className={styles.venueName}>{site.legalName}</p>
              <address>{fullAddress()}</address>
              <a className={styles.directions} href={mapsLink()} target="_blank" rel="noreferrer">Get directions <span aria-hidden="true">↗</span></a>
            </div>
            <div className={styles.contact}>
              <h3>Event enquiries</h3>
              {bash.contacts.map(({ number, label }) => <a className={styles.textLink} key={number} href={`tel:${number}`}>{label}</a>)}
            </div>
            <div className={styles.contact}>
              <h3>Bring your crew</h3>
              <ShareEvent title={bash.title} url={pageUrl} />
            </div>
          </div>
        </section>
      </main>
      <Footer />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
    </>
  );
}
