"use client";

import { useMemo, useState } from "react";
import { outletById, outlets, topicLabel } from "@/data/business";
import { dict, shortDate } from "@/lib/i18n";
import { minutesLabel, quickReport, reportMessage } from "@/lib/report";
import type { ReportFacts } from "@/lib/report";
import { DAY, WEEK } from "@/lib/seed";
import { eras, quotes, riskCounts, themes, topDish, weekly } from "@/lib/stats";
import type { WeekStats } from "@/lib/stats";
import { aiRewriteReport, useStore } from "@/lib/store";
import type { Lang, Review, Settings, Topic } from "@/lib/types";
import { Icon, Stars, useNow } from "./bits";

const C = { answered: "#26b57c", context: "#5d667c", now: "#d4851d", line: "#f0a53a" };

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

export function Report({ lang }: { lang: Lang }) {
  const t = dict[lang];
  const reviews = useStore((s) => s.reviews);
  const settings = useStore((s) => s.settings);
  const created = useStore((s) => s.created);
  const ai = useStore((s) => s.ai);
  const aiReport = useStore((s) => s.report[lang]);
  const pending = useStore((s) => s.reportPending);
  const now = useNow(60_000);

  const weeks = useMemo(() => weekly(reviews, now, settings), [reviews, now, settings]);
  const facts = useMemo(() => buildFacts(weeks, reviews, settings, now), [weeks, reviews, settings, now]);
  const quick = useMemo(() => quickReport(facts, lang), [facts, lang]);
  const report = aiReport || quick;
  const era = useMemo(() => eras(reviews, created), [reviews, created]);
  const [w0, w1] = weeks as [WeekStats, WeekStats];
  const range = t.rRange(shortDate(now - WEEK + DAY, lang), shortDate(now, lang));
  const url = typeof window !== "undefined" ? window.location.origin : "";
  const message = reportMessage(report, facts, range, url);
  const topTheme = facts.themes.find((theme) => theme.now > 0);
  const voices = topTheme ? facts.quotes.filter((q) => q.topic === topTheme.topic).slice(0, 2) : [];

  const delta = (a: number | null, b: number | null) => (a === null || b === null ? null : a - b);
  const kpis = [
    { label: t.kRating, value: `${dec(w0.avg, lang)}★`, d: delta(w0.avg, w1.avg), digits: 1 },
    { label: t.kNew, value: String(w0.count), d: w0.count - w1.count, digits: 0 },
    { label: t.kReplied, value: `${w0.count ? Math.round((w0.replied / w0.count) * 100) : 100}%`, sub: `${w0.replied}/${w0.count}` },
    { label: t.kMedian, value: minutesLabel(w0.medianReplyMin, lang), sub: `${t.before}: ${minutesLabel(era.before.medianMin, lang)}` },
  ];

  return (
    <div className="report">
      <header className="report-head">
        <div>
          <h3>{t.rTitle}</h3>
          <p>
            {range} · <Icon name="wa" size={13} /> {t.rSent}
          </p>
        </div>
        <button className="btn btn-violet btn-sm" disabled={pending || ai === false} title={ai === false ? t.aiOffTip : ""} onClick={() => void aiRewriteReport(facts, lang)}>
          <Icon name="spark" size={15} /> {pending ? t.rWriting : t.rRewrite}
        </button>
      </header>

      <div className="kpis">
        {kpis.map((kpi) => (
          <div className="kpi" key={kpi.label}>
            <span className="kpi-label">{kpi.label}</span>
            <strong className="kpi-value">{kpi.value}</strong>
            {"d" in kpi && kpi.d !== null && kpi.d !== undefined ? (
              <span className={`kpi-delta ${kpi.d >= 0.05 ? "up" : kpi.d <= -0.05 ? "down" : ""}`}>
                {kpi.d >= 0.05 ? "▲" : kpi.d <= -0.05 ? "▼" : "•"} {dec(Math.abs(kpi.d), lang, kpi.digits)} {t.vsLast}
              </span>
            ) : (
              <span className="kpi-delta">{kpi.sub}</span>
            )}
          </div>
        ))}
      </div>

      <div className="report-grid">
        <article className={`summary-card ${pending ? "is-pending" : ""}`}>
          <div className="summary-top">
            <span className="eyebrow-sm">{t.rHeadlineLabel}</span>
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
          <h4 className="summary-headline">{report.headline}</h4>
          <p className="summary-text">{report.summary}</p>
          <h5>{t.rActions}</h5>
          <ol className="actions">
            {report.actions.map((action, index) => (
              <li key={index}>
                <span className="action-n">{index + 1}</span>
                <div>
                  <strong>{action.title}</strong>
                  <p>{action.detail}</p>
                </div>
              </li>
            ))}
          </ol>
          {report.praise ? (
            <p className="praise">
              <Icon name="spark" size={14} /> {report.praise}
            </p>
          ) : null}
        </article>

        <article className="card">
          <h5>{t.rThemes}</h5>
          <p className="card-sub">{t.rThemesSub}</p>
          <ThemeBars weeks={weeks} lang={lang} />
          {voices.length ? (
            <div className="voices">
              <span className="eyebrow-sm">
                {t.rVoices} · {topicLabel[topTheme!.topic][lang]}
              </span>
              {voices.map((voice, index) => (
                <blockquote key={index}>“{voice.text}”</blockquote>
              ))}
            </div>
          ) : null}
        </article>
      </div>

      <div className="report-grid three">
        <article className="card">
          <h5>{t.rTrend}</h5>
          <p className="card-sub">{t.rTrendSub}</p>
          <VolumeChart weeks={weeks} lang={lang} sahutWeeks={Math.floor((now - era.start) / WEEK)} />
          <RatingChart weeks={weeks} lang={lang} />
        </article>
        <article className="card">
          <h5>{t.rOutlets}</h5>
          <div className="outlets">
            {outlets.map((outlet) => {
              const series = [...weeks].reverse().map((week) => week.byOutlet[outlet.id].avg);
              const cur = w0.byOutlet[outlet.id];
              const d = delta(cur.avg, w1.byOutlet[outlet.id].avg);
              const top = (Object.entries(cur.complaints) as [Topic, number][]).sort((a, b) => b[1] - a[1])[0];
              return (
                <div className="outlet-card" key={outlet.id}>
                  <div className="outlet-top">
                    <strong>{outlet.short}</strong>
                    <span className="outlet-avg">
                      {dec(cur.avg, lang)} <Stars value={cur.avg ?? 0} size={11} />
                    </span>
                  </div>
                  <Spark values={series} />
                  <span className={`kpi-delta ${d !== null && d > 0.04 ? "up" : d !== null && d < -0.04 ? "down" : ""}`}>
                    {d === null ? "" : `${d > 0.04 ? "▲" : d < -0.04 ? "▼" : "•"} ${dec(Math.abs(d), lang)} ${t.vsLast}`}
                  </span>
                  {top && top[1] ? (
                    <span className="outlet-issue">
                      <Icon name="x" size={11} /> {topicLabel[top[0]][lang]} · {top[1]}×
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
        </article>
        <article className="card wa-card">
          <h5>{t.rWa}</h5>
          <div className="wa-phone">
            <div className="wa-bar">
              <span className="wa-dp">
                <Icon name="wa" size={14} />
              </span>
              <div>
                <strong>Sahut</strong>
                <small>{t.waTime}</small>
              </div>
            </div>
            <div className="wa-bubble">
              <WaText text={message} />
            </div>
          </div>
          <a className="btn btn-green btn-sm" href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer">
            <Icon name="wa" size={15} /> {t.rWaSend}
          </a>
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

function ThemeBars({ weeks, lang }: { weeks: WeekStats[]; lang: Lang }) {
  const t = dict[lang];
  const rows = themes(weeks).slice(0, 6);
  const max = Math.max(1, ...rows.flatMap((row) => [row.now, row.prev]));
  const [hover, setHover] = useState<number | null>(null);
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
      {rows.map((row, index) => {
        const diff = row.now - row.prev;
        return (
          <div className={`theme-row ${hover === index ? "hover" : ""}`} key={row.topic} onMouseEnter={() => setHover(index)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(index)} onBlur={() => setHover(null)} tabIndex={0} aria-label={`${topicLabel[row.topic][lang]}: ${row.now} ${t.rThisWeek}, ${row.prev} ${t.rLastWeek}`}>
            <span className="theme-label">
              {topicLabel[row.topic][lang]}
              {row.outlet ? <small>{outletById(row.outlet).short}</small> : null}
            </span>
            <span className="theme-bars">
              <span className="bar" style={{ width: `${(row.now / max) * 100}%`, background: C.now }}>
                <em>{row.now}</em>
              </span>
              <span className="bar thin" style={{ width: `${(row.prev / max) * 100}%`, background: C.context }} />
            </span>
            <span className={`theme-delta ${diff > 0 ? "up-bad" : diff < 0 ? "down-good" : ""}`}>{diff > 0 ? `+${diff}` : diff < 0 ? `${diff}` : "0"}</span>
            {hover === index ? (
              <span className="tip" role="tooltip">
                <b>{topicLabel[row.topic][lang]}</b> {t.rThisWeek}: {row.now} · {t.rLastWeek}: {row.prev}
              </span>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

const W = 440;
const PAD = { l: 28, r: 8, t: 14, b: 22 };

function VolumeChart({ weeks, lang, sahutWeeks }: { weeks: WeekStats[]; lang: Lang; sahutWeeks: number }) {
  const t = dict[lang];
  const H = 170;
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
    <div className="chart">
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
            <line x1={PAD.l + markerIndex * bw} x2={PAD.l + markerIndex * bw} y1={PAD.t - 4} y2={PAD.t + ih} className="marker" />
            <text x={PAD.l + markerIndex * bw + 4} y={PAD.t + 4} className="marker-text">
              {t.rSahutOn} →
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
            <g key={week.week} onMouseEnter={() => setHover(index)} onMouseLeave={() => setHover(null)} className={hover === index ? "hover" : ""}>
              <rect x={PAD.l + index * bw} y={PAD.t} width={bw} height={ih} fill="transparent" />
              {week.replied ? <path d={roundTop(x, yR, w, PAD.t + ih - yR, unreplied ? 0 : 4)} fill={C.answered} /> : null}
              {unreplied ? <path d={roundTop(x, yTop, w, Math.max(0, yR - yTop - (week.replied ? 2 : 0)), 4)} fill={C.context} /> : null}
              <text x={x + w / 2} y={H - 6} className="axis" textAnchor="middle">
                {index === data.length - 1 ? t.weeksAgo(0) : `-${data.length - 1 - index}`}
              </text>
            </g>
          );
        })}
      </svg>
      {hover !== null ? (
        <div className="chart-tip" style={{ left: `${((PAD.l + (hover + 0.5) * bw) / W) * 100}%` }}>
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
  const H = 120;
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
    <div className="chart">
      <div className="legend">
        <span>
          <i style={{ background: C.line }} /> {t.rAvg}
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
            <g key={index} onMouseEnter={() => setHover(index)} onMouseLeave={() => setHover(null)}>
              <rect x={point[0] - iw / data.length / 2} y={PAD.t} width={iw / data.length} height={ih} fill="transparent" />
              <circle cx={point[0]} cy={point[1]} r={hover === index ? 5 : 4} fill={C.line} stroke="var(--panel)" strokeWidth="2" />
            </g>
          ) : null,
        )}
      </svg>
      {hover !== null && data[hover]?.avg != null ? (
        <div className="chart-tip" style={{ left: `${(x(hover) / W) * 100}%` }}>
          <b>{t.weeksAgo(data[hover]!.week)}</b>
          <span>
            {dec(data[hover]!.avg, lang, 2)}★ · {data[hover]!.count}
          </span>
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
  const w = 120;
  const h = 30;
  const lo = 3;
  const hi = 5;
  const pts = values.map((value, index) => (value === null ? null : [(index / (values.length - 1)) * (w - 4) + 2, h - 3 - ((Math.max(lo, value) - lo) / (hi - lo)) * (h - 6)]));
  const d = pts.filter(Boolean).map((p, i) => `${i ? "L" : "M"}${p![0].toFixed(1)},${p![1].toFixed(1)}`).join(" ");
  const last = pts.filter(Boolean).at(-1);
  return (
    <svg className="spark" viewBox={`0 0 ${w} ${h}`} aria-hidden>
      <path d={d} fill="none" stroke={C.line} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {last ? <circle cx={last[0]} cy={last[1]} r="3" fill={C.line} /> : null}
    </svg>
  );
}
