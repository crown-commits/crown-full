import { type NextRequest } from "next/server";
import { staffRequest } from "@/lib/backend";

type Params = { params: Promise<{ path?: string[] }> };

async function proxy(req: NextRequest, { params }: Params) {
  const { path = [] } = await params;
  if (path[0] !== "events") return Response.json({ error: "Route not found." }, { status: 404 });
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (req.headers.get("sec-fetch-site") === "cross-site" || (origin && URL.parse(origin)?.host !== host)) {
    return Response.json({ error: "Open the staff dashboard to continue." }, { status: 403 });
  }
  try {
    const upstream = await staffRequest(`/${path.map(encodeURIComponent).join("/")}`, {
      method: req.method,
      headers: { "Content-Type": "application/json" },
      body: req.method === "GET" ? undefined : await req.text(),
    });
    return new Response(upstream.body, {
      status: upstream.status,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("[staff proxy]", error);
    return Response.json({ error: "The events service is unavailable. Try again shortly." }, { status: 502 });
  }
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const DELETE = proxy;
