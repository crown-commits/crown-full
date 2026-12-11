
// Simple per-IP throttle shared by the request endpoints: 8 requests an hour.
// It lives in memory, so it resets when the server restarts.
const g = globalThis as unknown as { __cpHits?: Map<string, number[]> };
const hits: Map<string, number[]> = (g.__cpHits ??= new Map<string, number[]>());

export function throttled(ip: string, limit = 8) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 3_600_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > limit;
}
