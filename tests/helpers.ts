import { defaultSettings } from "../src/data/business.ts";
import { seedReviews } from "../src/data/reviews.ts";
import type { Review, Settings } from "../src/lib/types.ts";

/** 20:00 WIB on a Sunday, the moment the demo is "opened" in these tests. */
export const NOW = Date.UTC(2026, 11, 20, 13, 0);

export const settings = (over: Partial<Settings> = {}): Settings => ({ ...defaultSettings, ...over });

export function review(over: Partial<Review> = {}): Review {
  return { id: "t1", outlet: "prawirotaman", author: "Rina Putri", authorReviews: 3, stars: 5, text: "Enak banget!", at: NOW, photos: 0, status: "processing", ...over };
}

export const byAuthor = (name: string) => seedReviews.find((item) => item.author === name)!;
