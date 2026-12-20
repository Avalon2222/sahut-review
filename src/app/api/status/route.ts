import { aiKey, json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Tells the page whether AI mode is configured. Never reveals the key. */
export function GET() {
  return json(200, { ai: Boolean(aiKey()) });
}
