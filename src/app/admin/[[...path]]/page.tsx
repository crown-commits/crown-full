import { redirect } from "next/navigation";
import { adminUrl } from "@/lib/backend";

export const dynamic = "force-dynamic";

export default async function StaffRedirect({ params, searchParams }: {
  params: Promise<{ path?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { path = [] } = await params;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === "string") query.set(key, value);
    else for (const item of value ?? []) query.append(key, item);
  }
  redirect(`${adminUrl()}/admin${path.length ? `/${path.map(encodeURIComponent).join("/")}` : ""}${query.size ? `?${query}` : ""}`);
}
