import { analyze } from "./analyze.ts";
import { composeReply } from "./compose.ts";
import type { Analysis, Review, Settings, Status, Tone } from "./types.ts";

/** Analysis is pure, so it is cached per text, stars and watch list. */
const cache = new Map<string, Analysis>();

export function analysisOf(review: Pick<Review, "text" | "stars">, settings: Pick<Settings, "watchWords">): Analysis {
  const key = `${review.stars}|${settings.watchWords.join(",")}|${review.text}`;
  let found = cache.get(key);
  if (!found) {
    found = analyze(review.text, review.stars, settings.watchWords);
    if (cache.size > 2000) cache.clear();
    cache.set(key, found);
  }
  return found;
}

/**
 * Decides what happens to a fresh draft.
 * Risks always go to the owner. With autopilot on, a review with enough stars and
 * no complaint publishes itself after the delay. Everything else waits for approval.
 */
export function route(review: Pick<Review, "text" | "stars">, settings: Settings): Exclude<Status, "processing" | "published" | "unanswered"> {
  const analysis = analysisOf(review, settings);
  if (analysis.risks.length) return "escalated";
  if (!settings.autopilot) return "approval";
  if (review.stars >= settings.autoMinStars && analysis.complaints.length === 0) return "scheduled";
  return "approval";
}

export function quickDraft(review: Review, settings: Settings, tone: Tone = settings.tone, variant = 0) {
  return { text: composeReply(review, analysisOf(review, settings), settings, tone, variant), tone, mode: "quick" as const, variant };
}

/** Puts a drafted review on its route. */
export function placeDraft(review: Review, draft: Review["draft"], settings: Settings, now: number): Review {
  const status = route(review, settings);
  return { ...review, draft, status, ...(status === "scheduled" ? { publishAt: now + settings.delaySeconds * 1000, scheduledAt: now } : { publishAt: undefined, scheduledAt: undefined }) };
}

export function publish(review: Review, now: number, by: "auto" | "owner"): Review {
  if (!review.draft) return review;
  return { ...review, status: "published", reply: { text: review.draft.text, at: now, by, mode: review.draft.mode }, publishAt: undefined, scheduledAt: undefined };
}

/** Publishes every scheduled draft whose countdown has ended. */
export function tick(reviews: Review[], now: number): { reviews: Review[]; published: Review[] } {
  const published: Review[] = [];
  const next = reviews.map((review) => {
    if (review.status === "scheduled" && review.publishAt !== undefined && review.publishAt <= now) {
      const done = publish(review, now, "auto");
      published.push(done);
      return done;
    }
    return review;
  });
  return { reviews: published.length ? next : reviews, published };
}

export const needsOwner = (review: Review) => review.status === "approval" || review.status === "escalated";
