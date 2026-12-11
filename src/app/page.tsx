import Footer from "@/components/Footer";
import NewYearBashPromo from "@/components/events/NewYearBashPromo";
import Hero, { type HeroTeaser } from "@/components/home/Hero";
import Loader from "@/components/home/Loader";
import { Dine, Intro, Rooms } from "@/components/home/Sections";
import StayReveal from "@/components/home/StayReveal";
import WhatsOn from "@/components/home/WhatsOn";
import Nav from "@/components/Nav";
import ScrollEffects from "@/components/ScrollEffects";
import { newYearBash, showNewYearBash } from "@/content/new-year-bash";
import { getEvents } from "@/lib/backend";
import { fmtShort } from "@/lib/dates";
import { fmtClock, fmtDayShort } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function Home() {
  const { list: summaries, featuredId, now } = await getEvents();
  const showBash = showNewYearBash(now);
  const upcoming = showBash ? summaries.filter((item) => item.slug !== newYearBash.slug) : summaries;
  const headlineSummary = upcoming.find((item) => item.id === featuredId) ?? upcoming[0];

  const teaser: HeroTeaser | null = showBash
    ? {
        href: newYearBash.href,
        title: newYearBash.title,
        when: fmtShort(newYearBash.date),
        image: newYearBash.hero,
        label: "New Year’s Eve",
        scrollTarget: "#new-year-bash",
      }
    : headlineSummary
    ? {
        href: `/events/${headlineSummary.slug}`,
        title: headlineSummary.title,
        when: `${fmtDayShort(headlineSummary.startsAt)} · ${fmtClock(headlineSummary.startsAt)}`,
        image: headlineSummary.image,
      }
    : null;

  return (
    <>
      <Loader />
      <Nav overlay />
      <main id="main">
        <Hero teaser={teaser} />
        {showBash && <div className="wrap"><NewYearBashPromo /></div>}
        {headlineSummary && (
          <WhatsOn headline={headlineSummary} others={upcoming.filter((s) => s.id !== headlineSummary.id).slice(0, 4)} serverNow={now} />
        )}
        <Intro />
        <StayReveal />
        <Rooms />
        <Dine />
      </main>
      <Footer />
      <ScrollEffects />
    </>
  );
}
