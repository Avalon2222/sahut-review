export type Lang = "id" | "en";
export type OutletId = "kaliurang" | "prawirotaman";

/** What a review talks about. Every topic can be praise or a complaint. */
export type Topic = "rasa" | "porsi" | "pelayanan" | "tunggu" | "kebersihan" | "harga" | "suasana" | "parkir" | "kemasan" | "lokasi";

/** Things the owner must see personally, whatever the stars say. */
export type Risk = "food-safety" | "billing" | "staff" | "threat" | "watch";

export type Sentiment = "positive" | "mixed" | "negative";
export type Tone = "warm" | "pro" | "short";
export type Mode = "ai" | "quick";

export type Analysis = {
  lang: Lang;
  sentiment: Sentiment;
  praise: Topic[];
  complaints: Topic[];
  risks: Risk[];
  /** Menu items the reviewer named, by id. */
  dishes: string[];
  /** Minutes of waiting the reviewer mentioned, if any. */
  waitMinutes?: number;
};

/**
 * Where a review is in the pipeline.
 * - processing: Sahut is reading it and writing a draft
 * - scheduled: a draft that will publish itself when the countdown ends
 * - approval: a draft waiting for the owner (complaints, low stars)
 * - escalated: a draft held back because of a risk (food safety, billing...)
 * - published: answered on the listing
 * - unanswered: old reviews from before Sahut that never got a reply
 */
export type Status = "processing" | "scheduled" | "approval" | "escalated" | "published" | "unanswered";

export type Draft = { text: string; tone: Tone; mode: Mode; model?: string; variant: number; edited?: boolean };

export type Reply = { text: string; at: number; by: "auto" | "owner" | "manual"; mode?: Mode };

export type Review = {
  id: string;
  outlet: OutletId;
  author: string;
  /** Local Guide-style badge: how many reviews this person has written. */
  authorReviews: number;
  stars: 1 | 2 | 3 | 4 | 5;
  /** Empty for rating-only reviews. */
  text: string;
  at: number;
  photos: number;
  status: Status;
  draft?: Draft;
  reply?: Reply;
  /** When a scheduled draft publishes itself. */
  publishAt?: number;
  /** When its countdown started, so the ring can show how much is left. */
  scheduledAt?: number;
  /** Written by the visitor in "try it yourself" or played by the demo scenario. */
  live?: boolean;
};

export type Settings = {
  autopilot: boolean;
  /** Reviews with at least this many stars, no complaint and no risk publish themselves. */
  autoMinStars: 3 | 4 | 5;
  /** Seconds a scheduled draft waits before it publishes (the owner can still edit or stop it). */
  delaySeconds: 0 | 30 | 300;
  tone: Tone;
  signature: string;
  /** Allow replies to low-star reviews to offer a free drink on the next visit. */
  offerGesture: boolean;
  /** Send the owner a WhatsApp alert for escalated reviews. */
  waAlert: boolean;
  /** Extra words that always escalate a review. */
  watchWords: string[];
};

export type Activity = { id: string; at: number; kind: "new" | "drafted" | "published" | "approval" | "escalated" | "alert" | "bulk" | "undone"; reviewId?: string; count?: number };
