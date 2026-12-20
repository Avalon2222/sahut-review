"use client";

import { useEffect, useMemo, useState } from "react";
import { business, outlets, topicLabel } from "@/data/business";
import { seedReviews } from "@/data/reviews";
import { analyze } from "@/lib/analyze";
import { composeReply } from "@/lib/compose";
import { dict, STUDIO_URL } from "@/lib/i18n";
import { minutesLabel } from "@/lib/report";
import { DAY, seedState } from "@/lib/seed";
import { eras } from "@/lib/stats";
import { boot, dismiss, playDemo, reset, setState, stopDemo, useStore } from "@/lib/store";
import type { Tab } from "@/lib/store";
import type { Lang, OutletId, Topic } from "@/lib/types";
import { Autopilot } from "./Autopilot";
import { Avatar, Icon, Logo, Stars, TypeText } from "./bits";
import { Inbox } from "./Inbox";
import { Report } from "./Report";
import { TryIt } from "./TryIt";

/** Hero numbers come from a fixed copy of the seed, so server and browser agree. */
const HERO_NOW = Date.UTC(2026, 11, 20, 13, 0);
const heroStats = (() => {
  const reviews = seedState(HERO_NOW);
  const settled = reviews.filter((review) => review.at < HERO_NOW - 2 * DAY);
  const era = eras(settled, HERO_NOW);
  const perWeek = era.after.count / 5;
  return { before: era.before, after: era.after, hours: Math.round((perWeek * 6) / 60) };
})();

export function App({ initialLang }: { initialLang: Lang }) {
  const ready = useStore((s) => s.ready);
  const storeLang = useStore((s) => s.lang);
  const lang = ready ? storeLang : initialLang;
  const t = dict[lang];

  useEffect(() => {
    boot(initialLang);
  }, [initialLang]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const switchLang = (next: Lang) => {
    setState({ lang: next, report: {} }, false);
    const url = new URL(window.location.href);
    if (next === "en") url.searchParams.set("lang", "en");
    else url.searchParams.delete("lang");
    window.history.replaceState(null, "", url);
  };

  const goTab = (tab: Tab) => {
    setState({ tab }, false);
    document.getElementById("workspace")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <>
      <div className="concept">
        <span className="concept-tag">{t.conceptTag}</span>
        <span className="concept-text">{t.conceptText}</span>
        <a href={STUDIO_URL} target="_blank" rel="noopener">
          {t.conceptCta} →
        </a>
      </div>
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Sahut">
          <Logo size={30} />
          <span className="brand-name">Sahut</span>
          <span className="brand-for">
            × {business.name}
          </span>
        </a>
        <nav className="nav">
          <button onClick={() => goTab("inbox")}>{t.navInbox}</button>
          <button onClick={() => goTab("report")}>{t.navReport}</button>
          <button onClick={() => goTab("autopilot")}>{t.navAutopilot}</button>
          <a href="#try">{t.navTry}</a>
        </nav>
        <div className="top-right">
          <AiPill lang={lang} />
          <div className="lang" role="group" aria-label="Language">
            <button className={lang === "en" ? "on" : ""} aria-pressed={lang === "en"} onClick={() => switchLang("en")}>
              ENG
            </button>
            <span>|</span>
            <button className={lang === "id" ? "on" : ""} aria-pressed={lang === "id"} onClick={() => switchLang("id")}>
              ID
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        <Hero lang={lang} />
        <section className="workspace-wrap" id="workspace">
          <div className="section-head">
            <h2>{t.wsTitle}</h2>
            <p>{t.wsLead}</p>
          </div>
          <Workspace lang={lang} ready={ready} />
        </section>
        <section className="try-wrap" id="try">
          <div className="section-head">
            <h2>{t.tTitle}</h2>
            <p>{t.tLead}</p>
          </div>
          {ready ? <TryIt lang={lang} /> : <div className="skeleton tall" />}
        </section>
        <section className="how">
          <h2>{t.hTitle}</h2>
          <div className="how-grid">
            {t.how.map((item, index) => (
              <article key={item.title}>
                <span className="how-icon">
                  <Icon name={(["shield", "alert", "chart", "bolt"] as const)[index]!} size={20} />
                </span>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </article>
            ))}
          </div>
        </section>
      </main>
      <footer className="footer">
        <p>{t.footer}</p>
        <p>
          {t.footerBuilt}{" "}
          <a href={STUDIO_URL} target="_blank" rel="noopener">
            ADFA STONES
          </a>
        </p>
      </footer>
      <Toasts lang={lang} />
    </>
  );
}

function AiPill({ lang }: { lang: Lang }) {
  const ai = useStore((s) => s.ai);
  const t = dict[lang];
  if (ai === null) return <span className="ai-pill wait">···</span>;
  return (
    <span className={`ai-pill ${ai ? "on" : ""}`} title={ai ? t.aiOnTip : t.aiOffTip}>
      <i />
      {ai ? t.aiOn : t.aiOff}
    </span>
  );
}

function Hero({ lang }: { lang: Lang }) {
  const t = dict[lang];
  const demo = useStore((s) => s.demo);
  const ready = useStore((s) => s.ready);
  const start = () => {
    document.getElementById("workspace")?.scrollIntoView({ behavior: "smooth", block: "start" });
    window.setTimeout(() => void playDemo(), 500);
  };
  return (
    <section className="hero">
      <div className="hero-grid" aria-hidden>
        <MapLines />
      </div>
      <div className="hero-copy">
        <span className="eyebrow">
          <Icon name="pin" size={14} /> {t.eyebrow}
        </span>
        <h1>
          {t.heroTitleA}
          <br />
          <span className="grad">{t.heroTitleB}</span>
        </h1>
        <p className="lead">{t.heroLead}</p>
        <div className="cta">
          {demo ? (
            <button className="btn btn-amber btn-lg" onClick={() => stopDemo()}>
              <Icon name="stop" size={16} /> {t.stopDemo}
            </button>
          ) : (
            <button className="btn btn-amber btn-lg" disabled={!ready} onClick={start}>
              <Icon name="play" size={16} /> {t.play}
            </button>
          )}
          <a className="btn btn-ghost btn-lg" href="#try">
            <Icon name="pen" size={16} /> {t.tryCta}
          </a>
        </div>
        <dl className="hero-stats">
          <div>
            <dt>
              <s>{Math.round(heroStats.before.rate * 100)}%</s> → {Math.round(heroStats.after.rate * 100)}%
            </dt>
            <dd>{t.statReplied}</dd>
          </div>
          <div>
            <dt>
              <s>{minutesLabel(heroStats.before.medianMin, lang)}</s> → {minutesLabel(heroStats.after.medianMin, lang)}
            </dt>
            <dd>{t.statSpeed}</dd>
          </div>
          <div>
            <dt>
              ±{heroStats.hours} {t.hours}
            </dt>
            <dd>{t.statSaved}</dd>
          </div>
        </dl>
      </div>
      <HeroLoop lang={lang} />
    </section>
  );
}

const LOOP = [seedReviews[3]!, seedReviews[0]!, seedReviews[1]!];

/** The hero animation: a review arrives, gets read, tagged and answered, on a loop. */
function HeroLoop({ lang }: { lang: Lang }) {
  const t = dict[lang];
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<0 | 1 | 2 | 3>(0);
  const item = LOOP[index]!;
  const analysis = useMemo(() => analyze(item.text, item.stars), [item]);
  const reply = useMemo(() => composeReply({ ...item, id: `hero-${index}` }, analysis, { signature: "Danu, Bakmi Lontar", offerGesture: false }, "short"), [item, analysis, index]);
  const auto = analysis.complaints.length === 0 && item.stars >= 4;

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setPhase(3);
      return;
    }
    const waits = [1400, 1500, 0, 3600];
    if (phase === 2) return; // TypeText moves us on
    const timer = window.setTimeout(() => {
      if (phase === 3) {
        setIndex((i) => (i + 1) % LOOP.length);
        setPhase(0);
      } else setPhase((phase + 1) as 1 | 2);
    }, waits[phase]);
    return () => window.clearTimeout(timer);
  }, [phase]);

  const outlet = outlets.find((o) => o.id === item.outlet)!;
  return (
    <div className="hero-visual" aria-hidden>
      <div className="pin-glow" />
      <div className="loop-card" key={index}>
        <div className="loop-head">
          <span className="loop-new">
            <i /> {t.heroCardNew}
          </span>
          <span className="loop-outlet">
            <Icon name="pin" size={12} /> {outlet.short}
          </span>
        </div>
        <div className="loop-review">
          <Avatar name={item.author} size={34} />
          <div>
            <strong>{item.author}</strong>
            <Stars value={item.stars} size={13} />
          </div>
        </div>
        <p className="loop-text">{item.text}</p>
        <div className={`loop-tags ${phase >= 1 ? "show" : ""}`}>
          {analysis.praise.slice(0, 2).map((topic) => (
            <span key={topic} className="tag tag-good">
              <Icon name="check" size={11} /> {topicName(topic, lang)}
            </span>
          ))}
          {analysis.complaints.slice(0, 2).map((topic) => (
            <span key={topic} className="tag tag-bad">
              <Icon name="x" size={11} /> {topicName(topic, lang)}
            </span>
          ))}
        </div>
        {phase === 0 ? (
          <div className="loop-status">
            <span className="reading-dot" />
            <span className="reading-dot" />
            <span className="reading-dot" />
            {t.heroCardReading}
          </div>
        ) : phase === 1 ? (
          <div className="loop-status">
            <Icon name="spark" size={14} /> {t.heroCardWriting}
          </div>
        ) : (
          <div className="loop-reply">
            <strong>{t.ownerReply}</strong>
            <p>
              <TypeText text={reply} animate={phase === 2} speed={16} onDone={() => setPhase(3)} />
            </p>
          </div>
        )}
        {phase === 3 ? (
          <div className={`loop-done ${auto ? "" : "held"}`}>
            <Icon name={auto ? "check" : "pen"} size={14} /> {auto ? `${t.heroCardDone} · 6 ${t.heroAfter}` : t.heroCardHeld}
          </div>
        ) : null}
      </div>
    </div>
  );
}

const topicName = (topic: Topic, lang: Lang) => topicLabel[topic][lang];

function MapLines() {
  return (
    <svg viewBox="0 0 800 520" preserveAspectRatio="xMidYMid slice">
      <g stroke="currentColor" fill="none" strokeWidth="1">
        <path d="M-20 120 C 160 90, 260 180, 420 150 S 700 60, 840 110" />
        <path d="M-20 300 C 120 280, 240 340, 400 320 S 650 250, 840 290" />
        <path d="M-20 440 C 200 420, 300 470, 520 430 S 720 400, 840 440" />
        <path d="M160 -20 C 180 120, 140 260, 190 540" />
        <path d="M420 -20 C 400 140, 460 300, 430 540" />
        <path d="M640 -20 C 660 160, 610 300, 660 540" />
        <path d="M-20 200 L 840 230" strokeDasharray="4 6" />
        <path d="M300 -20 L 280 540" strokeDasharray="4 6" />
      </g>
      {[
        [190, 150],
        [430, 320],
        [640, 110],
        [280, 430],
        [560, 260],
      ].map(([x, y], i) => (
        <g key={i} className={`map-pin p${i}`}>
          <circle cx={x} cy={y} r="18" className="pulse" />
          <circle cx={x} cy={y} r="5" />
        </g>
      ))}
    </svg>
  );
}

function Workspace({ lang, ready }: { lang: Lang; ready: boolean }) {
  const t = dict[lang];
  const tab = useStore((s) => s.tab);
  const outlet = useStore((s) => s.outlet);
  const reviews = useStore((s) => s.reviews);
  const demo = useStore((s) => s.demo);
  const needs = useMemo(() => reviews.filter((review) => review.status === "approval" || review.status === "escalated").length, [reviews]);

  return (
    <div className={`workspace ${demo ? "is-demo" : ""}`}>
      <div className="ws-bar">
        <div className="tabs" role="tablist">
          {(
            [
              ["inbox", t.tabInbox, t.navInbox, "inbox"],
              ["report", t.tabReport, t.navReport, "chart"],
              ["autopilot", t.tabAutopilot, t.navAutopilot, "bolt"],
            ] as const
          ).map(([id, label, short, icon]) => (
            <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? "on" : ""} onClick={() => setState({ tab: id }, false)}>
              <Icon name={icon} size={16} />
              <span className="tab-long">{label}</span>
              <span className="tab-short">{short}</span>
              {id === "inbox" && needs ? <span className="badge">{needs}</span> : null}
            </button>
          ))}
        </div>
        <div className="ws-tools">
          {demo ? (
            <span className="demo-live">
              <i /> {t.playing}
            </span>
          ) : null}
          <select className="input input-sm" value={outlet} onChange={(event) => setState({ outlet: event.target.value as OutletId | "all", selected: undefined }, false)} aria-label={t.allOutlets}>
            <option value="all">{t.allOutlets}</option>
            {outlets.map((o) => (
              <option key={o.id} value={o.id}>
                {o.short}
              </option>
            ))}
          </select>
          <button className="btn btn-ghost btn-sm" onClick={() => reset()} title={t.resetDemo}>
            <Icon name="refresh" size={14} /> <span className="hide-sm">{t.resetDemo}</span>
          </button>
        </div>
      </div>
      <div className="ws-body">
        {!ready ? <div className="skeleton" /> : tab === "inbox" ? <Inbox lang={lang} /> : tab === "report" ? <Report lang={lang} /> : <Autopilot lang={lang} />}
      </div>
    </div>
  );
}

function Toasts({ lang }: { lang: Lang }) {
  const toasts = useStore((s) => s.toasts);
  const t = dict[lang];
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((item) => (
        <div key={item.id} className={`toast toast-${item.kind}`}>
          <span className="toast-icon">
            <Icon name={item.kind === "alert" ? "wa" : item.kind === "published" ? "check" : item.kind === "approval" ? "pen" : item.kind === "new" ? "pin" : "spark"} size={15} />
          </span>
          <div>
            {item.sub ? <small>{item.sub}</small> : null}
            <p>{item.text}</p>
          </div>
          <button onClick={() => dismiss(item.id)} aria-label={t.close}>
            <Icon name="x" size={13} />
          </button>
        </div>
      ))}
    </div>
  );
}
