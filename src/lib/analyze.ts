import { dishes } from "../data/business.ts";
import type { Analysis, Lang, Risk, Sentiment, Topic } from "./types.ts";

/**
 * Reads a review the way a careful owner would: which topics are praised, which are
 * complaints, which risks need a human, which dishes are named. Rule-based, so it runs
 * in the browser instantly, gives the same answer every time, and powers the weekly
 * report even when the AI is off.
 */

/** Lowercase, hyphens and quotes to spaces, single spaces. */
export function normalize(text: string): string {
  return ` ${text
    .toLowerCase()
    .replace(/[’'`"“”]/g, " ")
    .replace(/[-–—/]/g, " ")
    .replace(/\s+/g, " ")
    .trim()} `;
}

/** Punctuation that ends a clause. */
const BREAKS = String.raw`.!?;,()\n|`;
/** Characters normalize() turns into spaces, so they also end a word. */
const SOFT = String.raw`’'` + "`" + String.raw`"“”\-–—/`;
const TOKEN = new RegExp(`[${BREAKS}]+|[^\\s${BREAKS}${SOFT}]+`, "g");
const IS_BREAK = new RegExp(`^[${BREAKS}]`);
const CONTRAST = new Set(["tapi", "tetapi", "namun", "sayangnya", "but", "however", "although", "though"]);

/** One clause of a review with its place in the original text. */
export type Segment = { start: number; end: number; clause: string };

/**
 * Splits a review into clauses at punctuation and contrast words ("tapi", "but"),
 * and remembers where each clause sits in the original text so it can be highlighted.
 */
export function segmentsOf(text: string): Segment[] {
  const out: Segment[] = [];
  let words: string[] = [];
  let start = -1;
  let end = -1;
  const close = () => {
    if (words.length) out.push({ start, end, clause: ` ${words.join(" ")} ` });
    words = [];
    start = -1;
  };
  for (const match of text.matchAll(TOKEN)) {
    const token = match[0];
    const word = token.toLowerCase();
    if (IS_BREAK.test(token) || CONTRAST.has(word)) {
      close();
      continue;
    }
    if (start < 0) start = match.index;
    end = match.index + token.length;
    words.push(word);
  }
  close();
  return out;
}

/** Splits a review into clauses: punctuation and contrast words ("tapi", "but"). */
export function clauses(text: string): string[] {
  return segmentsOf(text).map((segment) => segment.clause);
}

/** Matches a term at the start of a word, so "nunggu" also finds "nunggunya". */
const has = (clause: string, term: string) => clause.includes(` ${term}`);
const any = (clause: string, terms: string[]) => terms.some((term) => has(clause, term));

type TopicTerms = { strong: string[]; weak?: string[] };

/** Strong terms can carry a complaint. Weak terms (generic food words) only carry praise. */
const TOPICS: Record<Topic, TopicTerms> = {
  rasa: {
    strong: ["enak", "rasa", "gurih", "lezat", "bumbu", "asin", "keasinan", "hambar", "pedas", "kenyal", "autentik", "terenak", "terbaik", "favorit", "kangen", "kualitas", "taste", "tasty", "flavour", "flavor", "delicious", "authentic", "favourite", "favorite", "best"],
    weak: ["bakmi", "mie", "makanan", "kuah", "sambal", "food", "noodle", "cooking", "charcoal", ...dishes.flatMap((dish) => dish.words)],
  },
  porsi: { strong: ["porsi", "portion", "kenyang"] },
  pelayanan: {
    strong: ["pelayan", "staf", "staff", "mas mas", "mas kasir", "kasir", "ramah", "judes", "ketus", "sopan", "kasar", "dilayani", "ngabarin", "dijawab", "keselip", "pesanan salah", "salah dua", "lupa", "tanpa minta maaf", "inget", "service", "friendly", "rude", "owner", "explained", "kept us updated", "english menu", "menu in english"],
  },
  tunggu: {
    strong: ["nunggu", "menunggu", "tunggu", "lama", "kelamaan", "antre", "antri", "antrean", "antrian", "cepat", "lambat", "belum datang", "datang duluan", "wait", "waited", "waiting", "slow", "quick", "fast"],
  },
  kebersihan: { strong: ["bersih", "kebersihan", "kotor", "lengket", "noda", "dilap", "rambut", "kecoa", "lalat", "clean", "dirty", "hygien"] },
  harga: { strong: ["harga", "murah", "mahal", "terjangkau", "mahasiswa", "masuk akal", "price", "value", "cheap", "expensive", "dihitung"] },
  suasana: {
    strong: ["suasana", "panas", "kipas", "kursi", "lampu", "colokan", "atmosphere", "place", "spot", "charming", "cozy", "cosy", "nyaman"],
    weak: ["tempat"],
  },
  parkir: { strong: ["parkir", "parking"] },
  kemasan: { strong: ["bungkus", "dibungkus", "kemasan", "take away", "takeaway", "tumpah"] },
  lokasi: { strong: ["hard to find", "susah dicari", "susah dicarinya", "sign", "papan nama", "nyasar"] },
};

/** Phrases that look negative but are praise. Removed before looking for negative cues. */
const POSITIVE_PHRASES = ["nggak pernah berubah", "tidak pernah berubah", "nggak tumpah", "tidak tumpah", "masih wajar", "worth the wait", "kept us updated", "tetap recommended", "tetap terjaga", "makanan panas", "makanannya panas", "masih panas"];

const POSITIVE = [
  "enak", "mantap", "mantul", "juara", "gurih", "lezat", "ramah", "sopan", "bersih", "cepat", "murah", "terjangkau", "bersahabat", "masuk akal", "oke", "ok ", "pas ", "rapi", "gampang",
  "asik", "hangat", "cantik", "segar", "kenyal", "meresap", "autentik", "terbaik", "terenak", "sempurna", "favorit", "suka", "banyak", "besar", "kangen", "top", "inget", "sesuai", "recommended",
  "best", "great", "good", "tasty", "amazing", "friendly", "lovely", "charming", "fantastic", "fair", "authentic", "deep", "favourite", "favorite", "explained", "must", "nice", "delicious", "quick", "fast", "clean",
  ...POSITIVE_PHRASES,
];

const NEGATIVE = [
  "lama", "kelamaan", "kurang", "susah", "sulit", "panas", "kotor", "lengket", "noda", "judes", "ketus", "kasar", "mahal", "naik", "keasinan", "asin", "hambar", "salah", "rambut", "kecoa", "lalat",
  "belum datang", "keselip", "lupa", "kecewa", "kapok", "penuh", "sempit", "cuma muat", "mengecil", "nggak ngabarin", "cuma dijawab", "tanpa minta maaf", "nggak ada", "tidak ada", "gak ada", "ga ada",
  "jauh", "muter", "lambat", "sakit", "basi", "dilayani duluan", "datang duluan", "dihitung lebih", "panjang", "tolong", "agak", "lumayan lama",
  "slow", "hard", "tricky", "small", "dirty", "rude", "cold", "expensive", "would help", "too long", "crowded", "noisy",
];

const RISKS: Record<Exclude<Risk, "watch">, string[]> = {
  "food-safety": ["rambut", "kecoa", "lalat", "serangga", "belatung", "basi", "keracunan", "sakit perut", "diare", "muntah", "hair in", "cockroach", "insect", "food poisoning", "stomach", "sick", "stale"],
  billing: ["dihitung lebih", "salah hitung", "kembalian", "overcharg", "charged twice", "double charge", "refund", "uang kembali"],
  staff: ["kasar", "dibentak", "membentak", "kurang ajar", "melecehkan", "rude", "harass", "yelled"],
  threat: ["viralkan", "lapor polisi", "polisi", "bpom", "somasi", "pengacara", "lawyer", "report you"],
};

const EN_WORDS = [" the ", " and ", " is ", " was ", " we ", " i ", " but ", " very ", " with ", " a ", " of ", " to ", " it ", " our ", " are ", " food ", " great ", " place "];
const ID_WORDS = [" yang ", " dan ", " tapi ", " banget ", " enak ", " sih ", " saya ", " ada ", " di ", " ke ", " nggak ", " juga ", " buat ", " sama ", " rasa ", " mas ", " kak "];

export function detectLang(text: string): Lang {
  const norm = normalize(text.replace(/[.!?;,()]/g, " "));
  const score = (words: string[]) => words.reduce((sum, word) => sum + (norm.split(word).length - 1), 0);
  return score(EN_WORDS) > score(ID_WORDS) ? "en" : "id";
}

/** Minutes of waiting mentioned in the text ("nunggu 45 menit", "hampir 1 jam", "30 minutes"). */
export function waitMinutes(text: string): number | undefined {
  const norm = normalize(text);
  const minutes = [...norm.matchAll(/(\d{1,3})\s*(?:menit|mnt|minutes|minute|mins|min)\b/g)].map((match) => Number(match[1]));
  const hours = [...norm.matchAll(/(?:hampir|sudah|nunggu|menunggu|sekitar|lebih dari|about|almost|over|waited|waiting)\s+(?:\w+\s+)?(\d)\s*(?:jam|hour|hours)\b/g)].map((match) => Number(match[1]) * 60);
  const all = [...minutes, ...hours].filter((value) => value > 0 && value <= 240);
  return all.length ? Math.max(...all) : undefined;
}

const ORDER: Topic[] = ["rasa", "tunggu", "pelayanan", "kebersihan", "harga", "porsi", "suasana", "parkir", "kemasan", "lokasi"];

type ClauseRead = { praise: Topic[]; complaints: Topic[] };

/** What one clause praises and what it complains about. */
function readClause(raw: string, wait: number | undefined): ClauseRead {
  const praise: Topic[] = [];
  const complaints: Topic[] = [];
  // "jam 9 kurang" means "just before nine", not "lacking"
  let clause = raw.replace(/ jam \d+ kurang /g, " ");
  const praiseLike = any(clause, POSITIVE);
  for (const phrase of POSITIVE_PHRASES) clause = clause.split(` ${phrase}`).join(" ");
  const negative = any(clause, NEGATIVE);
  for (const topic of ORDER) {
    const terms = TOPICS[topic];
    const strong = any(clause, terms.strong);
    const weak = !strong && terms.weak ? any(clause, terms.weak) : false;
    if (!strong && !weak) continue;
    if (negative && strong) complaints.push(topic);
    else if (praiseLike) praise.push(topic);
  }
  if (wait !== undefined && wait >= 30 && /\d/.test(clause) && (has(clause, "menit") || has(clause, "jam") || has(clause, "minute") || has(clause, "hour"))) {
    if (!complaints.includes("tunggu")) complaints.push("tunggu");
  }
  return { praise, complaints };
}

export function analyze(text: string, stars: number, watchWords: string[] = []): Analysis {
  const lang = text.trim() ? detectLang(text) : "id";
  const praise = new Set<Topic>();
  const complaints = new Set<Topic>();
  const wait = waitMinutes(text);

  for (const raw of clauses(text)) {
    const read = readClause(raw, wait);
    for (const topic of read.complaints) complaints.add(topic);
    for (const topic of read.praise) praise.add(topic);
  }
  if (wait !== undefined && wait >= 30) complaints.add("tunggu");

  const norm = normalize(text);
  const risks: Risk[] = (Object.keys(RISKS) as Exclude<Risk, "watch">[]).filter((risk) => RISKS[risk].some((term) => norm.includes(term)));
  if (risks.includes("food-safety")) complaints.add("kebersihan");
  const watch = watchWords.map((word) => word.trim().toLowerCase()).filter((word) => word.length >= 3);
  if (watch.some((word) => norm.includes(word)) && !risks.length) risks.push("watch");

  for (const topic of complaints) praise.delete(topic);
  // "..., sempurna." on its own still praises the food
  if (stars >= 4 && !praise.size && !complaints.size && text.trim()) praise.add("rasa");
  const found = dishes.filter((dish) => dish.words.some((word) => norm.includes(` ${word}`))).map((dish) => dish.id);

  let sentiment: Sentiment;
  if (stars >= 4) sentiment = complaints.size ? "mixed" : "positive";
  else if (stars === 3) sentiment = "mixed";
  else sentiment = "negative";
  if (risks.length && sentiment === "positive") sentiment = "mixed";

  return {
    lang,
    sentiment,
    praise: ORDER.filter((topic) => praise.has(topic)),
    complaints: ORDER.filter((topic) => complaints.has(topic)),
    risks,
    dishes: found,
    ...(wait !== undefined ? { waitMinutes: wait } : {}),
  };
}

/* ---------- highlights ---------- */

/** A stretch of the original review text that Sahut read as praise, a complaint or a risk. */
export type Mark = {
  start: number;
  end: number;
  kind: "praise" | "complaint" | "risk";
  topics: Topic[];
  /** Risk words inside this stretch, as offsets into the original text. */
  risks: { start: number; end: number; risk: Risk }[];
};

const escapeRe = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Finds a lexicon term in the original text; spaces in the term match whatever normalize() flattens. */
function findTerm(text: string, term: string): { start: number; end: number }[] {
  const body = term.trim().split(/\s+/).map(escapeRe).join(`[\\s${SOFT}]+`);
  if (!body) return [];
  const found: { start: number; end: number }[] = [];
  for (const match of text.matchAll(new RegExp(body, "gi"))) {
    let start = match.index;
    let end = start + match[0].length;
    while (start > 0 && /[\p{L}\p{N}]/u.test(text[start - 1]!)) start--;
    while (end < text.length && /[\p{L}\p{N}]/u.test(text[end]!)) end++;
    found.push({ start, end });
  }
  return found;
}

/**
 * Where in the text each tag comes from: the clauses read as praise or as a complaint,
 * and the exact words that triggered a risk. Used to highlight the review like a marker pen.
 */
export function marks(text: string, stars: number, watchWords: string[] = []): Mark[] {
  if (!text.trim()) return [];
  const analysis = analyze(text, stars, watchWords);
  const wait = analysis.waitMinutes;
  const out: Mark[] = [];
  for (const segment of segmentsOf(text)) {
    const read = readClause(segment.clause, wait);
    const complaints = read.complaints.filter((topic) => analysis.complaints.includes(topic));
    const praise = read.praise.filter((topic) => analysis.praise.includes(topic));
    if (complaints.length) out.push({ start: segment.start, end: segment.end, kind: "complaint", topics: complaints, risks: [] });
    else if (praise.length) out.push({ start: segment.start, end: segment.end, kind: "praise", topics: praise, risks: [] });
  }

  const spans: { start: number; end: number; risk: Risk }[] = [];
  for (const risk of analysis.risks) {
    const terms = risk === "watch" ? watchWords.map((word) => word.trim().toLowerCase()).filter((word) => word.length >= 3) : RISKS[risk];
    for (const term of terms) for (const hit of findTerm(text, term)) spans.push({ ...hit, risk });
  }
  spans.sort((a, b) => a.start - b.start || b.end - a.end);
  let last = -1;
  for (const span of spans) {
    if (span.start < last) continue; // overlapping terms: the first, longest one wins
    last = span.end;
    const home = out.find((mark) => mark.start <= span.start && span.end <= mark.end);
    if (home) home.risks.push(span);
    else if (!out.some((mark) => span.start < mark.end && mark.start < span.end)) out.push({ start: span.start, end: span.end, kind: "risk", topics: [], risks: [span] });
  }
  return out.sort((a, b) => a.start - b.start);
}
