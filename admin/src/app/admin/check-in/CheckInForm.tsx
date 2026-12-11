"use client";

import { useState, type FormEvent } from "react";
import { fmtClock, fmtDayShort } from "@/lib/time";
import styles from "../events/staff.module.css";

type Admission = {
  already: boolean;
  checkedInAt: string;
  admit: number;
  tier: string;
  name: string;
  event: string;
  ref: string;
};

export default function CheckInForm({ initialCode }: { initialCode: string }) {
  const [code, setCode] = useState(initialCode);
  const [result, setResult] = useState<Admission | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setResult(null);
    setError("");
    try {
      const response = await fetch("/api/staff/events/check-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error ?? "Could not check in this ticket.");
      setResult(data);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not check in this ticket. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <form onSubmit={submit} className={styles.login}>
        <label className={styles.field}>Ticket code
          <input type="text" value={code} onChange={(e) => {
            setCode(e.target.value.toUpperCase());
            setError("");
            setResult(null);
          }} required maxLength={22} placeholder="CPT-XXXX-XXXX" autoComplete="off" spellCheck={false} disabled={busy} />
        </label>
        <button type="submit" className={styles.primary} disabled={busy}>{busy ? "Checking…" : "Check in ticket"}</button>
      </form>
      {error && <p className={styles.error} role="alert">{error}</p>}
      {result && (
        <div className={styles.result} role="status" data-repeat={result.already}>
          <p><strong>{result.already ? "Already checked in" : `Admit ${result.admit} ${result.admit === 1 ? "guest" : "guests"}`}</strong></p>
          <p>{result.event} · {result.tier}</p>
          <p>{result.name} · {result.ref}</p>
          <p>{fmtDayShort(result.checkedInAt)}, {fmtClock(result.checkedInAt)} IST</p>
        </div>
      )}
    </>
  );
}
