"use client";

import { useMemo, useState } from "react";
import { ago, dict } from "@/lib/i18n";
import { route } from "@/lib/pipeline";
import { DAY } from "@/lib/seed";
import { openReview, updateSettings, useStore } from "@/lib/store";
import type { Activity, Lang, Settings, Tone } from "@/lib/types";
import { Icon, Star, toApp, useNow } from "./bits";
import type { IconName } from "./bits";
import { Routes } from "./Routes";

const WINDOW_DAYS = 35;

function Toggle({ on, onChange, label }: { on: boolean; onChange: (value: boolean) => void; label: string }) {
  return (
    <button className={`toggle ${on ? "on" : ""}`} role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}>
      <span />
    </button>
  );
}

const LOG_ICON: Record<Activity["kind"], IconName> = { new: "pin", drafted: "pen", published: "check", approval: "pen", escalated: "shield", alert: "wa", bulk: "check", undone: "undo" };

export function Autopilot({ lang }: { lang: Lang }) {
  const t = dict[lang];
  const settings = useStore((s) => s.settings);
  const reviews = useStore((s) => s.reviews);
  const activity = useStore((s) => s.activity);
  const now = useNow(30_000);
  const [word, setWord] = useState("");
  const [wordError, setWordError] = useState("");

  // how the last 5 weeks would have been routed under the current rules
  const recent = useMemo(() => reviews.filter((review) => review.at > now - WINDOW_DAYS * DAY), [reviews, now]);
  const counts = useMemo(() => {
    const out = { escalated: 0, scheduled: 0, approval: 0 };
    for (const review of recent) out[route(review, settings)]++;
    return out;
  }, [recent, settings]);

  // before the visitor does anything, show what Sahut did lately
  const log = useMemo(() => {
    if (activity.length >= 8) return activity.slice(0, 8);
    const derived: Activity[] = reviews
      .filter((review) => review.reply && review.reply.by !== "manual" && review.reply.at <= now)
      .sort((a, b) => b.reply!.at - a.reply!.at)
      .slice(0, 8 - activity.length)
      .map((review) => ({ id: `d-${review.id}`, at: review.reply!.at, kind: "published" as const, reviewId: review.id }));
    return [...activity, ...derived].slice(0, 8);
  }, [activity, reviews, now]);

  const set = (patch: Partial<Settings>) => updateSettings(patch);
  const addWord = () => {
    const clean = word.trim().toLowerCase().slice(0, 30);
    if (clean.length < 3) {
      setWordError(t.aWatchShort);
      return;
    }
    if (settings.watchWords.includes(clean)) {
      setWordError(t.aWatchDup);
      return;
    }
    if (settings.watchWords.length >= 12) {
      setWordError(t.aWatchFull);
      return;
    }
    set({ watchWords: [...settings.watchWords, clean] });
    setWord("");
    setWordError("");
  };
  const open = (id: string) => {
    openReview(id);
    toApp();
  };

  return (
    <div className="autopilot">
      <section className="panel rules">
        <h5>{t.aTitle}</h5>
        <p className="panel-sub">{t.aLead}</p>
        <div className="rule rule-main">
          <div>
            <strong>{t.aOn}</strong>
            <small>{t.aOnSub}</small>
          </div>
          <Toggle on={settings.autopilot} onChange={(autopilot) => set({ autopilot })} label={t.aOn} />
        </div>
        <div className={`rule ${settings.autopilot ? "" : "dim"}`}>
          <div>
            <strong>{t.aMin}</strong>
            <small>{t.aMinSub}</small>
          </div>
          <div className="seg" role="radiogroup" aria-label={t.aMin}>
            {([3, 4, 5] as const).map((n) => (
              <button key={n} role="radio" className={settings.autoMinStars === n ? "on" : ""} aria-checked={settings.autoMinStars === n} aria-label={`${n}+`} onClick={() => set({ autoMinStars: n })} disabled={!settings.autopilot}>
                {n}
                <Star size={11} />
                {n < 5 ? "+" : ""}
              </button>
            ))}
          </div>
        </div>
        <div className={`rule ${settings.autopilot ? "" : "dim"}`}>
          <div>
            <strong>{t.aDelay}</strong>
            <small>{t.aDelaySub}</small>
          </div>
          <div className="seg" role="radiogroup" aria-label={t.aDelay}>
            {([0, 30, 300] as const).map((n) => (
              <button key={n} role="radio" className={settings.delaySeconds === n ? "on" : ""} aria-checked={settings.delaySeconds === n} onClick={() => set({ delaySeconds: n })} disabled={!settings.autopilot}>
                {t.delays[n]}
              </button>
            ))}
          </div>
        </div>
        <div className="rule">
          <div>
            <strong>{t.aTone}</strong>
            <small>{t.aToneSub}</small>
          </div>
          <div className="seg" role="radiogroup" aria-label={t.aTone}>
            {(["warm", "pro", "short"] as Tone[]).map((tone) => (
              <button key={tone} role="radio" className={settings.tone === tone ? "on" : ""} aria-checked={settings.tone === tone} onClick={() => set({ tone })}>
                {t.tones[tone]}
              </button>
            ))}
          </div>
        </div>
        <label className="rule">
          <div>
            <strong>{t.aSign}</strong>
            <small>{t.aSignSub}</small>
          </div>
          <input className="input" value={settings.signature} maxLength={60} onChange={(event) => set({ signature: event.target.value })} />
        </label>
        <div className="rule">
          <div>
            <strong>{t.aGesture}</strong>
            <small>{t.aGestureSub}</small>
          </div>
          <Toggle on={settings.offerGesture} onChange={(offerGesture) => set({ offerGesture })} label={t.aGesture} />
        </div>
        <div className="rule">
          <div>
            <strong>{t.aWa}</strong>
            <small>{t.aWaSub}</small>
          </div>
          <Toggle on={settings.waAlert} onChange={(waAlert) => set({ waAlert })} label={t.aWa} />
        </div>
        <div className="rule col">
          <div>
            <strong>{t.aWatch}</strong>
            <small>{t.aWatchSub}</small>
          </div>
          <div className="words">
            {settings.watchWords.map((w) => (
              <span className="word" key={w}>
                {w}
                <button aria-label={t.aWatchRemove(w)} onClick={() => set({ watchWords: settings.watchWords.filter((x) => x !== w) })}>
                  <Icon name="x" size={11} />
                </button>
              </span>
            ))}
            <form
              className="word-add"
              onSubmit={(event) => {
                event.preventDefault();
                addWord();
              }}
            >
              <input
                className="input input-sm"
                value={word}
                placeholder={t.aWatchAdd}
                aria-label={t.aWatchAdd}
                maxLength={30}
                onChange={(event) => {
                  setWord(event.target.value);
                  setWordError("");
                }}
              />
              <button className="btn btn-line btn-sm btn-icon" type="submit" aria-label={t.aWatchAdd}>
                <Icon name="plus" size={14} />
              </button>
            </form>
          </div>
          {wordError ? <p className="form-error">{wordError}</p> : null}
        </div>
      </section>

      <div className="autopilot-side">
        <section className="panel">
          <h5>{t.aFlow}</h5>
          <p className="panel-sub">{t.aFlowSub(recent.length)}</p>
          <Routes lang={lang} counts={counts} settings={settings} />
        </section>
        <section className="panel">
          <h5>{t.aLog}</h5>
          <ul className="log">
            {log.length === 0 ? <li className="muted">{t.aLogEmpty}</li> : null}
            {log.map((item) => {
              const author = item.reviewId ? reviews.find((review) => review.id === item.reviewId)?.author : undefined;
              return (
                <li key={item.id}>
                  <span className={`log-dot log-${item.kind}`}>
                    <Icon name={LOG_ICON[item.kind]} size={12} />
                  </span>
                  <span className="log-text">
                    {logText(item, t)}
                    {author ? (
                      <button className="link" onClick={() => open(item.reviewId!)}>
                        {author}
                      </button>
                    ) : null}
                  </span>
                  <span className="log-time">{ago(item.at, now, lang)}</span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}

function logText(item: Activity, t: (typeof dict)["id"]) {
  switch (item.kind) {
    case "new":
      return t.logNew;
    case "drafted":
      return t.logDrafted;
    case "published":
      return t.logPublished;
    case "approval":
      return t.logApproval;
    case "escalated":
      return t.logEscalated;
    case "alert":
      return t.logAlert;
    case "bulk":
      return t.logBulk(item.count ?? 0);
    case "undone":
      return item.count ? t.logUndoneBulk(item.count) : t.logUndone;
  }
}
