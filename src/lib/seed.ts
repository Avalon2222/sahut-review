import { defaultSettings, SAHUT_DAYS_AGO } from "../data/business.ts";
import { ratingOnlyNames, seedReviews } from "../data/reviews.ts";
import { quickDraft, route } from "./pipeline.ts";
import type { OutletId, Review, Settings } from "./types.ts";

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
export const WEEK = 7 * DAY;

/** Reviews newer than this are still in the inbox when the demo opens. */
export const OPEN_WINDOW_DAYS = 1.6;

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Star patterns for rating-only reviews. Prawirotaman dips in the last two weeks. */
const STARS: Record<OutletId, { recent: number[]; usual: number[] }> = {
  kaliurang: { recent: [5, 5, 4, 5, 4, 5, 3, 5], usual: [5, 5, 4, 5, 4, 5, 4, 3] },
  prawirotaman: { recent: [4, 3, 5, 4, 5, 3, 4, 5], usual: [5, 4, 5, 4, 3, 5, 4, 5] },
};

type Raw = Omit<Review, "status" | "draft" | "reply" | "publishAt">;

function rawReviews(created: number): Raw[] {
  const rand = mulberry32(20261220);
  const out: Raw[] = seedReviews.map((seed, index) => ({
    id: `r${String(index + 1).padStart(2, "0")}`,
    outlet: seed.outlet,
    author: seed.author,
    authorReviews: seed.authorReviews,
    stars: seed.stars,
    text: seed.text,
    photos: seed.photos,
    at: Math.round(created - seed.daysAgo * DAY),
  }));
  let n = 0;
  for (let week = 0; week < 8; week++) {
    for (const outlet of ["kaliurang", "prawirotaman"] as OutletId[]) {
      // every draw happens unconditionally, so the data never shifts
      const count = 5 + Math.floor(rand() * 3);
      const pattern = week <= 1 ? STARS[outlet].recent : STARS[outlet].usual;
      for (let i = 0; i < count; i++) {
        const offset = rand();
        const stars = pattern[(i + week) % pattern.length] as Review["stars"];
        const reviews = 1 + Math.floor(rand() * 30);
        const name = ratingOnlyNames[n % ratingOnlyNames.length]!;
        n++;
        const daysAgo = week * 7 + OPEN_WINDOW_DAYS + 0.1 + offset * (7 - OPEN_WINDOW_DAYS - 0.2);
        out.push({ id: `s${String(n).padStart(3, "0")}`, outlet, author: name, authorReviews: reviews, stars, text: "", photos: 0, at: Math.round(created - daysAgo * DAY) });
      }
    }
  }
  return out.sort((a, b) => b.at - a.at);
}

const MANUAL = ["Terima kasih kak 🙏", "Makasih kak, ditunggu lagi ya", "Terima kasih atas ulasannya", "Maaf ya kak, terima kasih masukannya"];

/**
 * The demo world as it looks when a visitor first arrives:
 * - before Sahut (older than 35 days): about a third answered by hand, days later
 * - since Sahut: everything answered, most within minutes
 * - the newest reviews: still open, waiting for the owner or about to publish
 */
export function seedState(created: number, settings: Settings = defaultSettings): Review[] {
  const rand = mulberry32(7);
  const sahutStart = created - SAHUT_DAYS_AGO * DAY;
  return rawReviews(created).map((raw): Review => {
    const r1 = rand();
    const r2 = rand();
    const draft = quickDraft({ ...raw, status: "processing" }, settings);
    const path = route(raw, settings);
    if (raw.at < sahutStart) {
      if (r1 < 0.34) {
        const text = raw.text ? MANUAL[Math.floor(r2 * MANUAL.length)]! : MANUAL[0]!;
        return { ...raw, status: "published", reply: { text, at: raw.at + Math.round((1 + r2 * 4) * DAY), by: "manual" } };
      }
      return { ...raw, status: "unanswered" };
    }
    const ageDays = (created - raw.at) / DAY;
    if (ageDays < OPEN_WINDOW_DAYS && path !== "scheduled") return { ...raw, status: path, draft };
    if (path === "scheduled") return { ...raw, status: "published", draft, reply: { text: draft.text, at: raw.at + Math.round((2 + r1 * 8) * MINUTE), by: "auto", mode: "quick" } };
    return { ...raw, status: "published", draft, reply: { text: draft.text, at: raw.at + Math.round((40 + r2 * 300) * MINUTE), by: "owner", mode: "quick" } };
  });
}
