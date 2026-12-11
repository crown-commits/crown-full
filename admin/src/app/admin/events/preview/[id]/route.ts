import { publicSite, staffRequest } from "@/lib/backend";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const upstream = await staffRequest(`/events/${encodeURIComponent(id)}/preview`);
  if (!upstream.ok) return new Response("Preview unavailable. Sign in to the events dashboard.", { status: upstream.status });
  const { slug, token } = await upstream.json();
  return Response.redirect(`${publicSite()}/events/${encodeURIComponent(slug)}?preview=${encodeURIComponent(token)}`, 307);
}
