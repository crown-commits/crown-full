import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import type { Order, TicketedEvent } from "./types";

export const sessionCookie = "cp_admin";
export const publicSite = () => (process.env.PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
export const backend = () => (process.env.BACKEND_URL || "http://127.0.0.1:5000").replace(/\/$/, "");

export type TierAvailability = Record<string, { sold: number; held: number; remaining: number }>;
export type DeskOrder = Omit<Order, "token"> & { displayStatus: Order["status"] | "expired" };
export type Dashboard = {
  events: TicketedEvent[];
  orders: DeskOrder[];
  now: number;
  inventory: Record<string, TierAvailability>;
};

export async function staffRequest(path: string, init: RequestInit = {}) {
  const token = (await cookies()).get(sessionCookie)?.value;
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return fetch(`${backend()}/api/staff${path}`, {
    ...init, headers, cache: "no-store", signal: AbortSignal.timeout(15_000),
  });
}

export const staffState = cache(async () => {
  try {
    const response = await staffRequest("/session");
    if (!response.ok) throw new Error("Staff service unavailable.");
    return await response.json() as { enabled: boolean; signedIn: boolean; unavailable?: boolean };
  } catch (error) {
    console.error("[staff session]", error);
    return { enabled: false, signedIn: false, unavailable: true };
  }
});

export async function requireDashboard() {
  const response = await staffRequest("/dashboard");
  if (!response.ok) throw new Error("The events service could not load the dashboard.");
  return response.json() as Promise<Dashboard>;
}
