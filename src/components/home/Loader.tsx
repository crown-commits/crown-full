"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import styles from "./Loader.module.css";

declare global {
  interface Window {
    __cpIntro?: boolean;
  }
}

const WORD = "Crown Palace";

function heroImageReady(): Promise<void> {
  const img = document.querySelector<HTMLImageElement>("[data-hero-media] img");
  if (!img || img.complete) return Promise.resolve();
  return img.decode().catch(() => undefined);
}

/**
 * First visit in a session: the name rises, a hairline fills while the hero photo and fonts
 * load, then the panel lifts away and hands over to the hero. Later visits, reduced motion
 * and no-JS skip it (see the INIT script and CSS).
 */
export default function Loader() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const html = document.documentElement;
    const start = () => {
      window.__cpIntro = true;
      window.dispatchEvent(new Event("cp:intro"));
    };
    if (html.classList.contains("rm") || html.classList.contains("cp-seen")) {
      start();
      return;
    }

    const el = root.current!;
    window.__lenis?.stop();
    html.style.overflow = "hidden";

    const timeout = new Promise<void>((r) => setTimeout(r, 2600));
    const ready = Promise.race([Promise.all([document.fonts.ready, heroImageReady()]).then(() => undefined), timeout]);

    const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
    tl.from(el.querySelectorAll("[data-l]"), { yPercent: 115, duration: 1.3, stagger: 0.04 }, 0.1).fromTo(
      el.querySelector("[data-line]"),
      { scaleX: 0 },
      { scaleX: 0.75, duration: 1.6, ease: "power2.out" },
      0.2,
    );

    let cancelled = false;
    Promise.all([ready, new Promise((r) => setTimeout(r, 1500))]).then(() => {
      if (cancelled) return;
      gsap
        .timeline()
        .to(el.querySelector("[data-line]"), { scaleX: 1, duration: 0.45, ease: "power2.inOut" })
        .to(el.querySelectorAll("[data-l]"), { yPercent: -115, duration: 0.8, stagger: 0.025, ease: "expo.in" }, "<0.1")
        .to(el, { yPercent: -100, duration: 1.2, ease: "expo.inOut", onStart: start }, "-=0.25")
        .add(() => {
          el.style.display = "none";
          html.style.overflow = "";
          window.__lenis?.start();
          try {
            sessionStorage.setItem("cp-seen", "1");
          } catch {}
        });
    });

    return () => {
      cancelled = true;
      tl.kill();
      html.style.overflow = "";
      window.__lenis?.start();
    };
  }, []);

  return (
    <div ref={root} className={styles.loader} aria-hidden="true">
      <p className={styles.word}>
        {WORD.split("").map((c, i) => (
          <span key={i} className={styles.mask}>
            <span data-l>{c === " " ? " " : c}</span>
          </span>
        ))}
      </p>
      <span className={styles.line} data-line />
      <p className={styles.place}>Sagar, Madhya Pradesh</p>
    </div>
  );
}
