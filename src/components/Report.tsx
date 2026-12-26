"use client";

import { useMemo, useState } from "react";
import { outletById, outlets, topicLabel } from "@/data/business";
import { ago, dict, shortDate } from "@/lib/i18n";
import { minutesLabel, quickReport, reportMessage } from "@/lib/report";
import type { ReportFacts } from "@/lib/report";
import { DAY, WEEK } from "@/lib/seed";
import { eras, quotes, riskCounts, themes, topDish, weekly } from "@/lib/stats";
import type { WeekStats } from "@/lib/stats";
import { aiRewriteReport, openTopic, toggleDone, useStore } from "@/lib/store";
import type { Lang, Review, Settings, Topic } from "@/lib/types";
import { Icon, Star, Stars, toApp, useCopy, useNow } from "./bits";

/** Chart inks on paper: answered, the quiet comparison, this week's complaints, the rating line. */
const C = { answered: "#1f8a5b", context: "#cfc7b4", now: "#e0762a", line: "#11203a", dot: "#f2a900" };

const dec = (value: number | null | undefined, lang: Lang, digits = 1) => (value === null || value === undefined ? "–" : value.toFixed(digits).replace(".", lang === "id" ? "," : "."));

export function buildFacts(weeks: WeekStats[], reviews: Review[], settings: Settings, now: number): ReportFacts {
  const [w0, w1] = weeks as [WeekStats, WeekStats];
  const th = themes(weeks);
  const topThemes = th.filter((theme) => theme.now > 0).slice(0, 3);
  const quoteList = topThemes.flatMap((theme) => quotes(reviews, theme.topic, settings, now, 2).map((q) => ({ topic: theme.topic, text: q.snippet })));
  const praiseEntries = (Object.entries(w0.praise) as [Topic, number][]).sort((a, b) => b[1] - a[1]);
  return {
    count: w0.count,
    prevCount: w1.count,
    avg: w0.avg,
    prevAvg: w1.avg,
    replied: w0.replied,
    medianMin: w0.medianReplyMin,
    themes: th,
    quotes: quoteList,
    praiseTop: praiseEntries[0]?.[1] ? praiseEntries[0][0] : undefined,
    praiseCount: praiseEntries[0]?.[1] ?? 0,
    dish: topDish(reviews, settings, now - WEEK),
    risks: riskCounts(reviews, settings, now - WEEK),
    outlets: outlets.map((outlet) => ({ id: outlet.id, avg: w0.byOutlet[outlet.id].avg, prevAvg: w1.byOutlet[outlet.id].avg, count: w0.byOutlet[outlet.id].count })),
  };
}

/** Up, down or flat, drawn so it never depends on a font having the glyph. */
function Delta({ value, lang, digits = 1, neutral = false }: { value: number | null; lang: Lang; digits?: number; neutral?: boolean }) {
  const t = dict[lang];
  if (value === null) return <span className="delta" />;
  const edge = digits === 0 ? 0.5 : 0.05;
  const dir = value >= edge ? "up" : value <= -edge ? "down" : "flat";
  if (dir === "flat") return <span className="delta">{t.flat}</span>;
  return (
    <span className={`delta ${neutral ? "" : dir === "up" ? "good" : "bad"}`}>
      <svg width="9" height="9" viewBox="0 0 10 10" aria-hidden>
        {dir === "up" ? <path d="M5 1.5l4 7H1z" /> : <path d="M5 8.5l4-7H1z" />}
      </svg>
      {dec(Math.abs(value), lang, digits)} {t.vsLast}
    </span>
  );
}

export function Report({ lang }: { lang: Lang }) {
  const t = dict[lang];
  const reviews = useStore((s) => s.reviews);
  const settings = useStore((s) => s.settings);
  const created = useStore((s) => s.created);
  const ai = useStore((s) => s.ai);
  const aiReport = useStore((s) => s.report[lang]);
  const pending = useStore((s) => s.reportPending);
  const done = useStore((s) => s.done);
  const now = useNow(60_000);
  const [copied, copy] = useCopy();

  const weeks = useMemo(() => weekly(reviews, now, settings), [reviews, now, settings]);
  const facts = useMemo(() => buildFacts(weeks, reviews, settings, now), [weeks, reviews, settings, now]);
  const quick = useMemo(() => quickReport(facts, lang), [facts, lang]);
  const report = aiReport || quick;
  const era = useMemo(() => eras(reviews, created), [reviews, created]);
  const [w0, w1] = weeks as [WeekStats, WeekStats];
  const range = t.rRange(shortDate(now - WEEK + DAY, lang), shortDate(now, lang));
  const url = typeof window !== "undefined" ? window.location.origin : "";
  const message = reportMessage(report, facts, range, url);
  const delta = (a: number | null, b: number | null) => (a === null || b === null ? null : a - b);
  const ticked = report.actions.filter((_, index) => done.includes(`act-${index}`)).length;

  return (
    <div className="report">
      <header className="report-head">
        <div>
          <h3>{t.rTitle}</h3>
          <p>
            <span className="report-range">{range}</span>
            <span className="report-sent">
              <Icon name="wa" size={13} /> {t.rSent}
            </span>
          </p>
        </div>
        <button className="btn btn-line btn-sm" disabled={pending || ai !== true} title={ai === false ? t.aiOffTip : ""} onClick={() => void aiRewriteReport(facts, lang)}>
          <Icon name="spark" size={15} /> {pending ? t.rWriting : t.rRewrite}
        </button>
      </header>

      <div className="kpis">
        <div className="kpi">
          <span className="kpi-label">{t.kRating}</span>
          <strong className="kpi-value">
            {dec(w0.avg, lang)} <Star size={18} />
          </strong>
          <Delta value={delta(w0.avg, w1.avg)} lang={lang} />
        </div>
        <div className="kpi">
          <span className="kpi-label">{t.kNew}</span>
          <strong className="kpi-value">{w0.count}</strong>
          <Delta value={w0.count - w1.count} lang={lang} digits={0} neutral />
        </div>
        <div className="kpi">
          <span className="kpi-label">{t.kReplied}</span>
          <strong className="kpi-value">{w0.count ? Math.round((w0.replied / w0.count) * 100) : 100}%</strong>
          <span className="delta">{t.kRepliedSub(w0.replied, w0.count)}</span>
        </div>
        <div className="kpi">
          <span className="kpi-label">{t.kMedian}</span>
          <strong className="kpi-value">{minutesLabel(w0.medianReplyMin, lang)}</strong>
          <span className="delta">
            {t.before} Sahut: {minutesLabel(era.before.medianMin, lang)}
          </span>
        </div>
      </div>

      <div className="report-main">
        <article className={`brief ${pending ? "is-pending" : ""}`}>
          <div className="brief-top">
            <span className="label">{t.rHeadlineLabel}</span>
            <span className={`mode ${report.mode === "ai" ? "mode-ai" : ""}`} title={report.model || ""}>
              {report.mode === "ai" ? (
                <>
                  <Icon name="spark" size={12} /> AI
                </>
              ) : (
                t.modeQuick
              )}
            </span>
          </div>
          <h4 className="brief-headline">{report.headline}</h4>
          <p className="brief-text">{report.summary}</p>
          <div className="todo-head">
            <h5>{t.rActions}</h5>
            <span className={`todo-count ${ticked === report.actions.length ? "all" : ""}`}>{t.rDone(ticked, report.actions.length)}</span>
          </div>
          <ol className="todo">
            {report.actions.map((action, index) => {
              const key = `act-${index}`;
              const on = done.includes(key);
              return (
                <li key={index} className={on ? "is-done" : ""}>
                  <button className="todo-check" role="checkbox" aria-checked={on} aria-label={`${on ? t.rUntick : t.rTick}: ${action.title}`} onClick={() => toggleDone(key)}>
                    {on ? <Icon name="check" size={14} /> : <span>{index + 1}</span>}
                  </button>
                  <div>
                    <strong>{action.title}</strong>
                    <p>{action.detail}</p>
                  </div>
                </li>
              );
            })}
          </ol>
          {report.praise ? (
            <p className="brief-praise">
              <Icon name="check" size={14} /> {report.praise}
            </p>
          ) : null}
        </article>

        <article className="panel">
          <h5>{t.rThemes}</h5>
          <p className="panel-sub">{t.rThemesSub}</p>
          <ThemeBars weeks={weeks} reviews={reviews} settings={settings} now={now} lang={lang} />
        </article>
      </div>

      <div className="report-more">
        <article className="panel">
          <h5>{t.rTrend}</h5>
          <p className="panel-sub">{t.rTrendSub}</p>
          <VolumeChart weeks={weeks} lang={lang} sahutWeeks={Math.floor((now - era.start) / WEEK)} />
          <RatingChart weeks={weeks} lang={lang} />
        </article>
        <article className="panel">
          <h5>{t.rOutlets}</h5>
          <p className="panel-sub">{t.rOutletsSub}</p>
          <div className="outlets">
            {outlets.map((outlet) => {
              const series = [...weeks].reverse().map((week) => week.byOutlet[outlet.id].avg);
              const cur = w0.byOutlet[outlet.id];
              const top = (Object.entries(cur.complaints) as [Topic, number][]).sort((a, b) => b[1] - a[1])[0];
              return (
                <div className="outlet-card" key={outlet.id}>
                  <div className="outlet-top">
                    <strong>{outlet.short}</strong>
                    <span className="outlet-avg">
                      {dec(cur.avg, lang)} <Stars value={cur.avg ?? 0} size={12} />
                    </span>
                  </div>
                  <Spark values={series} />
                  <div className="outlet-foot">
                    <Delta value={delta(cur.avg, w1.byOutlet[outlet.id].avg)} lang={lang} />
                    {top && top[1] ? (
                      <button className="outlet-issue" onClick={() => openTopic(top[0])} title={t.rSeeInbox}>
                        {topicLabel[top[0]][lang]} · {top[1]}×
                      </button>
                    ) : (
                      <span className="outlet-calm">{t.rCalm}</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </article>
        <article className="panel wa-panel">
          <h5>{t.rWa}</h5>
          <p className="panel-sub">{t.rWaSub}</p>
          <div className="wa-chat">
            <div className="wa-bar">
              <span className="wa-dp" aria-hidden>
                S
              </span>
              <div>
                <strong>Sahut</strong>
                <small>{t.waOnline}</small>
              </div>
            </div>
            <div className="wa-scroll" tabIndex={0}>
              <span className="wa-day">{t.waTime}</span>
              <div className="wa-bubble">
                <WaText text={message} />
                <span className="wa-stamp">07.00</span>
              </div>
            </div>
          </div>
          <div className="wa-actions">
            <a className="btn btn-wa btn-sm" href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer">
              <Icon name="wa" size={15} /> {t.rWaSend}
            </a>
            <button className="btn btn-line btn-sm" onClick={() => copy(message)}>
              <Icon name={copied ? "check" : "copy"} size={15} /> {copied ? t.copied : t.copy}
            </button>
          </div>
        </article>
      </div>
    </div>
  );
}

/** WhatsApp-style *bold* rendering for the preview bubble. */
function WaText({ text }: { text: string }) {
  return (
    <>
      {text.split("\n").map((line, index) => (
        <span key={index} className="wa-line">
          {line.split(/(\*[^*]+\*)/g).map((part, i) => (part.startsWith("*") && part.endsWith("*") && part.length > 2 ? <b key={i}>{part.slice(1, -1)}</b> : <span key={i}>{part}</span>))}
          {"\n"}
        </span>
      ))}
    </>
  );
}

/** Complaint themes as bars. A row opens what guests actually wrote, and jumps to those reviews. */
function ThemeBars({ weeks, reviews, settings, now, lang }: { weeks: WeekStats[]; reviews: Review[]; settings: Settings; now: number; lang: Lang }) {
  const t = dict[lang];
  const rows = themes(weeks).slice(0, 6);
  const max = Math.max(1, ...rows.flatMap((row) => [row.now, row.prev]));
  const first = rows.find((row) => row.now > 0)?.topic;
  const [open, setOpen] = useState<Topic | null | undefined>(undefined);
  const shown = open === undefined ? first : open;
  const voices = useMemo(() => (shown ? quotes(reviews, shown, settings, now, 3) : []), [reviews, shown, settings, now]);
  const go = (topic: Topic) => {
    openTopic(topic);
    toApp();
  };
  if (!rows.length) return <p className="panel-empty">{t.rNoThemes}</p>;
  return (
    <div className="themes">
      <div className="legend">
        <span>
          <i style={{ background: C.now }} /> {t.rThisWeek}
        </span>
        <span>
          <i style={{ background: C.context }} /> {t.rLastWeek}
        </span>
      </div>
      {rows.map((row) => {
        const diff = row.now - row.prev;
        const on = shown === row.topic;
        return (
          <div className={`theme ${on ? "open" : ""}`} key={row.topic}>
            <button className="theme-row" aria-expanded={on} disabled={!row.now} onClick={() => setOpen(on ? null : row.topic)} aria-label={`${topicLabel[row.topic][lang]}: ${row.now} ${t.rThisWeek}, ${row.prev} ${t.rLastWeek}`}>
              <span className="theme-label">
                {topicLabel[row.topic][lang]}
                {row.outlet ? <small>{outletById(row.outlet).short}</small> : null}
              </span>
              <span className="theme-bars">
                <span className="bar" style={{ width: `${(row.now / max) * 100}%`, background: C.now }} />
                {row.prev ? <span className="bar thin" style={{ width: `${(row.prev / max) * 100}%`, background: C.context }} /> : <span className="bar thin none" />}
              </span>
              <span className="theme-n">
                <b>{row.now}</b>
                <em className={diff > 0 ? "worse" : diff < 0 ? "better" : ""}>{diff > 0 ? `+${diff}` : diff < 0 ? `${diff}` : "0"}</em>
              </span>
              {row.now ? <Icon name="chevron" size={14} className="theme-chev" /> : <span className="theme-chev" />}
            </button>
            {on && voices.length ? (
              <div className="theme-voices">
                <span className="label">{t.rVoices}</span>
                {voices.map((voice) => (
                  <blockquote key={voice.review.id}>
                    “{voice.snippet}”
                    <cite>
                      {voice.review.author} · {outletById(voice.review.outlet).short} · {ago(voice.review.at, now, lang)}
                    </cite>
                  </blockquote>
                ))}
                <button className="btn btn-line btn-sm" onClick={() => go(row.topic)}>
                  <Icon name="inbox" size={14} /> {t.rSeeAll(row.now)}
                </button>
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

const W = 440;
const PAD = { l: 28, r: 8, t: 16, b: 22 };

function VolumeChart({ weeks, lang, sahutWeeks }: { weeks: WeekStats[]; lang: Lang; sahutWeeks: number }) {
  const t = dict[lang];
  const H = 172;
  const data = [...weeks].reverse();
  const max = Math.max(5, ...data.map((week) => week.count));
  const top = Math.ceil(max / 5) * 5;
  const iw = W - PAD.l - PAD.r;
  const ih = H - PAD.t - PAD.b;
  const bw = iw / data.length;
  const y = (value: number) => PAD.t + ih - (value / top) * ih;
  const [hover, setHover] = useState<number | null>(null);
  // index (oldest first) of the first week fully with Sahut
  const markerIndex = data.length - sahutWeeks;
  return (
    <div className="chart" onMouseLeave={() => setHover(null)}>
      <div className="legend">
        <span>
          <i style={{ background: C.answered }} /> {t.rReplied}
        </span>
        <span>
          <i style={{ background: C.context }} /> {t.rUnreplied}
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t.rTrendSub}>
        {[0, top / 2, top].map((tick) => (
          <g key={tick}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(tick)} y2={y(tick)} className="grid" />
            <text x={PAD.l - 6} y={y(tick) + 3} className="axis" textAnchor="end">
              {tick}
            </text>
          </g>
        ))}
        {markerIndex > 0 && markerIndex < data.length ? (
          <g>
            <line x1={PAD.l + markerIndex * bw} x2={PAD.l + markerIndex * bw} y1={PAD.t - 6} y2={PAD.t + ih} className="marker" />
            <text x={PAD.l + markerIndex * bw + 5} y={PAD.t - 1} className="marker-text">
              {t.rSahutOn}
            </text>
          </g>
        ) : null}
        {data.map((week, index) => {
          const x = PAD.l + index * bw + bw * 0.2;
          const w = bw * 0.6;
          const unreplied = week.count - week.replied;
          const yR = y(week.replied);
          const yTop = y(week.count);
          return (
            <g key={week.week} onMouseEnter={() => setHover(index)} onClick={() => setHover(index)} className={hover === index ? "hover" : ""}>
              <rect x={PAD.l + index * bw} y={PAD.t} width={bw} height={ih} fill="transparent" />
              {week.replied ? <path d={roundTop(x, yR, w, PAD.t + ih - yR, unreplied ? 0 : 4)} fill={C.answered} /> : null}
              {unreplied ? <path d={roundTop(x, yTop, w, Math.max(0, yR - yTop - (week.replied ? 2 : 0)), 4)} fill={C.context} /> : null}
              <text x={x + w / 2} y={H - 6} className="axis" textAnchor="middle">
                {index === data.length - 1 ? t.weekNow : `-${data.length - 1 - index}`}
              </text>
            </g>
          );
        })}
      </svg>
      {hover !== null ? (
        <div className="chart-tip" style={{ left: `${Math.min(84, Math.max(16, ((PAD.l + (hover + 0.5) * bw) / W) * 100))}%` }}>
          <b>{t.weeksAgo(data[hover]!.week)}</b>
          <span>
            {t.rReplied}: {data[hover]!.replied}
          </span>
          <span>
            {t.rUnreplied}: {data[hover]!.count - data[hover]!.replied}
          </span>
        </div>
      ) : null}
    </div>
  );
}

function RatingChart({ weeks, lang }: { weeks: WeekStats[]; lang: Lang }) {
  const t = dict[lang];
  const H = 118;
  const data = [...weeks].reverse();
  const iw = W - PAD.l - PAD.r;
  const ih = H - PAD.t - PAD.b;
  const lo = 3;
  const hi = 5;
  const x = (index: number) => PAD.l + (index + 0.5) * (iw / data.length);
  const y = (value: number) => PAD.t + ih - ((value - lo) / (hi - lo)) * ih;
  const points = data.map((week, index) => (week.avg === null ? null : ([x(index), y(Math.max(lo, week.avg))] as const)));
  const path = points.filter(Boolean).map((point, index) => `${index ? "L" : "M"}${point![0].toFixed(1)},${point![1].toFixed(1)}`).join(" ");
  const [hover, setHover] = useState<number | null>(null);
  return (
    <div className="chart" onMouseLeave={() => setHover(null)}>
      <div className="legend">
        <span>
          <i className="line" style={{ background: C.line }} /> {t.rAvg}
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t.rAvg}>
        {[3, 4, 5].map((tick) => (
          <g key={tick}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(tick)} y2={y(tick)} className="grid" />
            <text x={PAD.l - 6} y={y(tick) + 3} className="axis" textAnchor="end">
              {tick}
            </text>
          </g>
        ))}
        <path d={path} fill="none" stroke={C.line} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {points.map((point, index) =>
          point ? (
            <g key={index} onMouseEnter={() => setHover(index)} onClick={() => setHover(index)}>
              <rect x={point[0] - iw / data.length / 2} y={PAD.t} width={iw / data.length} height={ih} fill="transparent" />
              <circle cx={point[0]} cy={point[1]} r={hover === index ? 5.5 : 4} fill={C.dot} stroke={C.line} strokeWidth="1.6" />
            </g>
          ) : null,
        )}
      </svg>
      {hover !== null && data[hover]?.avg != null ? (
        <div className="chart-tip" style={{ left: `${Math.min(84, Math.max(16, (x(hover) / W) * 100))}%` }}>
          <b>{t.weeksAgo(data[hover]!.week)}</b>
          <span>
            {t.rAvg}: {dec(data[hover]!.avg, lang, 2)}
          </span>
          <span>{t.reviewsCount(data[hover]!.count)}</span>
        </div>
      ) : null}
    </div>
  );
}

function roundTop(x: number, y: number, w: number, h: number, r: number) {
  if (h <= 0) return "";
  const rr = Math.min(r, h, w / 2);
  return `M${x},${y + h} L${x},${y + rr} Q${x},${y} ${x + rr},${y} L${x + w - rr},${y} Q${x + w},${y} ${x + w},${y + rr} L${x + w},${y + h} Z`;
}

function Spark({ values }: { values: (number | null)[] }) {
  const w = 160;
  const h = 34;
  const lo = 3;
  const hi = 5;
  const pts = values.map((value, index) => (value === null ? null : [(index / (values.length - 1)) * (w - 8) + 4, h - 4 - ((Math.max(lo, value) - lo) / (hi - lo)) * (h - 8)]));
  const d = pts.filter(Boolean).map((p, i) => `${i ? "L" : "M"}${p![0]!.toFixed(1)},${p![1]!.toFixed(1)}`).join(" ");
  const last = pts.filter(Boolean).at(-1);
  return (
    <svg className="spark" viewBox={`0 0 ${w} ${h}`} aria-hidden>
      <path d={d} fill="none" stroke={C.line} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      {last ? <circle cx={last[0]} cy={last[1]} r="3" fill={C.dot} stroke={C.line} strokeWidth="1.2" /> : null}
    </svg>
  );
}
