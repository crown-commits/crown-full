"use client";

import { useEffect, useState } from "react";
import { newYearBash } from "@/content/new-year-bash";
import styles from "./page.module.css";

const midnight = Date.parse(newYearBash.midnight);

export default function MidnightCountdown({ serverNow }: { serverNow: number }) {
  const [now, setNow] = useState(serverNow);

  useEffect(() => {
    if (Date.now() >= midnight) {
      setNow(midnight);
      return;
    }
    setNow(Date.now());
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= midnight) window.clearInterval(timer);
    }, 1_000);
    return () => window.clearInterval(timer);
  }, []);

  if (now >= midnight) return <p className={styles.midnightGreeting}>Happy New Year!</p>;

  const remaining = Math.ceil((midnight - now) / 1_000);
  const units = [
    { label: "Days", value: Math.floor(remaining / 86_400) },
    { label: "Hours", value: Math.floor(remaining / 3_600) % 24 },
    { label: "Minutes", value: Math.floor(remaining / 60) % 60 },
    { label: "Seconds", value: remaining % 60 },
  ];

  return (
    <dl className={styles.countdown} aria-label="Countdown to midnight, India Standard Time" role="timer">
      {units.map(({ label, value }) => (
        <div className={styles.countdownUnit} key={label}>
          <dt>{label}</dt>
          <dd><span key={value}>{String(value).padStart(2, "0")}</span></dd>
        </div>
      ))}
    </dl>
  );
}
