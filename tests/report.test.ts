import assert from "node:assert/strict";
import { test } from "node:test";
import { outlets } from "../src/data/business.ts";
import { quickReport, reportMessage } from "../src/lib/report.ts";
import type { ReportFacts } from "../src/lib/report.ts";
import { seedState, WEEK } from "../src/lib/seed.ts";
import { eras, listing, quotes, riskCounts, themes, weekly } from "../src/lib/stats.ts";
import { NOW, settings } from "./helpers.ts";

const reviews = seedState(NOW);
const s = settings();
const weeks = weekly(reviews, NOW, s);

function facts(): ReportFacts {
  const [w0, w1] = weeks;
  return {
    count: w0!.count, prevCount: w1!.count, avg: w0!.avg, prevAvg: w1!.avg, replied: w0!.replied, medianMin: w0!.medianReplyMin,
    themes: themes(weeks), quotes: [], praiseTop: "rasa", praiseCount: 9, dish: "nyemek", risks: riskCounts(reviews, s, NOW - WEEK),
    outlets: outlets.map((o) => ({ id: o.id, avg: w0!.byOutlet[o.id].avg, prevAvg: w1!.byOutlet[o.id].avg, count: w0!.byOutlet[o.id].count })),
  };
}

test("waiting time at Prawirotaman is this week's top complaint and it is rising", () => {
  const top = themes(weeks)[0]!;
  assert.equal(top.topic, "tunggu");
  assert.equal(top.outlet, "prawirotaman");
  assert.ok(top.now > top.prev);
});

test("Prawirotaman rates lower than Kaliurang this week", () => {
  assert.ok(weeks[0]!.byOutlet.prawirotaman.avg! < weeks[0]!.byOutlet.kaliurang.avg!);
});

test("since Sahut, replies come in minutes instead of days", () => {
  const era = eras(reviews, NOW);
  assert.ok(era.before.medianMin! > 24 * 60);
  assert.ok(era.after.medianMin! < 30);
});

test("quick report: headline, risky reviews first, three actions, both languages", () => {
  const id = quickReport(facts(), "id");
  assert.match(id.headline, /Waktu tunggu di Prawirotaman/);
  assert.equal(id.actions.length, 3);
  assert.match(id.actions[0]!.title, /berisiko/);
  const en = quickReport(facts(), "en");
  assert.match(en.headline, /Waiting time at Prawirotaman/);
  assert.match(en.praise, /Bakmi Nyemek/);
});

test("the WhatsApp message carries the headline and every action", () => {
  const report = quickReport(facts(), "id");
  const message = reportMessage(report, facts(), "14–20 Des", "https://example.test");
  assert.ok(message.includes(`*${report.headline}*`));
  for (const action of report.actions) assert.ok(message.includes(action.title));
});

test("quotes pick the sentence with the complaint", () => {
  const q = quotes(reviews, "tunggu", s, NOW, 3);
  assert.ok(q.length >= 2);
  assert.ok(q.every((item) => item.snippet.length <= 140));
});

test("listing average matches the stars", () => {
  const l = listing(reviews);
  assert.equal(l.count, reviews.length);
  assert.ok(l.avg > 3.5 && l.avg < 4.6);
});
