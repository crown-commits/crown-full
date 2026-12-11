"use client";

import { useRef } from "react";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

/** For a booking that has just gone through, the tickets slide in one after another. */
export default function TicketsReveal({ children, animate }: { children: React.ReactNode; animate: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      if (!animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      gsap.from(root.current!.querySelectorAll("[data-ticket]"), {
        clipPath: "inset(0% 0% 100% 0%)",
        y: 30,
        duration: 1.3,
        ease: "expo.out",
        stagger: 0.12,
        delay: 0.2,
      });
    },
    { scope: root },
  );
  return <div ref={root}>{children}</div>;
}
