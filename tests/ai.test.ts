import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { business } from "../src/data/business.ts";
import { aiReply, callModel, cleanReply, readReplyRequest, readReportFacts, rejectReason, replyPrompt, signReply, toReport, trendWord } from "../src/lib/ai.ts";
import { analyze } from "../src/lib/analyze.ts";
import { originAllowed } from "../src/lib/guard.ts";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const req = readReplyRequest({ author: "Rizky Aditya", stars: 2, text: "Nunggu 50 menit, pelayan nggak ngabarin.", outlet: "prawirotaman", tone: "warm", signature: "Danu, Bakmi Lontar", offerGesture: false })!;

test("reply requests are validated", () => {
  assert.equal(readReplyRequest({ stars: 9, text: "x", outlet: "prawirotaman" }), null);
  assert.equal(readReplyRequest({ stars: 4, text: "ok", outlet: "mars" }), null);
  assert.equal(readReplyRequest({ stars: 4, text: "", outlet: "kaliurang" }), null);
  const r = readReplyRequest({ stars: 4, text: "Enak", outlet: "kaliurang", tone: "loud", author: "A".repeat(80) })!;
  assert.equal(r.tone, "warm");
  assert.equal(r.author.length, 40);
});

test("the prompt carries the outlet facts and the rule-based reading", () => {
  const prompt = replyPrompt(req, analyze(req.text, req.stars));
  assert.match(prompt, /tungku arang tambahan|extra charcoal stove/i);
  assert.match(prompt, /complaints: Waiting time, Service/);
  assert.match(prompt, /Kak Rizky/);
});

test("model replies are cleaned and their own sign-off removed", () => {
  assert.equal(cleanReply("<think>hmm</think>Halo Kak Rizky,\nMaaf ya.\n\nSalam hangat,\nDanu"), "Halo Kak Rizky,\nMaaf ya.");
  assert.equal(cleanReply("Hi Sarah!\nThanks.\n\n— Danu, Bakmi Lontar"), "Hi Sarah!\nThanks.");
  assert.equal(cleanReply("**Halo** Kak"), "Halo Kak");
  assert.equal(cleanReply("Halo Kak Rizky,\nMaaf ya 🙏\n\nSalam,\nDanu"), "Halo Kak Rizky,\nMaaf ya 🙏");
  assert.equal(cleanReply("Hi Emma,\nThank you!\n\nDanu, Bakmi Lontar"), "Hi Emma,\nThank you!");
  assert.equal(cleanReply("Halo Kak,\nParagraf satu.\n\nParagraf dua yang panjang dan bukan salam penutup sama sekali."), "Halo Kak,\nParagraf satu.\n\nParagraf dua yang panjang dan bukan salam penutup sama sekali.");
});

test("replies with links, other numbers, promises or AI talk are rejected", () => {
  assert.equal(rejectReason("Halo Kak Rizky, mohon maaf atas waktu tunggunya ya.", req), null);
  assert.equal(rejectReason(`Halo Kak, hubungi ${business.whatsapp} ya kak terima kasih.`, req), null);
  assert.equal(rejectReason("Halo Kak, hubungi 0811-2222-3333 ya kak terima kasih.", req), "phone");
  assert.equal(rejectReason("Halo Kak, cek https://contoh.id ya kak terima kasih.", req), "link");
  assert.equal(rejectReason("Halo Kak, kunjungan berikutnya diskon 20% ya kak.", req), "promise");
  assert.equal(rejectReason("Halo Kak, sebagai AI saya mohon maaf atas pengalaman ini.", req), "ai");
  assert.equal(rejectReason("Halo Kak, wedang jahe gratis di kunjungan berikutnya ya.", { ...req, offerGesture: true }), null);
});

test("sign-off is added by the system, per tone", () => {
  assert.match(signReply("Halo Kak Rizky,\nMaaf ya 🙏", "warm", "id", "Danu"), /🙏\n\nSalam hangat,\nDanu$/);
  assert.equal(signReply("Hi Sarah! Thanks 🙏", "pro", "en", "Danu"), "Hi Sarah! Thanks\n\nKind regards,\nDanu");
  assert.equal(signReply("Makasih Kak!\nDitunggu lagi.", "short", "id", "Danu"), "Makasih Kak! Ditunggu lagi.\n\n– Danu");
});

function mockFetch(responses: { status: number; body: unknown }[]) {
  const calls: string[] = [];
  globalThis.fetch = (async (_url: string, init: { body: string }) => {
    calls.push(JSON.parse(init.body).model);
    const next = responses.shift()!;
    return new Response(JSON.stringify(next.body), { status: next.status, headers: { "retry-after": "5" } });
  }) as unknown as typeof fetch;
  return calls;
}

const ok = (content: unknown) => ({ status: 200, body: { choices: [{ message: { content: JSON.stringify(content) } }] } });

test("a rate-limited model hands over to the next one", async () => {
  const calls = mockFetch([{ status: 429, body: { error: { code: "rate_limit_exceeded" } } }, ok({ reply: "Halo Kak Rizky,\nMohon maaf soal waktu tunggunya, 50 menit memang terlalu lama." })]);
  const result = await aiReply("key", req);
  assert.deepEqual(calls, ["openai/gpt-oss-120b", "openai/gpt-oss-20b"]);
  assert.equal(result.model, "openai/gpt-oss-20b");
  assert.match(result.reply!, /Salam hangat,\nDanu, Bakmi Lontar$/);
});

test("a reply that fails the checks falls through to the next model, then to nothing", async () => {
  mockFetch([ok({ reply: "Halo Kak, hubungi 0811-2222-3333 ya, terima kasih banyak." }), ok({ reply: "Halo Kak, ada diskon 50% buat Kakak minggu depan ya." }), ok({ reply: "" })]);
  const result = await callModel("k", "s", "u", { name: "x", schema: {} }, (parsed) => {
    const reply = cleanReply((parsed as { reply?: string }).reply);
    return rejectReason(reply, req) ? null : reply;
  });
  assert.equal(result.value, undefined);
  // the model rate-limited in the previous test may still be resting
  assert.ok(result.attempts.every((a) => a.result === "rejected" || a.result === "resting"));
  assert.ok(result.attempts.filter((a) => a.result === "rejected").length >= 2);
});

test("an invalid key stops at once", async () => {
  const calls = mockFetch([{ status: 401, body: { error: { code: "invalid_api_key" } } }]);
  const result = await callModel("bad", "s", "u", { name: "x", schema: {} }, () => "x");
  assert.equal(calls.length, 1);
  assert.equal(result.value, undefined);
});

test("report facts from the browser are re-checked", () => {
  const input = readReportFacts({ lang: "en", facts: { count: 27, avg: 9, themes: [{ topic: "tunggu", now: 5, prev: 3, outlet: "prawirotaman" }, { topic: "hack", now: 1 }], quotes: [{ topic: "tunggu", text: "x".repeat(400) }], risks: { "food-safety": 1, bogus: 4 }, dish: "<script>" } })!;
  assert.equal(input.lang, "en");
  assert.equal(input.facts.avg, 5);
  assert.equal(input.facts.themes.length, 1);
  assert.equal(input.facts.quotes[0]!.text.length, 160);
  assert.deepEqual(input.facts.risks, { "food-safety": 1 });
  assert.equal(input.facts.dish, undefined);
});

test("AI reports need a headline, a summary and at least two actions", () => {
  assert.equal(toReport({ headline: "x", summary: "", actions: [] }, "id", "m"), null);
  const report = toReport({ headline: "Waktu tunggu naik", summary: "5 keluhan.", actions: [{ title: "Tambah tungku", detail: "5 keluhan" }, { title: "Briefing", detail: "4 ulasan" }], praise: "Rasa" }, "id", "m")!;
  assert.equal(report.mode, "ai");
  assert.equal(report.actions.length, 2);
});

test("only the site itself may call the AI endpoints", () => {
  const h = (origin: string | null, host: string) => new Headers({ ...(origin ? { origin } : {}), host });
  assert.equal(originAllowed(h("https://sahut-review.vercel.app", "sahut-review.vercel.app")), true);
  assert.equal(originAllowed(h("https://evil.example", "sahut-review.vercel.app")), false);
  assert.equal(originAllowed(h(null, "sahut-review.vercel.app")), false);
});

test("report prompt spells out the rating trend", () => {
  assert.match(trendWord(3.93, 3.95), /^flat/);
  assert.equal(trendWord(4.2, 3.9), "UP 0.30");
  assert.equal(trendWord(3.5, 3.9), "DOWN 0.40");
  assert.equal(trendWord(null, 3.9), "no comparison");
});
