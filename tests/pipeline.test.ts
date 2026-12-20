import assert from "node:assert/strict";
import { test } from "node:test";
import { SAHUT_DAYS_AGO } from "../src/data/business.ts";
import { placeDraft, publish, quickDraft, route, tick } from "../src/lib/pipeline.ts";
import { DAY, seedState } from "../src/lib/seed.ts";
import { NOW, review, settings } from "./helpers.ts";

test("routing: risk holds, clean praise publishes itself, the rest waits", () => {
  const s = settings();
  assert.equal(route(review({ stars: 5, text: "Enak banget, stafnya ramah" }), s), "scheduled");
  assert.equal(route(review({ stars: 5, text: "Enak, tapi parkir susah" }), s), "approval");
  assert.equal(route(review({ stars: 3, text: "Enak" }), s), "approval");
  assert.equal(route(review({ stars: 5, text: "Ada kecoa di meja" }), s), "escalated");
  assert.equal(route(review({ stars: 5, text: "Enak" }), settings({ autopilot: false })), "approval");
  assert.equal(route(review({ stars: 4, text: "Enak" }), settings({ autoMinStars: 5 })), "approval");
});

test("scheduled drafts publish when the countdown ends", () => {
  const s = settings({ delaySeconds: 30 });
  const r = review({ stars: 5, text: "Mantap!" });
  const placed = placeDraft(r, quickDraft(r, s), s, NOW);
  assert.equal(placed.status, "scheduled");
  assert.equal(tick([placed], NOW + 10_000).published.length, 0);
  const done = tick([placed], NOW + 30_000);
  assert.equal(done.published.length, 1);
  assert.equal(done.reviews[0]!.status, "published");
  assert.equal(done.reviews[0]!.reply!.by, "auto");
});

test("publish copies the draft into the reply", () => {
  const s = settings();
  const r = review({ stars: 2, text: "Lama banget" });
  const placed = placeDraft(r, quickDraft(r, s), s, NOW);
  const out = publish(placed, NOW + 5, "owner");
  assert.equal(out.reply!.text, placed.draft!.text);
  assert.equal(out.reply!.by, "owner");
});

test("seed is deterministic and tells the before/after story", () => {
  const a = seedState(NOW);
  const b = seedState(NOW);
  assert.deepEqual(a, b);
  assert.ok(a.length > 120);
  const start = NOW - SAHUT_DAYS_AGO * DAY;
  const before = a.filter((r) => r.at < start);
  const settled = a.filter((r) => r.at >= start && r.at < NOW - 2 * DAY);
  assert.ok(before.filter((r) => r.reply).length / before.length < 0.5);
  assert.ok(settled.every((r) => r.status === "published"));
  const open = a.filter((r) => r.status === "approval" || r.status === "escalated");
  assert.ok(open.length >= 4);
  assert.ok(open.some((r) => r.status === "escalated"));
  assert.ok(a.some((r) => r.status === "unanswered"));
});
