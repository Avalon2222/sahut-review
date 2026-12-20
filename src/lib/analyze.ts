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

/** Splits a review into clauses: punctuation and contrast words ("tapi", "but"). */
export function clauses(text: string): string[] {
  return normalize(text.replace(/[.!?;,()\n]+/g, " | "))
    .split(/\||\s(?:tapi|tetapi|namun|sayangnya|but|however|although|though)\s/)
    .map((part) => ` ${part.trim()} `)
    .filter((part) => part.trim().length > 0);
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

export function analyze(text: string, stars: number, watchWords: string[] = []): Analysis {
  const lang = text.trim() ? detectLang(text) : "id";
  const praise = new Set<Topic>();
  const complaints = new Set<Topic>();
  const wait = waitMinutes(text);

  for (const raw of clauses(text)) {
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
      if (negative && strong) complaints.add(topic);
      else if (praiseLike) praise.add(topic);
    }
    if (wait !== undefined && /\d/.test(clause) && (has(clause, "menit") || has(clause, "jam") || has(clause, "minute") || has(clause, "hour"))) {
      if (wait >= 30) complaints.add("tunggu");
    }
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
