"use client";

import { useSyncExternalStore } from "react";
import { defaultSettings, outletById } from "../data/business.ts";
import { scenarioReviews } from "../data/reviews.ts";
import { dict } from "./i18n.ts";
import { analysisOf, placeDraft, publish, quickDraft, route, tick } from "./pipeline.ts";
import type { Report } from "./report.ts";
import { HOUR, seedState } from "./seed.ts";
import type { Activity, Draft, Lang, OutletId, Review, Settings, Tone } from "./types.ts";

/**
 * The whole demo lives in the browser: reviews, drafts, settings and the activity log
 * are kept in localStorage, so nothing a visitor types reaches a server except the
 * review text sent to the AI endpoint for a draft.
 */

export const STORAGE_KEY = "sahut-review:v1";
const RESEED_AFTER = 6 * HOUR;

export type Tab = "inbox" | "report" | "autopilot";
export type Filter = "needs" | "scheduled" | "published" | "all" | "old";
export type Toast = { id: string; kind: "new" | "published" | "approval" | "alert" | "info"; text: string; sub?: string; reviewId?: string };

type Persisted = { v: 1; created: number; reviews: Review[]; settings: Settings; activity: Activity[] };

export type State = Persisted & {
  ready: boolean;
  lang: Lang;
  tab: Tab;
  filter: Filter;
  outlet: OutletId | "all";
  selected?: string;
  ai: boolean | null;
  pending: Record<string, boolean>;
  report: Partial<Record<Lang, Report>>;
  reportPending: boolean;
  toasts: Toast[];
  demo: boolean;
  /** Reviews whose text should animate in (just written). */
  fresh: Record<string, boolean>;
};

let state: State = {
  v: 1,
  created: 0,
  reviews: [],
  settings: defaultSettings,
  activity: [],
  ready: false,
  lang: "id",
  tab: "inbox",
  filter: "needs",
  outlet: "all",
  ai: null,
  pending: {},
  report: {},
  reportPending: false,
  toasts: [],
  demo: false,
  fresh: {},
};

const listeners = new Set<() => void>();

function persist() {
  try {
    const { v, created, reviews, settings, activity } = state;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ v, created, reviews, settings, activity } satisfies Persisted));
  } catch {
    /* private mode or full storage: the demo still works for this visit */
  }
}

export function setState(patch: Partial<State> | ((s: State) => Partial<State>), save = true) {
  const next = typeof patch === "function" ? patch(state) : patch;
  state = { ...state, ...next };
  if (save && ("reviews" in next || "settings" in next || "activity" in next)) persist();
  for (const listener of listeners) listener();
}

export const getState = () => state;

export function useStore<T>(select: (s: State) => T): T {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => select(state),
    () => select(state),
  );
}

const uid = () => Math.random().toString(36).slice(2, 10);

function log(kind: Activity["kind"], reviewId?: string, count?: number): Activity[] {
  return [{ id: uid(), at: Date.now(), kind, reviewId, count }, ...state.activity].slice(0, 40);
}

function updateReview(id: string, change: (review: Review) => Review) {
  setState((s) => ({ reviews: s.reviews.map((review) => (review.id === id ? change(review) : review)) }));
}

const findReview = (id: string) => state.reviews.find((review) => review.id === id);

/* ---------- boot ---------- */

function fresh(now: number): Persisted {
  return { v: 1, created: now, reviews: seedState(now, defaultSettings), settings: { ...defaultSettings }, activity: [] };
}

export function boot(lang: Lang) {
  if (state.ready) {
    if (state.lang !== lang) setState({ lang }, false);
    return;
  }
  const now = Date.now();
  let data: Persisted | null = null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Persisted) : null;
    if (parsed && parsed.v === 1 && Array.isArray(parsed.reviews) && now - parsed.created < RESEED_AFTER) data = { ...parsed, settings: { ...defaultSettings, ...parsed.settings } };
  } catch {
    data = null;
  }
  // a review left "processing" by a closed tab gets its quick draft now
  const loaded = data || fresh(now);
  loaded.reviews = loaded.reviews.map((review) => (review.status === "processing" ? placeDraft(review, quickDraft(review, loaded.settings), loaded.settings, now) : review));
  state = { ...state, ...loaded, lang, ready: true };
  persist();
  for (const listener of listeners) listener();
  void checkAi();
  window.setInterval(onTick, 1000);
}

async function checkAi() {
  try {
    const response = await fetch("/api/status", { cache: "no-store" });
    const data = (await response.json()) as { ai?: boolean };
    setState({ ai: Boolean(data.ai) }, false);
  } catch {
    setState({ ai: false }, false);
  }
}

function onTick() {
  const { reviews, published } = tick(state.reviews, Date.now());
  if (!published.length) return;
  const t = dict[state.lang];
  setState((s) => ({
    reviews,
    activity: published.reduce((list, review) => [{ id: uid(), at: Date.now(), kind: "published" as const, reviewId: review.id }, ...list], s.activity).slice(0, 40),
  }));
  for (const review of published) toast({ kind: "published", text: t.toastPublished(review.author), reviewId: review.id });
}

export function reset() {
  const now = Date.now();
  stopDemo();
  setState({ ...fresh(now), selected: undefined, filter: "needs", report: {}, toasts: [], fresh: {} });
}

/* ---------- toasts ---------- */

export function toast(input: Omit<Toast, "id">, ms = 5200) {
  const id = uid();
  setState((s) => ({ toasts: [...s.toasts, { ...input, id }].slice(-4) }), false);
  window.setTimeout(() => dismiss(id), ms);
}

export function dismiss(id: string) {
  setState((s) => ({ toasts: s.toasts.filter((item) => item.id !== id) }), false);
}

/* ---------- AI drafts ---------- */

type ReplyApi = { mode: "ai"; reply: string; model?: string } | { mode: "unavailable"; reason: string };

async function aiDraft(review: Review, tone: Tone, timeoutMs = 14_000): Promise<Draft | null> {
  if (state.ai === false || !review.text.trim()) return null;
  try {
    const response = await fetch("/api/reply", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ author: review.author, stars: review.stars, text: review.text, outlet: review.outlet, tone, signature: state.settings.signature, offerGesture: state.settings.offerGesture, watchWords: state.settings.watchWords }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) return null;
    const data = (await response.json()) as ReplyApi;
    if (data.mode !== "ai") {
      if (data.reason === "no_key") setState({ ai: false }, false);
      return null;
    }
    return { text: data.reply, tone, mode: "ai", model: data.model, variant: review.draft?.variant ?? 0 };
  } catch {
    return null;
  }
}

const setPending = (id: string, on: boolean) => setState((s) => ({ pending: { ...s.pending, [id]: on } }), false);
const markFresh = (id: string) => setState((s) => ({ fresh: { ...s.fresh, [id]: true } }), false);
export const clearFresh = (id: string) => setState((s) => ({ fresh: { ...s.fresh, [id]: false } }), false);

const tried = new Set<string>();

/** When an open review is viewed, quietly upgrade its quick draft to an AI draft once. */
export async function upgradeDraft(id: string) {
  const review = findReview(id);
  if (!review || tried.has(id) || !review.draft || review.draft.mode === "ai" || review.draft.edited) return;
  if (review.status !== "approval" && review.status !== "escalated" && review.status !== "scheduled") return;
  if (state.ai !== true) return;
  tried.add(id);
  setPending(id, true);
  const draft = await aiDraft(review, review.draft.tone);
  setPending(id, false);
  const now = findReview(id);
  if (draft && now?.draft && !now.draft.edited && now.status !== "published") {
    updateReview(id, (r) => ({ ...r, draft }));
    markFresh(id);
  }
}

/** Rewrite (same tone, new version) or a tone change. */
export async function rewrite(id: string, tone: Tone) {
  const review = findReview(id);
  if (!review) return;
  const variant = (review.draft?.variant ?? 0) + (review.draft?.tone === tone ? 1 : 0);
  setPending(id, true);
  const draft = (await aiDraft(review, tone)) || quickDraft(review, state.settings, tone, variant);
  setPending(id, false);
  updateReview(id, (r) => ({ ...r, draft: { ...draft, variant } }));
  markFresh(id);
}

export function editDraft(id: string, text: string) {
  updateReview(id, (r) => (r.draft ? { ...r, draft: { ...r.draft, text: text.slice(0, 1500), edited: true } } : r));
}

export function publishNow(id: string) {
  const review = findReview(id);
  if (!review?.draft) return;
  const by = review.status === "scheduled" ? "auto" : "owner";
  setState((s) => ({ reviews: s.reviews.map((r) => (r.id === id ? publish(r, Date.now(), by) : r)), activity: log("published", id) }));
  toast({ kind: "published", text: dict[state.lang].toastPublished(review.author), reviewId: id });
}

export function hold(id: string) {
  updateReview(id, (r) => (r.status === "scheduled" ? { ...r, status: "approval", publishAt: undefined } : r));
}

/** Old unanswered review: write a draft and send it to approval. */
export function startReply(id: string) {
  const review = findReview(id);
  if (!review) return;
  updateReview(id, (r) => ({ ...r, status: "approval", draft: quickDraft(r, state.settings) }));
  tried.delete(id);
  void upgradeDraft(id);
}

export function bulkAnswerOld() {
  const now = Date.now();
  let count = 0;
  setState((s) => {
    const reviews = s.reviews.map((review) => {
      if (review.status !== "unanswered") return review;
      count++;
      const draft = quickDraft(review, s.settings);
      return { ...review, draft, status: "published" as const, reply: { text: draft.text, at: now, by: "owner" as const, mode: "quick" as const } };
    });
    return { reviews, activity: [{ id: uid(), at: now, kind: "bulk" as const, count }, ...s.activity].slice(0, 40) };
  });
  toast({ kind: "published", text: dict[state.lang].oldDone(count) });
  return count;
}

/* ---------- settings ---------- */

export function updateSettings(patch: Partial<Settings>) {
  const settings = { ...state.settings, ...patch };
  const now = Date.now();
  // open drafts follow the new rules right away
  const reviews = state.reviews.map((review) => {
    if (!review.draft || !(review.status === "approval" || review.status === "scheduled" || review.status === "escalated")) return review;
    const path = route(review, settings);
    if (path === review.status) return review;
    const keepDraft = review.draft.edited || review.draft.mode === "ai";
    const draft = keepDraft ? review.draft : quickDraft(review, settings, review.draft.tone, review.draft.variant);
    return placeDraft(review, draft, settings, now);
  });
  setState({ settings, reviews, report: {} });
}

/* ---------- new reviews (try it yourself, demo scenario) ---------- */

export type NewReview = Pick<Review, "author" | "outlet" | "stars" | "text" | "photos" | "authorReviews">;

export async function addReview(input: NewReview, opts: { select?: boolean; delaySeconds?: number } = {}): Promise<Review | undefined> {
  const t = dict[state.lang];
  const review: Review = { ...input, id: `live-${uid()}`, at: Date.now(), status: "processing", live: true };
  setState((s) => ({ reviews: [review, ...s.reviews], activity: log("new", review.id), ...(opts.select ? { selected: review.id, filter: "all" as Filter } : {}) }));
  toast({ kind: "new", text: t.toastNew(review.author, review.stars), sub: outletById(review.outlet).short, reviewId: review.id });

  const started = Date.now();
  const ai = await aiDraft(review, state.settings.tone, 9000);
  const draft = ai || quickDraft(review, state.settings);
  // keep the "reading" moment visible even when the draft is instant
  const wait = 2200 - (Date.now() - started);
  if (wait > 0) await new Promise((resolve) => window.setTimeout(resolve, wait));
  if (!findReview(review.id)) return undefined;

  const settings = opts.delaySeconds !== undefined ? { ...state.settings, delaySeconds: opts.delaySeconds as Settings["delaySeconds"] } : state.settings;
  const placed = placeDraft(findReview(review.id)!, draft, settings, Date.now());
  if (opts.delaySeconds !== undefined && placed.status === "scheduled") placed.publishAt = Date.now() + opts.delaySeconds * 1000;
  const kind: Activity["kind"] = placed.status === "escalated" ? "escalated" : placed.status === "approval" ? "approval" : "drafted";
  setState((s) => ({ reviews: s.reviews.map((r) => (r.id === review.id ? placed : r)), activity: log(kind, review.id) }));
  tried.add(review.id);
  markFresh(review.id);

  if (placed.status === "escalated" && state.settings.waAlert) {
    const risk = analysisOf(placed, state.settings).risks[0];
    toast({ kind: "alert", text: t.waAlert(placed.stars, outletById(placed.outlet).short, risk ? t.risks[risk] : ""), sub: "WhatsApp · Sahut", reviewId: placed.id }, 8000);
    setState({ activity: log("alert", placed.id) });
  } else if (placed.status === "approval") {
    toast({ kind: "approval", text: t.toastApproval(placed.author), reviewId: placed.id });
  }
  return placed;
}

/* ---------- the 40-second demo ---------- */

let demoRun = 0;

export function stopDemo() {
  demoRun++;
  if (state.demo) setState({ demo: false }, false);
}

export async function playDemo() {
  const run = ++demoRun;
  setState({ demo: true, tab: "inbox", filter: "all", outlet: "all" }, false);
  for (const [index, item] of scenarioReviews.entries()) {
    if (run !== demoRun) return;
    await addReview({ ...item }, { select: true, delaySeconds: 6 });
    if (index < scenarioReviews.length - 1) await new Promise((resolve) => window.setTimeout(resolve, 5200));
  }
  if (run !== demoRun) return;
  await new Promise((resolve) => window.setTimeout(resolve, 6500));
  if (run !== demoRun) return;
  setState({ demo: false, filter: "needs" }, false);
  toast({ kind: "info", text: dict[state.lang].toastDemoDone }, 7000);
}

/* ---------- weekly report ---------- */

export async function aiRewriteReport(facts: unknown, lang: Lang) {
  setState({ reportPending: true }, false);
  try {
    const response = await fetch("/api/report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lang, facts }), signal: AbortSignal.timeout(25_000) });
    const data = (await response.json()) as { mode: string; report?: Report; reason?: string };
    if (data.mode === "ai" && data.report) setState((s) => ({ report: { ...s.report, [lang]: data.report } }), false);
    else if (data.reason === "no_key") setState({ ai: false }, false);
  } catch {
    /* keep the quick report */
  } finally {
    setState({ reportPending: false }, false);
  }
}

export function editPublished(id: string, text: string) {
  const clean = text.trim().slice(0, 1500);
  if (!clean) return;
  updateReview(id, (r) => (r.reply ? { ...r, reply: { ...r.reply, text: clean, by: "owner" }, draft: r.draft ? { ...r.draft, text: clean, edited: true } : r.draft } : r));
}

export function select(id: string | undefined) {
  setState({ selected: id }, false);
}
