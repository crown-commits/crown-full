import "server-only";
import type { Order, TicketedEvent } from "./types";

const backendUrl = () => (process.env.BACKEND_URL || "http://127.0.0.1:5000").replace(/\/$/, "");
export const adminUrl = () => (process.env.ADMIN_URL || "http://localhost:3001").replace(/\/$/, "");
export const MAX_TICKETS_PER_ORDER = 10;
export const HOLD_MINUTES = 15;

export type TierAvailability = Record<string, { sold: number; held: number; remaining: number }>;
export type EventSummary = Pick<TicketedEvent, "id" | "slug" | "title" | "teaser" | "startsAt" | "endsAt" | "image" | "category" | "theme"> & {
  featured?: boolean;
  priceFrom: number;
  remaining: number;
  capacity: number;
  soldOut: boolean;
  lowNote: string | null;
};
export type EventDetail = {
  event: TicketedEvent;
  preview: boolean;
  now: number;
  inventory: TierAvailability;
  open: boolean;
  from: number;
  others: EventSummary[];
};
type Calendar = { now: number; list: EventSummary[]; featuredId: string | null; unavailable?: boolean };

async function request<T>(path: string): Promise<T | null> {
  const response = await fetch(`${backendUrl()}${path}`, { cache: "no-store", signal: AbortSignal.timeout(8_000) });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Crown Palace API returned ${response.status}.`);
  return response.json() as Promise<T>;
}

export async function getEvents(): Promise<Calendar> {
  const empty = { now: Date.now(), list: [], featuredId: null };
  try {
    return await request<Calendar>("/api/events") ?? empty;
  } catch (error) {
    console.error("[events backend]", error);
    return { ...empty, unavailable: true };
  }
}

export function getEvent(slug: string, preview?: string) {
  return request<EventDetail>(`/api/events/${encodeURIComponent(slug)}${preview ? `?preview=${encodeURIComponent(preview)}` : ""}`);
}

type TicketResult = {
  order: Order;
  status: Order["status"] | "expired";
  event: Pick<TicketedEvent, "slug" | "title" | "startsAt" | "endsAt" | "dateOnly"> & { cancelled: boolean };
};
export function getTickets(ref: string, token: string) {
  return request<TicketResult>(`/api/tickets/${encodeURIComponent(ref)}?k=${encodeURIComponent(token)}`);
}
