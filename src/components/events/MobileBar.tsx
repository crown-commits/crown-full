"use client";

import { useEffect, useState } from "react";
import styles from "./MobileBar.module.css";

/** Phones only: a bar pinned to the bottom of the screen until the ticket panel is in view. */
export default function MobileBar({ price, title, target = "tickets" }: { price: string; title: string; target?: string }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const panel = document.getElementById(target);
    if (!panel) return;
    const io = new IntersectionObserver(([e]) => setShow(!e.isIntersecting && e.boundingClientRect.top > 0), {
      rootMargin: "0px 0px -20% 0px",
    });
    io.observe(panel);
    return () => io.disconnect();
  }, [target]);

  const go = () => {
    const el = document.getElementById(target);
    if (!el) return;
    if (window.__lenis) window.__lenis.scrollTo(el, { offset: -90 });
    else el.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className={`${styles.bar} on-dark`} data-show={show} aria-hidden={!show}>
      <div className={styles.text}>
        <span className={styles.title}>{title}</span>
        <span className={styles.price}>{price}</span>
      </div>
      <button type="button" className="btn btn-solid" onClick={go} tabIndex={show ? 0 : -1}>
        <span>Book tickets</span>
      </button>
    </div>
  );
}
