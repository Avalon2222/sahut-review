import assert from "node:assert/strict";
import { test } from "node:test";
import { analyze, clauses, detectLang, waitMinutes } from "../src/lib/analyze.ts";
import { byAuthor } from "./helpers.ts";

const of = (name: string) => {
  const seed = byAuthor(name);
  return analyze(seed.text, seed.stars, ["keracunan", "sakit perut", "basi", "kecoa", "viral"]);
};

test("long waits and missing updates are complaints, the taste is still praised", () => {
  const a = of("Rizky Aditya");
  assert.deepEqual(a.complaints, ["tunggu", "pelayanan"]);
  assert.deepEqual(a.praise, ["rasa"]);
  assert.equal(a.waitMinutes, 50);
  assert.equal(a.sentiment, "negative");
  assert.deepEqual(a.dishes, ["godhog"]);
});

test("hair in food is a food-safety risk and a cleanliness complaint", () => {
  const a = of("Hendra Wijaya");
  assert.deepEqual(a.risks, ["food-safety"]);
  assert.ok(a.complaints.includes("kebersihan"));
  assert.ok(a.complaints.includes("pelayanan"));
});

test("a wrong bill is a billing risk", () => {
  assert.deepEqual(of("Kevin Pratama").risks, ["billing"]);
});

test("pure praise stays positive, with dishes found", () => {
  const a = of("Nadia Putri");
  assert.equal(a.sentiment, "positive");
  assert.deepEqual(a.complaints, []);
  assert.deepEqual(a.dishes, ["nyemek", "jahe"]);
});

test("phrases that look negative but are praise", () => {
  assert.deepEqual(of("Melati Sari").complaints, []);
  assert.deepEqual(of("Teguh Prasetyo").complaints, []);
  assert.deepEqual(of("Galih Saputra").complaints, [], "hot food is good");
  assert.deepEqual(of("Fajar Kurniawan").complaints, [], "a 20-minute wait is fine");
  assert.deepEqual(of("Sarah Mitchell").complaints, [], "worth the wait");
});

test("'jam 9 kurang' is a time, not a taste complaint", () => {
  assert.deepEqual(of("Andre Wijaya").complaints, ["tunggu"]);
});

test("English reviews are detected and read", () => {
  const a = of("Lukas Becker");
  assert.equal(a.lang, "en");
  assert.deepEqual(a.complaints, ["lokasi"]);
  assert.deepEqual(a.praise, ["rasa", "pelayanan"]);
  assert.equal(detectLang("Rasanya enak banget, pelayannya ramah"), "id");
});

test("parking and seats are their own themes", () => {
  assert.deepEqual(of("Ayu Lestari").complaints, ["parkir"]);
  assert.deepEqual(of("Desi Anggraini").complaints, ["tunggu", "suasana"]);
});

test("wait minutes from minutes and hours", () => {
  assert.equal(waitMinutes("nunggu 45 menit"), 45);
  assert.equal(waitMinutes("Nunggu hampir 1 jam"), 60);
  assert.equal(waitMinutes("We waited about 30 minutes"), 30);
  assert.equal(waitMinutes("pesan jam 8 malam"), undefined);
});

test("watch words hold a review even without other risks", () => {
  assert.deepEqual(analyze("Enak, tapi saya mau viralkan antreannya", 3, []).risks, ["threat"]);
  assert.deepEqual(analyze("Bakminya enak, sambal agak pedas", 4, ["sambal"]).risks, ["watch"]);
});

test("clauses split on punctuation and contrast words", () => {
  assert.deepEqual(clauses("Enak tapi lama. Parkir susah").map((c) => c.trim()), ["enak", "lama", "parkir susah"]);
});

test("rating-only reviews follow the stars", () => {
  assert.equal(analyze("", 5).sentiment, "positive");
  assert.equal(analyze("", 2).sentiment, "negative");
  assert.deepEqual(analyze("", 5).praise, []);
});
