import { outlets, SAHUT_DAYS_AGO } from "../data/business.ts";
import { analysisOf } from "./pipeline.ts";
import { DAY, WEEK } from "./seed.ts";
import type { OutletId, Review, Risk, Settings, Topic } from "./types.ts";

export const TOPICS: Topic[] = ["rasa", "tunggu", "pelayanan", "kebersihan", "harga", "porsi", "suasana", "parkir", "kemasan", "lokasi"];

const zero = (): Record<Topic, number> => Object.fromEntries(TOPICS.map((topic) => [topic, 0])) as Record<Topic, number>;

export const round1 = (value: number) => Math.round(value * 10) / 10;

export function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

const avg = (values: number[]) => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null);

export type WeekStats = {
  week: number;
  start: number;
  end: number;
  count: number;
  written: number;
  avg: number | null;
  replied: number;
  medianReplyMin: number | null;
  complaints: Record<Topic, number>;
  praise: Record<Topic, number>;
  byOutlet: Record<OutletId, { count: number; avg: number | null; complaints: Record<Topic, number> }>;
  risks: number;
};

/** Rolling 7-day windows counted back from `now`. Index 0 is the last seven days. */
export function weekly(reviews: Review[], now: number, settings: Settings, weeks = 8): WeekStats[] {
  return Array.from({ length: weeks }, (_, week) => {
    const end = now - week * WEEK;
    const start = end - WEEK;
    const inWeek = reviews.filter((review) => review.at > start && review.at <= end);
    const complaints = zero();
    const praise = zero();
    const byOutlet = Object.fromEntries(outlets.map((outlet) => [outlet.id, { count: 0, avg: null as number | null, complaints: zero() }])) as WeekStats["byOutlet"];
    let risks = 0;
    for (const review of inWeek) {
      const analysis = analysisOf(review, settings);
      for (const topic of analysis.complaints) {
        complaints[topic]++;
        byOutlet[review.outlet].complaints[topic]++;
      }
      for (const topic of analysis.praise) praise[topic]++;
      if (analysis.risks.length) risks++;
    }
    for (const outlet of outlets) {
      const mine = inWeek.filter((review) => review.outlet === outlet.id);
      byOutlet[outlet.id].count = mine.length;
      byOutlet[outlet.id].avg = avg(mine.map((review) => review.stars));
    }
    const replied = inWeek.filter((review) => review.reply);
    return {
      week,
      start,
      end,
      count: inWeek.length,
      written: inWeek.filter((review) => review.text.trim()).length,
      avg: avg(inWeek.map((review) => review.stars)),
      replied: replied.length,
      medianReplyMin: median(replied.map((review) => (review.reply!.at - review.at) / 60_000)),
      complaints,
      praise,
      byOutlet,
      risks,
    };
  });
}

export type Era = { count: number; rate: number; medianMin: number | null };

function era(list: Review[]): Era {
  const replied = list.filter((review) => review.reply);
  return { count: list.length, rate: list.length ? replied.length / list.length : 0, medianMin: median(replied.map((review) => (review.reply!.at - review.at) / 60_000)) };
}

/** Before and since Sahut, for the "what changed" numbers. */
export function eras(reviews: Review[], created: number) {
  const start = created - SAHUT_DAYS_AGO * DAY;
  return { before: era(reviews.filter((review) => review.at < start)), after: era(reviews.filter((review) => review.at >= start)), start };
}

export function listing(reviews: Review[], outlet?: OutletId) {
  const mine = outlet ? reviews.filter((review) => review.outlet === outlet) : reviews;
  const stars = [1, 2, 3, 4, 5].map((star) => mine.filter((review) => review.stars === star).length);
  return { count: mine.length, avg: round1(avg(mine.map((review) => review.stars)) ?? 0), stars };
}

export type Theme = { topic: Topic; now: number; prev: number; outlet?: OutletId; share: number };

/** Complaint themes of the last seven days against the seven before, biggest first. */
export function themes(weeks: WeekStats[]): Theme[] {
  const [current, previous] = weeks;
  if (!current) return [];
  return TOPICS.map((topic) => {
    const now = current.complaints[topic];
    const k = current.byOutlet.kaliurang.complaints[topic];
    const p = current.byOutlet.prawirotaman.complaints[topic];
    const lead: OutletId | undefined = now && Math.max(k, p) / now >= 0.6 ? (p >= k ? "prawirotaman" : "kaliurang") : undefined;
    return { topic, now, prev: previous?.complaints[topic] ?? 0, outlet: lead, share: now ? Math.max(k, p) / now : 0 };
  })
    .filter((theme) => theme.now || theme.prev)
    .sort((a, b) => b.now - a.now || b.now - b.prev - (a.now - a.prev));
}

/** Short complaint quotes for a topic from the last seven days. */
export function quotes(reviews: Review[], topic: Topic, settings: Settings, now: number, limit = 3): { review: Review; snippet: string }[] {
  const out: { review: Review; snippet: string }[] = [];
  for (const review of reviews) {
    if (review.at <= now - WEEK || review.at > now || !review.text) continue;
    if (!analysisOf(review, settings).complaints.includes(topic)) continue;
    const parts = review.text.split(/(?<=[.!?])\s+/);
    const hit = parts.find((part) => analysisOf({ text: part, stars: 2 }, settings).complaints.includes(topic)) || parts[0]!;
    out.push({ review, snippet: hit.trim().slice(0, 140) });
    if (out.length >= limit) break;
  }
  return out;
}

export function riskCounts(reviews: Review[], settings: Settings, since: number): Partial<Record<Risk, number>> {
  const counts: Partial<Record<Risk, number>> = {};
  for (const review of reviews) {
    if (review.at <= since) continue;
    for (const risk of analysisOf(review, settings).risks) counts[risk] = (counts[risk] ?? 0) + 1;
  }
  return counts;
}

export function topDish(reviews: Review[], settings: Settings, since: number): string | undefined {
  const counts = new Map<string, number>();
  for (const review of reviews) {
    if (review.at <= since || review.stars < 4) continue;
    for (const dish of analysisOf(review, settings).dishes) counts.set(dish, (counts.get(dish) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
}
