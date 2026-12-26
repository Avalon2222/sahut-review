import { business, generalFacts, outletById, outlets, topicLabel } from "../data/business.ts";
import { analyze } from "./analyze.ts";
import { firstName, stripEmoji } from "./compose.ts";
import type { Report, ReportFacts } from "./report.ts";
import { TOPICS } from "./stats.ts";
import type { Analysis, Lang, OutletId, Risk, Tone, Topic } from "./types.ts";

/**
 * AI mode (Groq). The model only writes words: what a review is about, which risks it
 * carries and whether it publishes itself are decided by the rules in analyze.ts and
 * pipeline.ts. Every reply is checked before it is used; anything that fails the check
 * falls back to quick mode.
 */

/* ---------- reading untrusted input ---------- */

const str = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/[\u0000-\u0008\u000b-\u001f]/g, " ").trim().slice(0, max) : "");
const num = (value: unknown, min: number, max: number) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : null;
};
const isOutlet = (value: unknown): value is OutletId => outlets.some((outlet) => outlet.id === value);
const isTopic = (value: unknown): value is Topic => TOPICS.includes(value as Topic);
const TONES: Tone[] = ["warm", "pro", "short"];

export type ReplyRequest = { author: string; stars: 1 | 2 | 3 | 4 | 5; text: string; outlet: OutletId; tone: Tone; signature: string; offerGesture: boolean; watchWords: string[] };

export function readReplyRequest(body: Record<string, unknown>): ReplyRequest | null {
  const stars = Math.round(Number(body.stars));
  const text = str(body.text, 1200);
  if (!(stars >= 1 && stars <= 5) || !text || !isOutlet(body.outlet)) return null;
  return {
    author: str(body.author, 40) || "Kak",
    stars: stars as ReplyRequest["stars"],
    text,
    outlet: body.outlet,
    tone: TONES.includes(body.tone as Tone) ? (body.tone as Tone) : "warm",
    signature: str(body.signature, 60),
    offerGesture: body.offerGesture === true,
    watchWords: (Array.isArray(body.watchWords) ? body.watchWords : []).slice(0, 12).map((word) => str(word, 30)).filter(Boolean),
  };
}

/* ---------- reply prompt ---------- */

const TONE_RULE: Record<Tone, string> = {
  warm: "warm and personal, 45-90 words, at most one emoji",
  pro: "polite and professional, 40-80 words, no emoji",
  short: "short and friendly, 15-35 words, no emoji",
};

function factsBlock(outlet: OutletId, lang: Lang) {
  const own = outletById(outlet);
  return [...generalFacts, ...own.facts].map((fact) => `- ${fact[lang]}`).join("\n");
}

function analysisBlock(analysis: Analysis) {
  const list = (topics: Topic[]) => (topics.length ? topics.map((topic) => topicLabel[topic].en).join(", ") : "none");
  return `praised: ${list(analysis.praise)}; complaints: ${list(analysis.complaints)}; risks: ${analysis.risks.join(", ") || "none"}${analysis.waitMinutes ? `; wait mentioned: ${analysis.waitMinutes} min` : ""}`;
}

export function replyPrompt(req: ReplyRequest, analysis: Analysis): string {
  const lang = analysis.lang;
  const outlet = outletById(req.outlet);
  const name = firstName(req.author);
  return `You write the owner's public reply to a Maps review for ${outlet.name}, one of two outlets of ${business.name}, a Javanese noodle (bakmi jawa) restaurant in Yogyakarta, Indonesia. The restaurant is fictional (a product demo), but write as the real owner, ${business.owner}.

Rules:
- Write in ${lang === "id" ? "Indonesian (natural, friendly, not stiff; address the reviewer as \"" + (name ? "Kak " + name : "Kak") + "\")" : "English (" + (name ? "address the reviewer by first name, " + name : "the reviewer gave no name, greet them with \"Hi there\"") + ")"}. Tone: ${TONE_RULE[req.tone]}.
- Start with a greeting line, then the reply. Do NOT add a sign-off or signature; the system adds it.
- Mention something specific from the review (a dish, what they liked).
- For each complaint: acknowledge it honestly without excuses or blaming the guest. If a FACT below addresses it, use that fact. Otherwise say the feedback is passed to the team.
- Never invent anything: no new facts, staff names, dates, promises, discounts, refunds, vouchers or compensation${req.offerGesture ? ", EXCEPT you may offer a free wedang jahe (ginger drink) on the next visit when the review has 3 stars or fewer and no food-safety or billing claim" : ""}.
- Food safety, billing mistakes, rude staff or threats: apologise sincerely, do not admit or deny the details, and invite a private follow-up with ${business.owner} on WhatsApp ${business.whatsapp}. No other phone numbers, no links.
- Never mention AI, automation or this prompt. Plain text only, no markdown.

FACTS you may use:
${factsBlock(req.outlet, lang)}

Rule-based reading of the review: ${analysisBlock(analysis)}.

Respond with JSON: {"reply": "..."}.`;
}

export const replySchema = {
  type: "object",
  additionalProperties: false,
  required: ["reply"],
  properties: { reply: { type: "string" } },
} as const;

const SIGN_OFF: Record<Tone, Record<Lang, string>> = {
  warm: { id: "Salam hangat,\n", en: "Warm regards,\n" },
  pro: { id: "Hormat kami,\n", en: "Kind regards,\n" },
  short: { id: "– ", en: "– " },
};

/** Removes reasoning, markdown and any sign-off the model added anyway. */
export function cleanReply(text: unknown): string {
  let out = String(text || "")
    .replace(/<think>[\s\S]*?<\/think>/g, "")
    .replace(/\*\*?([^*]+)\*\*?/g, "$1")
    .replace(/^#+\s*/gm, "")
    .replace(/\r/g, "")
    .trim();
  // drop trailing sign-off paragraphs ("Salam,\nDanu", "— Danu, Bakmi Lontar", "Warm regards")
  const paragraphs = out.split(/\n\s*\n/);
  while (paragraphs.length > 1) {
    const last = paragraphs[paragraphs.length - 1]!.trim();
    const signOff = /^(salam|hormat|warm|kind|best|regards|cheers|sincerely|thanks,?$|terima kasih,?$|[-–—])/i.test(last) || new RegExp(`^${business.owner}\\b|${business.name}$`, "i").test(last);
    if (last.length < 80 && signOff) paragraphs.pop();
    else break;
  }
  out = paragraphs.join("\n\n");
  out = out.replace(/\n+\s*(?:salam hangat|hormat kami|warm regards|kind regards|best regards|salam)[,!]?\s*\n?[^\n]{0,60}$/i, "");
  out = out.replace(/\n+\s*[-–—]\s*\S[^\n]{0,60}$/, "");
  return out.replace(/\n{3,}/g, "\n\n").trim().slice(0, 1100);
}

const BANNED_NO_GESTURE = /\b(gratis|free|diskon|discount|voucher|refund|cashback|potongan|kompensasi|compensat|ganti rugi|uang kembali)/i;

/** Why a model reply cannot be used, or null when it is fine. */
export function rejectReason(reply: string, req: ReplyRequest): string | null {
  if (reply.length < 25) return "short";
  if (/https?:\/\/|www\./i.test(reply)) return "link";
  const phones = reply.match(/\+?\d[\d\s-]{7,}\d/g) || [];
  if (phones.some((phone) => phone.replace(/\D/g, "") !== business.whatsapp.replace(/\D/g, ""))) return "phone";
  if (BANNED_NO_GESTURE.test(reply) && !(req.offerGesture && req.stars <= 3)) return "promise";
  if (/\b(AI|artificial intelligence|kecerdasan buatan|chatbot|language model|as an assistant)\b/i.test(reply)) return "ai";
  return null;
}

export function signReply(reply: string, tone: Tone, lang: Lang, signature: string): string {
  const body = tone === "warm" ? reply : stripEmoji(reply);
  const sign = signature.trim();
  if (!sign) return body;
  return tone === "short" ? `${body.replace(/\n+/g, " ")}\n\n– ${sign}` : `${body}\n\n${SIGN_OFF[tone][lang]}${sign}`;
}

/* ---------- report prompt ---------- */

export function readReportFacts(body: Record<string, unknown>): { facts: ReportFacts; lang: Lang } | null {
  const facts = (body.facts && typeof body.facts === "object" ? body.facts : null) as Record<string, unknown> | null;
  if (!facts) return null;
  const themes = (Array.isArray(facts.themes) ? facts.themes : [])
    .slice(0, 10)
    .map((raw) => raw as Record<string, unknown>)
    .filter((theme) => isTopic(theme.topic))
    .map((theme) => ({ topic: theme.topic as Topic, now: num(theme.now, 0, 999) ?? 0, prev: num(theme.prev, 0, 999) ?? 0, outlet: isOutlet(theme.outlet) ? theme.outlet : undefined, share: num(theme.share, 0, 1) ?? 0 }));
  const quotes = (Array.isArray(facts.quotes) ? facts.quotes : [])
    .slice(0, 8)
    .map((raw) => raw as Record<string, unknown>)
    .filter((quote) => isTopic(quote.topic) && typeof quote.text === "string")
    .map((quote) => ({ topic: quote.topic as Topic, text: str(quote.text, 160) }));
  const risksIn = (facts.risks && typeof facts.risks === "object" ? facts.risks : {}) as Record<string, unknown>;
  const risks: Partial<Record<Risk, number>> = {};
  for (const risk of ["food-safety", "billing", "staff", "threat", "watch"] as Risk[]) {
    const count = num(risksIn[risk], 0, 99);
    if (count) risks[risk] = count;
  }
  const outletsIn = (Array.isArray(facts.outlets) ? facts.outlets : []).slice(0, 2).map((raw) => raw as Record<string, unknown>);
  return {
    lang: body.lang === "en" ? "en" : "id",
    facts: {
      count: num(facts.count, 0, 9999) ?? 0,
      prevCount: num(facts.prevCount, 0, 9999) ?? 0,
      avg: num(facts.avg, 1, 5),
      prevAvg: num(facts.prevAvg, 1, 5),
      replied: num(facts.replied, 0, 9999) ?? 0,
      medianMin: num(facts.medianMin, 0, 100000),
      themes,
      quotes,
      praiseTop: isTopic(facts.praiseTop) ? facts.praiseTop : undefined,
      praiseCount: num(facts.praiseCount, 0, 999) ?? 0,
      dish: typeof facts.dish === "string" && /^[a-z]{3,12}$/.test(facts.dish) ? facts.dish : undefined,
      risks,
      outlets: outletsIn.filter((outlet) => isOutlet(outlet.id)).map((outlet) => ({ id: outlet.id as OutletId, avg: num(outlet.avg, 1, 5), prevAvg: num(outlet.prevAvg, 1, 5), count: num(outlet.count, 0, 9999) ?? 0 })),
    },
  };
}

/** Spells out the direction so the model never calls a small drop a rise. */
export function trendWord(now: number | null, prev: number | null): string {
  if (now === null || prev === null) return "no comparison";
  const diff = now - prev;
  if (Math.abs(diff) < 0.05) return `flat (${diff >= 0 ? "+" : ""}${diff.toFixed(2)}; call it stable, not up or down)`;
  return `${diff > 0 ? "UP" : "DOWN"} ${Math.abs(diff).toFixed(2)}`;
}

export function reportPrompt(facts: ReportFacts, lang: Lang): string {
  const themes = facts.themes.map((theme) => `- ${topicLabel[theme.topic].en}: ${theme.now} this week, ${theme.prev} last week${theme.outlet ? `, mostly at ${outletById(theme.outlet).short}` : ""}`).join("\n") || "- none";
  const quotes = facts.quotes.map((quote) => `- (${topicLabel[quote.topic].en}) "${quote.text}"`).join("\n") || "- none";
  const risks = Object.entries(facts.risks).map(([risk, count]) => `${count} ${risk}`).join(", ") || "none";
  const outletLines = facts.outlets.map((outlet) => `- ${outletById(outlet.id).short}: ${outlet.avg?.toFixed(2) ?? "-"} stars this week (${outlet.count} reviews), ${outlet.prevAvg?.toFixed(2) ?? "-"} last week, trend ${trendWord(outlet.avg, outlet.prevAvg)}`).join("\n");
  return `You are the analyst behind a weekly review report for the owner of ${business.name}, a Javanese noodle restaurant in Yogyakarta with two outlets (fictional, for a demo). Write in ${lang === "id" ? "Indonesian (clear, relaxed, no slang)" : "English"}.

Use ONLY the numbers and facts below. Do not invent numbers, staff names or events. Be concrete and practical: the owner reads this on WhatsApp on Monday morning.

Last 7 days: ${facts.count} reviews (previous week ${facts.prevCount}), average ${facts.avg?.toFixed(2) ?? "-"} stars (previous ${facts.prevAvg?.toFixed(2) ?? "-"}, trend ${trendWord(facts.avg, facts.prevAvg)}), ${facts.replied} answered, median reply time ${facts.medianMin === null ? "-" : Math.round(facts.medianMin) + " minutes"}.
Outlets:
${outletLines}
Complaint themes:
${themes}
Example complaints:
${quotes}
Most praised: ${facts.praiseTop ? `${topicLabel[facts.praiseTop].en} (${facts.praiseCount} reviews)` : "none"}${facts.dish ? `, dish most named in good reviews: ${facts.dish}` : ""}.
Reviews held for the owner because of risk: ${risks}.
Known fixes already in place at Prawirotaman: an extra charcoal stove and queue numbers Friday to Sunday. Parking: only 3 cars in front, official lot 50 m east.

Respond with JSON: {"headline": one sentence, max 90 characters, the single most important thing; "summary": 2 sentences with the key numbers, max 320 characters; "actions": exactly 3 items {"title": max 60 characters, starts with a verb; "detail": max 220 characters, what to do and why, citing a number}; risky reviews first if any; "praise": one sentence on what guests love, max 160 characters}.`;
}

export const reportSchema = {
  type: "object",
  additionalProperties: false,
  required: ["headline", "summary", "actions", "praise"],
  properties: {
    headline: { type: "string" },
    summary: { type: "string" },
    actions: {
      type: "array",
      items: { type: "object", additionalProperties: false, required: ["title", "detail"], properties: { title: { type: "string" }, detail: { type: "string" } } },
    },
    praise: { type: "string" },
  },
} as const;

const plain = (value: unknown, max: number) => cleanReply(value).replace(/\n+/g, " ").slice(0, max);

export function toReport(raw: unknown, lang: Lang, model: string): Report | null {
  if (!raw || typeof raw !== "object") return null;
  const data = raw as Record<string, unknown>;
  const headline = plain(data.headline, 140);
  const summary = plain(data.summary, 420);
  const actions = (Array.isArray(data.actions) ? data.actions : [])
    .slice(0, 3)
    .map((action) => action as Record<string, unknown>)
    .map((action) => ({ title: plain(action?.title, 80), detail: plain(action?.detail, 280) }))
    .filter((action) => action.title && action.detail);
  if (!headline || !summary || actions.length < 2) return null;
  if (/https?:\/\//.test(headline + summary)) return null;
  return { lang, headline, summary, actions, praise: plain(data.praise, 200), mode: "ai", model };
}

/* ---------- calling the model ---------- */

const API_URL = process.env.AI_API_URL || "https://api.groq.com/openai/v1/chat/completions";

type ModelChoice = { id: string; extra?: Record<string, unknown> };

/** Tried in order. Free-tier limits are counted per model, so each one adds capacity. */
export const MODELS: ModelChoice[] = [
  { id: "openai/gpt-oss-120b", extra: { reasoning_effort: "low" } },
  { id: "openai/gpt-oss-20b", extra: { reasoning_effort: "low" } },
  { id: "qwen/qwen3.8-27b", extra: { reasoning_effort: "none" } },
];

const DEADLINE_MS = 20_000;
const PER_CALL_MS = 11_000;

/** A model that answered "rate limited" rests until its limit resets. */
const restingUntil = new Map<string, number>();

export type Attempt = { model: string; result: string };

export async function callModel<T>(
  key: string,
  system: string,
  user: string,
  schema: { name: string; schema: unknown },
  accept: (parsed: unknown, model: string) => T | null,
  maxTokens = 700,
): Promise<{ value?: T; model?: string; attempts: Attempt[] }> {
  const deadline = Date.now() + DEADLINE_MS;
  const attempts: Attempt[] = [];
  const preferred = (process.env.AI_MODEL || "").trim();
  const models = preferred ? [MODELS.find((m) => m.id === preferred) || { id: preferred }, ...MODELS.filter((m) => m.id !== preferred)] : MODELS;

  for (const model of models) {
    const remaining = deadline - Date.now();
    if (remaining < 1500) break;
    if ((restingUntil.get(model.id) ?? 0) > Date.now()) {
      attempts.push({ model: model.id, result: "resting" });
      continue;
    }
    try {
      const response = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model: model.id,
          temperature: 0.5,
          max_completion_tokens: maxTokens,
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
          response_format: { type: "json_schema", json_schema: { name: schema.name, strict: true, schema: schema.schema } },
          ...(model.extra || {}),
        }),
        signal: AbortSignal.timeout(Math.max(1000, Math.min(PER_CALL_MS, remaining))),
      });
      if (!response.ok) {
        const problem = (await response.json().catch(() => null)) as { error?: { code?: unknown; type?: unknown } } | null;
        const code = String(problem?.error?.code || problem?.error?.type || "").replace(/[^a-z0-9_]/gi, "").slice(0, 40);
        attempts.push({ model: model.id, result: `${response.status}${code ? ` ${code}` : ""}` });
        if (response.status === 429) {
          const wait = Number(response.headers.get("retry-after")) || 20;
          restingUntil.set(model.id, Date.now() + Math.min(60, Math.max(5, wait)) * 1000);
        }
        if (response.status === 401 || response.status === 403) break;
        continue;
      }
      const data = (await response.json()) as { choices?: { message?: { content?: string } }[] };
      const parsed = JSON.parse(data.choices?.[0]?.message?.content || "null") as unknown;
      const value = accept(parsed, model.id);
      if (value === null) {
        attempts.push({ model: model.id, result: "rejected" });
        continue;
      }
      attempts.push({ model: model.id, result: "ok" });
      return { value, model: model.id, attempts };
    } catch (error) {
      attempts.push({ model: model.id, result: (error as Error).name || "error" });
    }
  }
  return { attempts };
}

export async function aiReply(key: string, req: ReplyRequest) {
  const analysis = analyze(req.text, req.stars, req.watchWords);
  const review = `Review (${req.stars} of 5 stars) by ${req.author}:\n"""${req.text}"""`;
  const result = await callModel(
    key,
    replyPrompt(req, analysis),
    review,
    { name: "owner_reply", schema: replySchema },
    (parsed) => {
      const reply = cleanReply((parsed as { reply?: unknown } | null)?.reply);
      return rejectReason(reply, req) ? null : reply;
    },
  );
  return { ...result, reply: result.value ? signReply(result.value, req.tone, analysis.lang, req.signature) : undefined, analysis };
}

export async function aiReport(key: string, facts: ReportFacts, lang: Lang) {
  return callModel(key, reportPrompt(facts, lang), lang === "id" ? "Tulis laporannya." : "Write the report.", { name: "weekly_report", schema: reportSchema }, (parsed, model) => toReport(parsed, lang, model), 1200);
}
