"use client";

import { useEffect } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

gsap.registerPlugin(ScrollTrigger, SplitText);

/**
 * Scroll effects driven by data attributes, so sections can stay server components.
 * Mount once, after the sections, on any page that uses them.
 *
 *   data-split          heading rises line by line from behind a mask when it enters
 *   data-words          paragraph whose words brighten as it scrolls through the viewport
 *   data-parallax="12"  frame whose [data-parallax-inner] drifts ±12% inside it
 *   data-wipe           frame that opens upward when it enters
 *   data-lift="20"      block that moves at a different speed from the page (±20%)
 *   data-rule           hairline that draws from left to right when it enters
 *   data-rise           footer wordmark that rises into place as the page ends
 *
 * Everything is skipped under prefers-reduced-motion; the CSS defaults are the final state.
 */
export default function ScrollEffects() {
  useEffect(() => {
    const mm = gsap.matchMedia();

    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const q = <T extends Element = HTMLElement>(sel: string) => Array.from(document.querySelectorAll<T & HTMLElement>(sel));
      const splits: SplitText[] = [];

      q("[data-split]").forEach((el) => {
        splits.push(
          SplitText.create(el, {
            type: "lines",
            mask: "lines",
            linesClass: "split-line",
            autoSplit: true,
            onSplit: (self) =>
              gsap.from(self.lines, {
                yPercent: 110,
                duration: 1.4,
                ease: "expo.out",
                stagger: 0.09,
                scrollTrigger: { trigger: el, start: "top 88%", once: true },
              }),
          }),
        );
      });

      q("[data-words]").forEach((el) => {
        splits.push(
          SplitText.create(el, {
            type: "words",
            autoSplit: true,
            onSplit: (self) =>
              gsap.fromTo(
                self.words,
                { opacity: 0.16 },
                {
                  opacity: 1,
                  ease: "none",
                  stagger: 0.1,
                  scrollTrigger: { trigger: el, start: "top 82%", end: "bottom 50%", scrub: true },
                },
              ),
          }),
        );
      });

      q("[data-parallax]").forEach((frame) => {
        const inner = frame.querySelector("[data-parallax-inner]");
        if (!inner) return;
        const amount = Number(frame.dataset.parallax) || 10;
        gsap.fromTo(
          inner,
          { yPercent: -amount },
          {
            yPercent: amount,
            ease: "none",
            scrollTrigger: { trigger: frame, start: "top bottom", end: "bottom top", scrub: true },
          },
        );
      });

      q("[data-wipe]").forEach((frame) => {
        const tl = gsap.timeline({ scrollTrigger: { trigger: frame, start: "top 85%", once: true } });
        tl.fromTo(
          frame,
          { clipPath: "inset(100% 0% 0% 0%)" },
          { clipPath: "inset(0% 0% 0% 0%)", duration: 1.6, ease: "expo.inOut" },
        ).from(frame.querySelector("img"), { scale: 1.25, duration: 2, ease: "expo.out" }, 0.2);
      });

      q("[data-lift]").forEach((el) => {
        const amount = Number(el.dataset.lift) || 15;
        gsap.fromTo(
          el,
          { yPercent: amount },
          {
            yPercent: -amount,
            ease: "none",
            scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true },
          },
        );
      });

      q("[data-rule]").forEach((el) => {
        gsap.fromTo(
          el,
          { scaleX: 0, transformOrigin: "0 50%" },
          {
            scaleX: 1,
            duration: 1.6,
            ease: "expo.out",
            scrollTrigger: { trigger: el, start: "top 92%", once: true },
          },
        );
      });

      q("[data-rise]").forEach((el) => {
        gsap.fromTo(
          el,
          { yPercent: 55 },
          {
            yPercent: 0,
            ease: "none",
            scrollTrigger: { trigger: el.parentElement, start: "top bottom", end: "bottom bottom", scrub: true },
          },
        );
      });

      ScrollTrigger.sort();
      ScrollTrigger.refresh();

      return () => splits.forEach((s) => s.revert());
    });

    return () => mm.revert();
  }, []);

  return null;
}
