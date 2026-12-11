"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sessionCookie, staffRequest } from "@/lib/backend";

export async function loginAction(form: FormData) {
  const next = form.get("next");
  const code = form.get("code");
  const destination = next === "check-in" ? "/admin/check-in" : next === "sales" ? "/admin/sales" : "/admin/events";
  const query = new URLSearchParams();
  if (next === "check-in" && typeof code === "string" && /^CPT-[A-Z2-9]{4}-[A-Z2-9]{4}$/i.test(code)) query.set("code", code);
  const response = await staffRequest("/session", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: form.get("password") }),
  }).catch(() => null);
  if (!response?.ok) {
    query.set("error", response?.status === 401 ? "1" : "service");
  } else {
    const { token, maxAge } = await response.json();
    (await cookies()).set(sessionCookie, token, {
      httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge,
    });
  }
  redirect(`${destination}${query.size ? `?${query}` : ""}`);
}

export async function logoutAction() {
  (await cookies()).delete(sessionCookie);
  redirect("/admin/events");
}
