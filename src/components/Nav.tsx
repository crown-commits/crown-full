"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import styles from "./Nav.module.css";

const links = [
  { label: "Events", hash: "/events" },
  { label: "Rooms", hash: "#stay" },
  { label: "Dine", hash: "#dine" },
];

/**
 * `overlay` sits transparent over the home hero, then turns solid once the hero has
 * scrolled away. The bar slides out of view while scrolling down and returns on the way up.
 */
export default function Nav({ overlay = false }: { overlay?: boolean }) {
  const [open, setOpen] = useState(false);
  const [solid, setSolid] = useState(!overlay);
  const [hidden, setHidden] = useState(false);
  const last = useRef(0);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      if (overlay) setSolid(y > window.innerHeight * 0.85);
      setHidden(y > 160 && y > last.current);
      last.current = y;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [overlay]);

  useEffect(() => {
    if (!open) return;
    window.__lenis?.stop();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      window.__lenis?.start();
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const href = (hash: string) => (hash.startsWith("/") ? hash : `/${hash}`);

  return (
    <header
      className={`site-nav ${styles.nav}`}
      data-solid={solid && !open}
      data-hidden={hidden && !open}
      data-open={open}
    >
      <div className={styles.bar}>
        <Link href="/" className={styles.mark} aria-label="Hotel The Crown Palace, home" onClick={() => setOpen(false)}>
          Hotel The Crown Palace
        </Link>

        <nav aria-label="Main" className={styles.links}>
          {links.map((l) => (
            <a key={l.hash} href={href(l.hash)}>
              {l.label}
            </a>
          ))}
        </nav>

        <div className={styles.actions}>
          <Link href="/events#calendar" className={`btn ${styles.tickets}`}>
            <span>Tickets</span>
          </Link>
          <button
            type="button"
            className={styles.menuBtn}
            aria-expanded={open}
            aria-controls="site-menu"
            onClick={() => setOpen((o) => !o)}
          >
            <span className={styles.menuIcon} aria-hidden="true" />
            <span className="visually-hidden">{open ? "Close menu" : "Open menu"}</span>
          </button>
        </div>
      </div>

      <div id="site-menu" className={styles.menu} data-open={open} aria-hidden={!open}>
        <nav aria-label="Main, full screen" className={styles.menuLinks}>
          {links.map((l, i) => (
            <a
              key={l.label}
              href={href(l.hash)}
              tabIndex={open ? 0 : -1}
              style={{ transitionDelay: open ? `${0.12 + i * 0.06}s` : "0s" }}
              onClick={() => setOpen(false)}
            >
              <span>{l.label}</span>
            </a>
          ))}
        </nav>
        <p className={styles.menuFoot}>Makronia Road, Sagar, Madhya Pradesh</p>
      </div>
    </header>
  );
}
