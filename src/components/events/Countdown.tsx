"use client";

import { useEffect, useState } from "react";
import styles from "./Countdown.module.css";

type Props = { startsAt: string; endsAt: string; serverNow: number; tone?: "light" | "dark" };

/**
 * Days, hours and minutes until the event starts; "Happening now" while it runs.
 * Starts from the server's clock so the first render matches, then follows the browser's.
 */
export default function Countdown({ startsAt, endsAt, serverNow, tone = "light" }: Props) {
  const [now, setNow] = useState(serverNow);

  useEffect(() => {
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 20_000);
    return () => window.clearInterval(id);
  }, []);

  const start = Date.parse(startsAt);
  const end = Date.parse(endsAt);
  if (now >= end) return null;

  if (now >= start) {
    return (
      <p className={styles.live} data-tone={tone}>
        <span className={styles.pulse} aria-hidden="true" />
        Happening now
      </p>
    );
  }

  const diff = start - now;
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  const minutes = Math.floor((diff % 3_600_000) / 60_000);
  const units = [
    { n: days, label: days === 1 ? "day" : "days" },
    { n: hours, label: hours === 1 ? "hour" : "hours" },
    { n: minutes, label: minutes === 1 ? "minute" : "minutes" },
  ];

  return (
    <div className={styles.countdown} data-tone={tone} role="timer" aria-label={`Starts in ${days} days, ${hours} hours and ${minutes} minutes`}>
      <p className={styles.label}>Starts in</p>
      <div className={styles.units} aria-hidden="true">
        {units.map((u) => (
          <span key={u.label} className={styles.unit}>
            <span className={styles.num}>{String(u.n).padStart(2, "0")}</span>
            <span className={styles.unitLabel}>{u.label}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
