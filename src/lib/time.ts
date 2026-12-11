import { fmtLong, MONTHS, WEEKDAYS } from "./dates";

/**
 * Event times are stored as ISO strings with the +05:30 offset and always shown in India
 * time, formatted by hand so server and browser produce identical text.
 */
const IST = 330 * 60_000;

function ist(iso: string) {
  return new Date(Date.parse(iso) + IST);
}

export function istDate(iso: string): string {
  return ist(iso).toISOString().slice(0, 10);
}

export function fmtClock(iso: string): string {
  const d = ist(iso);
  const h = d.getUTCHours();
  const m = d.getUTCMinutes();
  const hh = h % 12 === 0 ? 12 : h % 12;
  const suffix = h < 12 ? "am" : "pm";
  if (h === 0 && m === 0) return "midnight";
  return m ? `${hh}:${String(m).padStart(2, "0")} ${suffix}` : `${hh} ${suffix}`;
}

/** "Thursday 31 December" */
export function fmtDayLong(iso: string): string {
  const d = ist(iso);
  return `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

/** "Thu 31 Dec" */
export function fmtDayShort(iso: string): string {
  const d = ist(iso);
  return `${WEEKDAYS[d.getUTCDay()].slice(0, 3)} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()].slice(0, 3)}`;
}

export function dateParts(iso: string) {
  const d = ist(iso);
  return {
    day: d.getUTCDate(),
    month: MONTHS[d.getUTCMonth()],
    monthShort: MONTHS[d.getUTCMonth()].slice(0, 3),
    weekday: WEEKDAYS[d.getUTCDay()],
    year: d.getUTCFullYear(),
  };
}

/** Shows the closing date when an event runs into a later day. */
export function fmtWhen(startsAt: string, endsAt: string, dateOnly?: boolean): string {
  if (dateOnly) return fmtLong(istDate(startsAt));
  const start = `${fmtDayLong(startsAt)}, ${fmtClock(startsAt)}`;
  const end = fmtClock(endsAt);
  if (istDate(startsAt) === istDate(endsAt)) return `${start} to ${end}`;
  return `${start} to ${fmtDayLong(endsAt)}, ${end}`;
}

/** iCalendar UTC stamp: 20261231T143000Z */
export function icsStamp(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}
