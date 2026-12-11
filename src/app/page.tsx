import Footer from "@/components/Footer";
import Hero, { type HeroTeaser } from "@/components/home/Hero";
import Loader from "@/components/home/Loader";
import { Dine, Intro, Rooms } from "@/components/home/Sections";
import StayReveal from "@/components/home/StayReveal";
import WhatsOn from "@/components/home/WhatsOn";
import Nav from "@/components/Nav";
import ScrollEffects from "@/components/ScrollEffects";
import { getEvents } from "@/lib/backend";
import { fmtClock, fmtDayShort } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function Home() {
  const { list: summaries, featuredId, now } = await getEvents();
  const headlineSummary = summaries.find((item) => item.id === featuredId);

  const teaser: HeroTeaser | null = headlineSummary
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
        {headlineSummary && (
          <WhatsOn headline={headlineSummary} others={summaries.filter((s) => s.id !== headlineSummary.id).slice(0, 4)} serverNow={now} />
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
