import assert from "node:assert/strict";
import test from "node:test";
import { scenarioReviews, seedReviews } from "../src/data/reviews.ts";
import { analyze, clauses, marks, normalize, segmentsOf } from "../src/lib/analyze.ts";
import { dict } from "../src/lib/i18n.ts";
import { byAuthor } from "./helpers.ts";

/** The clause splitter as it was before clauses carried their position in the text. */
function clausesBefore(text: string): string[] {
  return normalize(text.replace(/[.!?;,()\n]+/g, " | "))
    .split(/\||\s(?:tapi|tetapi|namun|sayangnya|but|however|although|though)\s/)
    .map((part) => ` ${part.trim()} `)
    .filter((part) => part.trim().length > 0);
}

const samples = [...dict.id.samples, ...dict.en.samples].map((sample) => sample.text);
const everyText = [...seedReviews.map((review) => review.text), ...scenarioReviews.map((review) => review.text), ...samples];

test("clauses with positions read every demo review the same as before", () => {
  for (const text of everyText) assert.deepEqual(clauses(text), clausesBefore(text), text);
  const tricky = [
    "Enak-tapi lama. Parkir 'susah', \"ramai\" (banget)!",
    "Tapi enak sih\nporsi besar; harga oke",
    "  ",
    "Good food but slow service, although the staff was friendly though",
    "Harga 25.000/porsi – mahal? Nggak juga...",
  ];
  for (const text of tricky) assert.deepEqual(clauses(text), clausesBefore(text), text);
});

test("each clause points back at its own words in the original text", () => {
  for (const text of everyText) {
    for (const segment of segmentsOf(text)) {
      const original = text.slice(segment.start, segment.end);
      assert.equal(normalize(original), segment.clause, `${text} → ${original}`);
      assert.ok(!/^\s|\s$/.test(original), "no stray spaces at the edges");
    }
  }
});

test("marks split a mixed review into praise and complaint stretches", () => {
  const rizky = byAuthor("Rizky Aditya");
  const found = marks(rizky.text, rizky.stars);
  const say = (kind: string) => found.filter((mark) => mark.kind === kind).map((mark) => rizky.text.slice(mark.start, mark.end));
  assert.deepEqual(say("praise"), ["Rasanya enak"]);
  assert.deepEqual(say("complaint"), ["nunggunya hampir 50 menit", "Pelayan juga nggak ngabarin kalau bakal lama"]);
  assert.deepEqual(found[1]!.topics, ["tunggu"]);
});

test("marks never overlap, stay in order and only use topics from the analysis", () => {
  for (const review of [...seedReviews, ...scenarioReviews]) {
    const analysis = analyze(review.text, review.stars, ["viral"]);
    const found = marks(review.text, review.stars, ["viral"]);
    let cursor = 0;
    for (const mark of found) {
      assert.ok(mark.start >= cursor && mark.end > mark.start && mark.end <= review.text.length, review.text);
      cursor = mark.end;
      const allowed = mark.kind === "praise" ? analysis.praise : analysis.complaints;
      for (const topic of mark.topics) assert.ok(allowed.includes(topic), `${topic} in ${review.text}`);
      for (const risk of mark.risks) assert.ok(risk.start >= mark.start && risk.end <= mark.end && analysis.risks.includes(risk.risk));
    }
    // every tag that came from the words has at least one highlighted stretch
    const marked = new Set(found.flatMap((mark) => mark.topics));
    for (const topic of analysis.complaints) if (topic !== "kebersihan" || !analysis.risks.includes("food-safety")) assert.ok(marked.has(topic), `${topic} unmarked in ${review.text}`);
  }
});

test("risk words are underlined inside the stretch that holds them", () => {
  const hendra = byAuthor("Hendra Wijaya");
  const found = marks(hendra.text, hendra.stars);
  const risky = found.flatMap((mark) => mark.risks.map((risk) => hendra.text.slice(risk.start, risk.end)));
  assert.deepEqual(risky, ["rambut"]);
  const kevin = byAuthor("Kevin Pratama");
  assert.deepEqual(marks(kevin.text, kevin.stars).flatMap((mark) => mark.risks.map((risk) => kevin.text.slice(risk.start, risk.end))), ["dihitung lebih"]);
});

test("watch words and risk words outside any clause still get a mark", () => {
  const text = "Makanan oke. Kalau begini terus saya viralkan saja.";
  const found = marks(text, 2, ["viral"]);
  const words = found.flatMap((mark) => mark.risks.map((risk) => text.slice(risk.start, risk.end)));
  assert.deepEqual(words, ["viralkan"]);
  assert.deepEqual(marks("", 5), []);
  assert.deepEqual(marks("   ", 1), []);
});
