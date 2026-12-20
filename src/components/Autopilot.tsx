"use client";

import { useMemo, useState } from "react";
import { ago, dict } from "@/lib/i18n";
import { route } from "@/lib/pipeline";
import { select, setState, updateSettings, useStore } from "@/lib/store";
import type { Activity, Lang, Settings, Tone } from "@/lib/types";
import { Icon, useNow } from "./bits";

function Toggle({ on, onChange, label }: { on: boolean; onChange: (value: boolean) => void; label: string }) {
  return (
    <button className={`toggle ${on ? "on" : ""}`} role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}>
      <span />
    </button>
  );
}

export function Autopilot({ lang }: { lang: Lang }) {
  const t = dict[lang];
  const settings = useStore((s) => s.settings);
  const reviews = useStore((s) => s.reviews);
  const activity = useStore((s) => s.activity);
  const now = useNow(30_000);
  const [word, setWord] = useState("");

  // how the last 5 weeks would have been routed under the current rules
  const routes = useMemo(() => {
    const counts = { escalated: 0, scheduled: 0, approval: 0 };
    for (const review of reviews.filter((r) => r.at > now - 35 * 86_400_000)) counts[route(review, settings)]++;
    return counts;
  }, [reviews, settings, now]);
  const total = routes.escalated + routes.scheduled + routes.approval || 1;
  const pct = (n: number) => `${Math.round((n / total) * 100)}%`;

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
    if (clean.length >= 3 && !settings.watchWords.includes(clean)) set({ watchWords: [...settings.watchWords, clean].slice(0, 12) });
    setWord("");
  };

  return (
    <div className="autopilot">
      <section className="card settings">
        <h5>{t.aTitle}</h5>
        <p className="card-sub">{t.aLead}</p>
        <div className="setting">
          <div>
            <strong>{t.aOn}</strong>
            <small>{t.aOnSub}</small>
          </div>
          <Toggle on={settings.autopilot} onChange={(autopilot) => set({ autopilot })} label={t.aOn} />
        </div>
        <div className={`setting ${settings.autopilot ? "" : "dim"}`}>
          <div>
            <strong>{t.aMin}</strong>
            <small>{t.aMinSub}</small>
          </div>
          <div className="seg">
            {([3, 4, 5] as const).map((n) => (
              <button key={n} className={settings.autoMinStars === n ? "on" : ""} aria-pressed={settings.autoMinStars === n} onClick={() => set({ autoMinStars: n })} disabled={!settings.autopilot}>
                {n}★+
              </button>
            ))}
          </div>
        </div>
        <div className={`setting ${settings.autopilot ? "" : "dim"}`}>
          <div>
            <strong>{t.aDelay}</strong>
            <small>{t.aDelaySub}</small>
          </div>
          <div className="seg">
            {([0, 30, 300] as const).map((n) => (
              <button key={n} className={settings.delaySeconds === n ? "on" : ""} aria-pressed={settings.delaySeconds === n} onClick={() => set({ delaySeconds: n })} disabled={!settings.autopilot}>
                {t.delays[n]}
              </button>
            ))}
          </div>
        </div>
        <div className="setting">
          <div>
            <strong>{t.aTone}</strong>
          </div>
          <div className="seg">
            {(["warm", "pro", "short"] as Tone[]).map((tone) => (
              <button key={tone} className={settings.tone === tone ? "on" : ""} aria-pressed={settings.tone === tone} onClick={() => set({ tone })}>
                {t.tones[tone]}
              </button>
            ))}
          </div>
        </div>
        <label className="setting">
          <div>
            <strong>{t.aSign}</strong>
          </div>
          <input className="input" value={settings.signature} maxLength={60} onChange={(event) => set({ signature: event.target.value })} />
        </label>
        <div className="setting">
          <div>
            <strong>{t.aGesture}</strong>
            <small>{t.aGestureSub}</small>
          </div>
          <Toggle on={settings.offerGesture} onChange={(offerGesture) => set({ offerGesture })} label={t.aGesture} />
        </div>
        <div className="setting">
          <div>
            <strong>{t.aWa}</strong>
            <small>{t.aWaSub}</small>
          </div>
          <Toggle on={settings.waAlert} onChange={(waAlert) => set({ waAlert })} label={t.aWa} />
        </div>
        <div className="setting col">
          <strong>{t.aWatch}</strong>
          <div className="words">
            {settings.watchWords.map((w) => (
              <span className="word" key={w}>
                {w}
                <button aria-label={`× ${w}`} onClick={() => set({ watchWords: settings.watchWords.filter((x) => x !== w) })}>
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
              <input className="input input-sm" value={word} placeholder={t.aWatchAdd} maxLength={30} onChange={(event) => setWord(event.target.value)} />
              <button className="btn btn-ghost btn-sm" type="submit" aria-label={t.aWatchAdd}>
                <Icon name="plus" size={14} />
              </button>
            </form>
          </div>
        </div>
      </section>

      <section className="card flow-card">
        <h5>{t.aFlow}</h5>
        <div className="flow">
          <div className="flow-node start">
            <Icon name="inbox" size={16} /> {t.flowIn}
          </div>
          <div className="flow-line" />
          <div className="flow-node">
            <Icon name="spark" size={16} /> {t.flowRead}
          </div>
          <div className="flow-line" />
          <div className="flow-split">
            <div className="flow-branch esc">
              <span className="flow-q">{t.flowRisk}</span>
              <div className="flow-node out">
                <Icon name="shield" size={16} /> {t.flowRiskYes}
              </div>
              <span className="flow-pct">{pct(routes.escalated)}</span>
            </div>
            <div className={`flow-branch auto ${settings.autopilot ? "" : "off"}`}>
              <span className="flow-q">{settings.autopilot ? t.flowGood(settings.autoMinStars) : t.flowOff}</span>
              <div className="flow-node out">
                <Icon name="bolt" size={16} /> {t.flowAuto}
              </div>
              <span className="flow-pct">{pct(routes.scheduled)}</span>
            </div>
            <div className="flow-branch appr">
              <span className="flow-q">{t.flowElse}</span>
              <div className="flow-node out">
                <Icon name="pen" size={16} /> {t.flowApproval}
              </div>
              <span className="flow-pct">{pct(routes.approval)}</span>
            </div>
          </div>
        </div>
        <h5 className="log-title">{t.aLog}</h5>
        <ul className="log">
          {log.length === 0 ? <li className="muted">—</li> : null}
          {log.map((item) => (
            <li key={item.id}>
              <span className={`log-dot log-${item.kind}`} />
              <span className="log-text">
                {logText(item, t)}
                {item.reviewId ? (
                  <button
                    className="link"
                    onClick={() => {
                      select(item.reviewId);
                      setState({ tab: "inbox", filter: "all" }, false);
                    }}
                  >
                    {reviews.find((r) => r.id === item.reviewId)?.author}
                  </button>
                ) : null}
              </span>
              <span className="log-time">{ago(item.at, now, lang)}</span>
            </li>
          ))}
        </ul>
      </section>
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
  }
}
