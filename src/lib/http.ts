import { LIMIT_PER_WINDOW, originAllowed, rateLimit } from "./guard.ts";

export function json(status: number, body: unknown, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers },
  });
}

export const aiKey = () => process.env.GROQ_API_KEY || process.env.AI_API_KEY || "";

/**
 * Shared front door of the AI endpoints: same-site Origin only, a per-visitor limit,
 * and a small JSON body. Returns the parsed body, or the response to send instead.
 */
export async function gate(request: Request, maxBytes = 12_000): Promise<{ body: Record<string, unknown>; headers: Record<string, string> } | { response: Response }> {
  if (!originAllowed(request.headers)) return { response: json(403, { error: "forbidden" }) };
  const ip = (request.headers.get("x-forwarded-for") || "").split(",")[0]!.trim() || "anon";
  const quota = rateLimit(ip);
  const headers = { "RateLimit-Limit": String(LIMIT_PER_WINDOW), "RateLimit-Remaining": String(quota.remaining), "RateLimit-Reset": String(quota.resetSeconds) };
  if (quota.blocked) return { response: json(200, { mode: "unavailable", reason: "rate_limit" }, headers) };
  try {
    const raw = await request.text();
    if (raw.length > maxBytes) throw new Error("too large");
    const body = JSON.parse(raw || "{}") as unknown;
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("not an object");
    return { body: body as Record<string, unknown>, headers };
  } catch {
    return { response: json(400, { error: "bad_request" }, headers) };
  }
}
