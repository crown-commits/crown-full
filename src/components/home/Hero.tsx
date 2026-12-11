"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { images } from "@/content/images";
import { isEventUpload } from "@/lib/event-media";
import styles from "./Hero.module.css";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const WORD = "Crown Palace";

export type HeroTeaser = {
  href: string;
  title: string;
  when: string;
  image?: { src: string; alt: string; focus?: string };
  label?: string;
  scrollTarget?: string;
};

export default function Hero({ teaser }: { teaser?: HeroTeaser | null }) {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const q = gsap.utils.selector(root);
      gsap.set(q("[data-hero-hide]"), { visibility: "visible" });
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      // As the page scrolls, the photo sinks slower than the page and the name lifts away.
      const scrub = { trigger: root.current, start: "top top", end: "bottom top", scrub: true };
      gsap.to(q("[data-hero-media]"), { yPercent: 24, ease: "none", scrollTrigger: scrub });
      gsap.to(q("[data-hero-word]"), { yPercent: -45, ease: "none", scrollTrigger: { ...scrub } });
      gsap.to(q("[data-hero-shade]"), { opacity: 0.75, ease: "none", scrollTrigger: { ...scrub } });

      // Page-load sequence, started when the loader lifts (or straight away).
      const intro = gsap
        .timeline({ paused: true, defaults: { ease: "expo.out" } })
        .from(q("[data-hero-media] img"), { scale: 1.32, duration: 2.8 }, 0)
        .from(q("[data-l]"), { yPercent: 118, duration: 1.7, stagger: 0.045 }, 0.2)
        .from(q("[data-hero-fade]"), { autoAlpha: 0, y: 18, duration: 1.3, stagger: 0.12 }, 0.9);

      const play = () => intro.play();
      if (window.__cpIntro) play();
      else window.addEventListener("cp:intro", play, { once: true });
      return () => window.removeEventListener("cp:intro", play);
    },
    { scope: root },
  );

  return (
    <section ref={root} className={`${styles.hero} on-dark`} aria-labelledby="hero-title">
      <div className={styles.media} data-hero-media>
        <Image
          src={images.hero.src}
          alt={images.hero.alt}
          fill
          priority
          sizes="100vw"
          style={{ objectFit: "cover", objectPosition: "50% 38%" }}
        />
      </div>
      <div className={styles.shade} data-hero-shade aria-hidden="true" />

      <div className={styles.content}>
        <div className={styles.row}>
          <p className={styles.place} data-hero-hide data-hero-fade>
            A hotel on Makronia Road, Sagar
          </p>
          {teaser ? (
            <Link href={teaser.href} className={styles.teaser} data-hero-hide data-hero-fade data-cursor="Tickets">
                {teaser.image && <span className={styles.teaserThumb} aria-hidden="true">
                  <Image src={teaser.image.src} alt="" fill sizes="96px" unoptimized={isEventUpload(teaser.image.src)}
                    style={{ objectFit: "cover", objectPosition: teaser.image.focus ?? "center" }} />
                </span>}
              <span className={styles.teaserText}>
                <span className={styles.teaserKicker}>
                  <span className={styles.pulse} aria-hidden="true" />
                  {teaser.label ?? "Tickets on sale"}
                </span>
                <span className={styles.teaserTitle}>{teaser.title}</span>
                <span className={styles.teaserWhen}>{teaser.when}</span>
              </span>
            </Link>
          ) : (
            <p className={styles.meta} data-hero-hide data-hero-fade>
              Thirty-five rooms, a restaurant and a calendar of live events.
            </p>
          )}
          <a href={teaser ? teaser.scrollTarget ?? "#whats-on" : "#intro"} className={styles.cue} data-hero-hide data-hero-fade>
            <span>Scroll</span>
            <span className={styles.cueLine} aria-hidden="true" />
          </a>
        </div>

        <h1 id="hero-title" className={styles.word} data-hero-word data-hero-hide aria-label={WORD}>
          {WORD.split("").map((c, i) => (
            <span key={i} className={styles.mask} aria-hidden="true">
              <span data-l>{c === " " ? " " : c}</span>
            </span>
          ))}
        </h1>
      </div>
    </section>
  );
}
