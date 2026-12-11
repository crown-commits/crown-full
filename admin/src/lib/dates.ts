const TZ = "Asia/Kolkata";

/** Today's date in India as YYYY-MM-DD. */
export function todayIST(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
}

export function isISODate(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

export function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

const parts = (iso: string) => new Date(`${iso}T00:00:00Z`);

// Formatting is done by hand rather than with Intl so the server and every browser
// produce identical text (ICU versions differ, which breaks React hydration).
export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function fmtLong(iso: string): string {
  const d = parts(iso);
  return `${WEEKDAYS[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function fmtShort(iso: string): string {
  const d = parts(iso);
  return `${WEEKDAYS[d.getUTCDay()].slice(0, 3)} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()].slice(0, 3)}`;
}

export function fmtDay(iso: string) {
  const d = parts(iso);
  return {
    day: d.getUTCDate(),
    month: MONTHS[d.getUTCMonth()].slice(0, 3),
    weekday: WEEKDAYS[d.getUTCDay()].slice(0, 3),
  };
}

export function monthStart(iso: string): string {
  return `${iso.slice(0, 7)}-01`;
}

export function monthEnd(iso: string): string {
  const d = parts(monthStart(iso));
  d.setUTCMonth(d.getUTCMonth() + 1);
  d.setUTCDate(0);
  return d.toISOString().slice(0, 10);
}

export function addMonths(iso: string, n: number): string {
  const d = parts(monthStart(iso));
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 10);
}

export function fmtMonth(iso: string): string {
  const d = parts(iso);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** 0 = Monday … 6 = Sunday */
export function weekdayMon0(iso: string): number {
  return (parts(iso).getUTCDay() + 6) % 7;
}

/** Indian digit grouping: 440000 -> 4,40,000 */
export function count(n: number): string {
  const neg = n < 0;
  const str = String(Math.round(Math.abs(n)));
  const out = str.length <= 3 ? str : `${str.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",")},${str.slice(-3)}`;
  return neg ? `-${out}` : out;
}

/** ₹2,949.82 when there are paise, ₹1,500 when there aren't. */
export function rupees(n: number) {
  const totalPaise = Math.round(Math.abs(n) * 100);
  const paise = totalPaise % 100;
  const sign = n < 0 && totalPaise ? "-" : "";
  return `${sign}₹${count((totalPaise - paise) / 100)}${paise ? `.${String(paise).padStart(2, "0")}` : ""}`;
}

/** +919876543210 -> +91 98765 43210 */
export function fmtPhone(p: string): string {
  const m = /^\+91(\d{5})(\d{5})$/.exec(p);
  return m ? `+91 ${m[1]} ${m[2]}` : p;
}
