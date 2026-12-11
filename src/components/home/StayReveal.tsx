"use client";

import Image from "next/image";
import { useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { images } from "@/content/images";
import { site } from "@/content/site";
import styles from "./StayReveal.module.css";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const words = ["Thirty-five", "rooms"];

/**
 * Pinned scene: a small window in the middle of the screen opens until the bedroom fills
 * it, while the heading parts to either side. Without motion it is simply a full-bleed
 * photo with the heading on it.
 */
export default function StayReveal() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const q = gsap.utils.selector(root);
        root.current!.dataset.animated = "true";
        const mobile = window.innerWidth < 700;
        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: root.current,
            start: "top top",
            end: "+=170%",
            pin: q("[data-stage]")[0],
            scrub: 0.8,
          },
        });
        tl.fromTo(
          q("[data-window]"),
          { clipPath: mobile ? "inset(32% 18% 32% 18%)" : "inset(26% 37% 26% 37%)" },
          { clipPath: "inset(0% 0% 0% 0%)", duration: 1 },
        )
          .fromTo(q("[data-window] img"), { scale: 1.35 }, { scale: 1, duration: 1 }, 0)
          .to(q("[data-part='0']"), { xPercent: -60, autoAlpha: 0, duration: 0.6 }, 0.05)
          .to(q("[data-part='1']"), { xPercent: 60, autoAlpha: 0, duration: 0.6 }, 0.05)
          .fromTo(q("[data-caption] > *"), { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.3, stagger: 0.06 }, 0.75)
          .to({}, { duration: 0.25 });
        return () => {
          delete root.current?.dataset.animated;
        };
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section ref={root} id="stay" className={styles.stay} aria-labelledby="stay-title">
      <div className={styles.stage} data-stage>
        <div className={styles.window} data-window data-cursor="Rooms">
          <Image
            src={images.bed.src}
            alt={images.bed.alt}
            fill
            sizes="100vw"
            style={{ objectFit: "cover", objectPosition: "50% 60%" }}
          />
          <div className={styles.shade} aria-hidden="true" />
        </div>

        <p className={styles.parting} aria-hidden="true">
          {words.map((w, i) => (
            <span key={w} data-part={i}>
              {w}
            </span>
          ))}
        </p>

        <div className={styles.caption} data-caption>
          <h2 id="stay-title" className={styles.title}>
            {words.join(" ")}
          </h2>
          <p className={styles.text}>
            Quiet, air-conditioned rooms for business trips and time with family.
          </p>
          <a href="#rooms" className={`link ${styles.more}`}>
            See the rooms
          </a>
        </div>
      </div>
      <span className="visually-hidden">{site.rooms} rooms</span>
    </section>
  );
}
