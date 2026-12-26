"use client";

import { useSyncExternalStore } from "react";
import { defaultSettings, outletById } from "../data/business.ts";
import { scenarioReviews } from "../data/reviews.ts";
import { dict } from "./i18n.ts";
import { analysisOf, placeDraft, publish, quickDraft, route, tick } from "./pipeline.ts";
import type { Report } from "./report.ts";
import { HOUR, seedState } from "./seed.ts";
import type { Activity, Draft, Lang, OutletId, Review, Settings, Status, Tone, Topic } from "./types.ts";

/**
 * The whole demo lives in the browser: reviews, drafts, settings and the activity log
 * are kept in localStorage, so nothing a visitor types reaches a server except the
 * review text sent to the AI endpoint for a draft.
 */

export const STORAGE_KEY = "sahut-review:v2";
const RESEED_AFTER = 6 * HOUR;

export type Tab = "inbox" | "report" | "autopilot";
export type Filter = "needs" | "scheduled" | "published" | "all" | "old";
export type Toast = { id: string; kind: "new" | "published" | "approval" | "alert" | "info"; text: string; sub?: string; reviewId?: string; action?: { label: string; run: () => void } };

/** Where the guided demo is: which scenario review, and whether Sahut is still reading it. */
export type DemoStep = { index: number; total: number; phase: "reading" | "routed"; reviewId?: string };

type Persisted = { v: 2; created: number; reviews: Review[]; settings: Settings; activity: Activity[]; done: string[] };

export type State = Persisted & {
  ready: boolean;
  lang: Lang;
  tab: Tab;
  filter: Filter;
  outlet: OutletId | "all";
  selected?: string;
  /** Free-text search in the inbox. */
  query: string;
  /** Inbox narrowed to reviews that complain about one theme (opened from the report). */
  topic?: Topic;
  /** On phones the inbox shows either the list or one review. */
  detailOpen: boolean;
  ai: boolean | null;
  pending: Record<string, boolean>;
  report: Partial<Record<Lang, Report>>;
  reportPending: boolean;
  toasts: Toast[];
  demo: boolean;
  demoStep?: DemoStep;
  /** Reviews whose text should animate in (just written). */
  fresh: Record<string, boolean>;
};

let state: State = {
  v: 2,
  created: 0,
  reviews: [],
  settings: defaultSettings,
  activity: [],
  done: [],
  ready: false,
  lang: "id",
  tab: "inbox",
  filter: "needs",
  outlet: "all",
  query: "",
  detailOpen: false,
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
    const { v, created, reviews, settings, activity, done } = state;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ v, created, reviews, settings, activity, done } satisfies Persisted));
  } catch {
    /* private mode or full storage: the demo still works for this visit */
  }
}

export function setState(patch: Partial<State> | ((s: State) => Partial<State>), save = true) {
  const next = typeof patch === "function" ? patch(state) : patch;
  state = { ...state, ...next };
  if (save && ("reviews" in next || "settings" in next || "activity" in next || "done" in next)) persist();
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
  return { v: 2, created: now, reviews: seedState(now, defaultSettings), settings: { ...defaultSettings }, activity: [], done: [] };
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
    if (parsed && parsed.v === 2 && Array.isArray(parsed.reviews) && now - parsed.created < RESEED_AFTER) data = { ...parsed, settings: { ...defaultSettings, ...parsed.settings }, done: Array.isArray(parsed.done) ? parsed.done : [] };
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
  const before = new Map(state.reviews.filter((review) => review.status === "scheduled").map((review) => [review.id, review]));
  const { reviews, published } = tick(state.reviews, Date.now());
  if (!published.length) return;
  const t = dict[state.lang];
  setState((s) => ({
    reviews,
    activity: published.reduce((list, review) => [{ id: uid(), at: Date.now(), kind: "published" as const, reviewId: review.id }, ...list], s.activity).slice(0, 40),
  }));
  for (const review of published) {
    const was = before.get(review.id);
    toast({ kind: "published", text: t.toastPublished(review.author), sub: t.toastAuto, reviewId: review.id, action: was ? { label: t.undo, run: () => unpublish(was) } : undefined }, 6500);
  }
}

export function reset() {
  const now = Date.now();
  stopDemo();
  tried.clear();
  setState({ ...fresh(now), selected: undefined, filter: "needs", outlet: "all", query: "", topic: undefined, detailOpen: false, report: {}, toasts: [], fresh: {}, pending: {} });
}

/* ---------- toasts ---------- */

export function toast(input: Omit<Toast, "id">, ms = 5200) {
  const id = uid();
  setState((s) => ({ toasts: [...s.toasts, { ...input, id }].slice(-3) }), false);
  window.setTimeout(() => dismiss(id), ms);
}

export function dismiss(id: string) {
  if (!state.toasts.some((item) => item.id === id)) return;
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
  if (!review?.draft || !review.draft.text.trim()) return;
  const by = review.status === "scheduled" ? "auto" : "owner";
  setState((s) => ({ reviews: s.reviews.map((r) => (r.id === id ? publish(r, Date.now(), by) : r)), activity: log("published", id) }));
  const t = dict[state.lang];
  toast({ kind: "published", text: t.toastPublished(review.author), reviewId: id, action: { label: t.undo, run: () => unpublish(review) } }, 6500);
}

/** Takes a just-published reply back. A draft that was counting down returns as a draft waiting for the owner. */
export function unpublish(before: Review) {
  const now = findReview(before.id);
  if (!now || now.status !== "published") return;
  const restored: Review = before.status === "scheduled" ? { ...before, status: "approval", publishAt: undefined, scheduledAt: undefined } : { ...before };
  delete restored.reply;
  setState((s) => ({ reviews: s.reviews.map((r) => (r.id === before.id ? restored : r)), activity: log("undone", before.id) }));
  toast({ kind: "info", text: dict[state.lang].toastUndone(before.author), reviewId: before.id }, 4200);
}

export function hold(id: string) {
  updateReview(id, (r) => (r.status === "scheduled" ? { ...r, status: "approval", publishAt: undefined, scheduledAt: undefined } : r));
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
  const before = state.reviews.filter((review) => review.status === "unanswered");
  if (!before.length) return 0;
  const ids = new Set(before.map((review) => review.id));
  setState((s) => {
    const reviews = s.reviews.map((review) => {
      if (!ids.has(review.id)) return review;
      const draft = quickDraft(review, s.settings);
      return { ...review, draft, status: "published" as const, reply: { text: draft.text, at: now, by: "owner" as const, mode: "quick" as const } };
    });
    return { reviews, activity: [{ id: uid(), at: now, kind: "bulk" as const, count: before.length }, ...s.activity].slice(0, 40) };
  });
  const t = dict[state.lang];
  const undo = () => {
    const back = new Map(before.map((review) => [review.id, review]));
    setState((s) => ({ reviews: s.reviews.map((review) => (back.has(review.id) && review.status === "published" ? back.get(review.id)! : review)), activity: [{ id: uid(), at: Date.now(), kind: "undone" as const, count: before.length }, ...s.activity].slice(0, 40) }));
  };
  toast({ kind: "published", text: t.oldDone(before.length), action: { label: t.undo, run: undo } }, 8000);
  return before.length;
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

export async function addReview(input: NewReview, opts: { select?: boolean; delaySeconds?: number; quiet?: boolean; demo?: boolean } = {}): Promise<Review | undefined> {
  const t = dict[state.lang];
  const review: Review = { ...input, id: `live-${uid()}`, at: Date.now(), status: "processing", live: true };
  setState((s) => ({ reviews: [review, ...s.reviews], activity: log("new", review.id), ...(opts.select ? { selected: review.id, filter: "all" as Filter, query: "", topic: undefined } : {}), ...(s.demoStep && opts.demo ? { demoStep: { ...s.demoStep, reviewId: review.id } } : {}) }));
  if (!opts.quiet) toast({ kind: "new", text: t.toastNew(review.author, review.stars), sub: outletById(review.outlet).short, reviewId: review.id });

  const started = Date.now();
  const ai = await aiDraft(review, state.settings.tone, 9000);
  // keep the "reading" moment visible even when the draft is instant
  const wait = 2200 - (Date.now() - started);
  if (wait > 0) await new Promise((resolve) => window.setTimeout(resolve, wait));
  const current = findReview(review.id);
  if (!current || current.status !== "processing") return current;

  const draft = ai || quickDraft(current, state.settings);
  const settings = opts.delaySeconds !== undefined ? { ...state.settings, delaySeconds: opts.delaySeconds as Settings["delaySeconds"] } : state.settings;
  const placed = placeDraft(current, draft, settings, Date.now());
  const kind: Activity["kind"] = placed.status === "escalated" ? "escalated" : placed.status === "approval" ? "approval" : "drafted";
  setState((s) => ({ reviews: s.reviews.map((r) => (r.id === review.id ? placed : r)), activity: log(kind, review.id) }));
  tried.add(review.id);
  markFresh(review.id);

  if (placed.status === "escalated" && state.settings.waAlert) {
    const risk = analysisOf(placed, state.settings).risks[0];
    toast({ kind: "alert", text: t.waAlert(placed.stars, outletById(placed.outlet).short, risk ? t.risks[risk] : ""), sub: "WhatsApp · Sahut", reviewId: placed.id }, 8000);
    setState({ activity: log("alert", placed.id) });
  } else if (placed.status === "approval" && !opts.quiet) {
    toast({ kind: "approval", text: t.toastApproval(placed.author), reviewId: placed.id });
  }
  return placed;
}

/* ---------- the 40-second demo ---------- */

let demoRun = 0;
const sleep = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

export function stopDemo() {
  demoRun++;
  if (state.demo) setState({ demo: false, demoStep: undefined }, false);
}

export async function playDemo() {
  const run = ++demoRun;
  const total = scenarioReviews.length;
  setState({ demo: true, tab: "inbox", filter: "all", outlet: "all", query: "", topic: undefined, detailOpen: false, demoStep: { index: 0, total, phase: "reading" } }, false);
  for (const [index, item] of scenarioReviews.entries()) {
    if (run !== demoRun) return;
    setState({ demoStep: { index, total, phase: "reading" } }, false);
    const placed = await addReview({ ...item }, { select: true, delaySeconds: 4, quiet: true, demo: true });
    if (run !== demoRun) return;
    setState({ demoStep: { index, total, phase: "routed", reviewId: placed?.id } }, false);
    await sleep(index < total - 1 ? 5200 : 6200);
  }
  if (run !== demoRun) return;
  setState({ demo: false, demoStep: undefined, filter: "needs", selected: undefined }, false);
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

/** Jumps to one review in the inbox from anywhere on the page. */
export function openReview(id: string) {
  setState({ tab: "inbox", filter: "all", outlet: "all", query: "", topic: undefined, selected: id, detailOpen: true }, false);
}

/** Opens the inbox on this week's reviews that complain about one theme. */
export function openTopic(topic: Topic) {
  setState({ tab: "inbox", filter: "all", query: "", topic, selected: undefined, detailOpen: false }, false);
}

/** Ticks a report action off (or on again). Kept with the rest of the demo state. */
export function toggleDone(key: string) {
  setState((s) => ({ done: s.done.includes(key) ? s.done.filter((item) => item !== key) : [...s.done, key].slice(-30) }));
}

export type { Status };
