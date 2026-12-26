import assert from "node:assert/strict";
import { test } from "node:test";
import { business } from "../src/data/business.ts";
import { scenarioReviews, seedReviews } from "../src/data/reviews.ts";
import { analyze } from "../src/lib/analyze.ts";
import { composeReply, firstName } from "../src/lib/compose.ts";
import { rejectReason } from "../src/lib/ai.ts";
import type { Tone } from "../src/lib/types.ts";

const all = [...seedReviews, ...scenarioReviews].map((seed, index) => ({ ...seed, id: `c${index}` }));
const tones: Tone[] = ["warm", "pro", "short"];

test("every reply greets by first name, signs off, and passes the same checks as AI replies", () => {
  for (const item of all) {
    const analysis = analyze(item.text, item.stars);
    for (const tone of tones) {
      const reply = composeReply(item, analysis, { signature: "Danu, Bakmi Lontar", offerGesture: false }, tone);
      assert.ok(reply.includes(firstName(item.author)), `${item.author} ${tone}`);
      assert.ok(reply.trim().endsWith("Danu, Bakmi Lontar"));
      assert.equal(rejectReason(reply, { author: item.author, stars: item.stars, text: item.text, outlet: item.outlet, tone, signature: "", offerGesture: false, watchWords: [] }), null, reply);
      assert.ok(reply.length < (tone === "short" ? 420 : 900), `${tone} too long: ${reply.length}`);
      if (tone !== "warm") assert.ok(!/\p{Extended_Pictographic}/u.test(reply), "no emoji outside the warm tone");
    }
  }
});

test("English reviews get English replies", () => {
  for (const item of all.filter((r) => analyze(r.text, r.stars).lang === "en")) {
    const reply = composeReply(item, analyze(item.text, item.stars), { signature: "Danu", offerGesture: false }, "warm");
    assert.match(reply, /^(Hi|Hello|Dear) /);
    assert.ok(!/ Kak /.test(reply));
  }
});

test("food-safety replies apologise and move the talk to WhatsApp, with no gesture", () => {
  const hendra = all.find((r) => r.author === "Hendra Wijaya")!;
  const reply = composeReply(hendra, analyze(hendra.text, hendra.stars), { signature: "Danu", offerGesture: true }, "warm");
  assert.ok(reply.includes(business.whatsapp));
  assert.ok(!/wedang jahe dari kami/.test(reply));
});

test("outlet facts answer the matching complaint", () => {
  const ayu = all.find((r) => r.author === "Ayu Lestari")!;
  assert.match(composeReply(ayu, analyze(ayu.text, ayu.stars), { signature: "", offerGesture: false }, "warm"), /kantong parkir resmi/);
  const lukas = all.find((r) => r.author === "Lukas Becker")!;
  assert.match(composeReply(lukas, analyze(lukas.text, lukas.stars), { signature: "", offerGesture: false }, "warm"), /lit sign/);
});

test("the gesture appears only when allowed", () => {
  const ayu = all.find((r) => r.author === "Ayu Lestari")!;
  const a = analyze(ayu.text, ayu.stars);
  assert.ok(!composeReply(ayu, a, { signature: "", offerGesture: false }, "warm").includes("wedang jahe"));
  assert.ok(composeReply(ayu, a, { signature: "", offerGesture: true }, "warm").includes("wedang jahe"));
});

test("rewrite gives another version for most reviews", () => {
  let changed = 0;
  for (const item of all) {
    const a = analyze(item.text, item.stars);
    if (composeReply(item, a, { signature: "", offerGesture: false }, "warm", 0) !== composeReply(item, a, { signature: "", offerGesture: false }, "warm", 1)) changed++;
  }
  assert.ok(changed / all.length > 0.8, `${changed}/${all.length}`);
});

test("rating-only reviews get a short thank-you", () => {
  const reply = composeReply({ id: "s1", author: "Ardi", stars: 5, text: "", outlet: "kaliurang" }, analyze("", 5), { signature: "Danu", offerGesture: false }, "warm");
  assert.match(reply, /bintang 5/);
});

test("a reviewer without a name is not greeted by a placeholder", () => {
  assert.equal(firstName("Tamu"), "");
  assert.equal(firstName("Guest"), "");
  assert.equal(firstName("Rizky Aditya"), "Rizky");
  const settings = { signature: "Danu, Bakmi Lontar", offerGesture: false };
  const base = { id: "t-1", outlet: "kaliurang" as const, stars: 5 as const, photos: 0, authorReviews: 1 };
  const idReview = { ...base, author: "Tamu", text: "Bakminya enak banget, kuahnya gurih." };
  const enReview = { ...base, author: "Guest", text: "Great noodles and friendly staff, will come back." };
  for (const tone of ["warm", "pro", "short"] as const) {
    const idReply = composeReply(idReview, analyze(idReview.text, idReview.stars), settings, tone);
    assert.ok(!/Tamu/.test(idReply) && !/Kak\s+[!,]/.test(idReply), idReply);
    const enReply = composeReply(enReview, analyze(enReview.text, enReview.stars), settings, tone);
    assert.ok(!/Guest/.test(enReply) && /there/.test(enReply), enReply);
  }
});
