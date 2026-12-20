import { aiReply, readReplyRequest } from "@/lib/ai";
import { aiKey, gate, json } from "@/lib/http";

export const runtime = "nodejs";
export const maxDuration = 30;

/**
 * Drafts one owner reply with the AI. Without GROQ_API_KEY, or when every model is
 * busy, it answers "unavailable" and the browser keeps its quick-mode draft.
 * Review text is never logged; only how the answer was made.
 */
export async function POST(request: Request) {
  const opened = await gate(request);
  if ("response" in opened) return opened.response;
  const req = readReplyRequest(opened.body);
  if (!req) return json(400, { error: "bad_request" }, opened.headers);
  const key = aiKey();
  if (!key) return json(200, { mode: "unavailable", reason: "no_key" }, opened.headers);

  const started = Date.now();
  const result = await aiReply(key, req);
  console.info("[reply]", JSON.stringify({ mode: result.reply ? "ai" : "quick", model: result.model || null, attempts: result.attempts, ms: Date.now() - started }));
  if (!result.reply) return json(200, { mode: "unavailable", reason: "busy" }, opened.headers);
  return json(200, { mode: "ai", reply: result.reply, model: result.model }, opened.headers);
}
