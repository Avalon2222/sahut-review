import { aiReport, readReportFacts } from "@/lib/ai";
import { aiKey, gate, json } from "@/lib/http";

export const runtime = "nodejs";
export const maxDuration = 30;

/** Writes the weekly summary with the AI from numbers the browser computed (re-checked here). */
export async function POST(request: Request) {
  const opened = await gate(request, 16_000);
  if ("response" in opened) return opened.response;
  const input = readReportFacts(opened.body);
  if (!input) return json(400, { error: "bad_request" }, opened.headers);
  const key = aiKey();
  if (!key) return json(200, { mode: "unavailable", reason: "no_key" }, opened.headers);

  const started = Date.now();
  const result = await aiReport(key, input.facts, input.lang);
  console.info("[report]", JSON.stringify({ mode: result.value ? "ai" : "quick", model: result.model || null, attempts: result.attempts, ms: Date.now() - started }));
  if (!result.value) return json(200, { mode: "unavailable", reason: "busy" }, opened.headers);
  return json(200, { mode: "ai", report: result.value }, opened.headers);
}
