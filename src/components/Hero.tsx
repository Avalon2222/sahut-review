"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { defaultSettings, outletById, outlets, topicLabel } from "@/data/business";
import { seedReviews } from "@/data/reviews";
import { analyze } from "@/lib/analyze";
import { composeReply } from "@/lib/compose";
import { dict } from "@/lib/i18n";
import { route } from "@/lib/pipeline";
import { minutesLabel } from "@/lib/report";
import { DAY, seedState } from "@/lib/seed";
import { eras, listing } from "@/lib/stats";
import { playDemo, setState, stopDemo, useStore } from "@/lib/store";
import type { Lang, OutletId } from "@/lib/types";
import { Avatar, Icon, Stars, toApp, TypeText, useOnScreen } from "./bits";
import { CityMap, MAP_H, MAP_W, PIN } from "./CityMap";
import { ReadText } from "./ReadText";

/** Hero numbers come from a fixed copy of the seed, so server and browser agree. */
export const HERO_NOW = Date.UTC(2026, 11, 20, 13, 0);
export const heroSeed = seedState(HERO_NOW);
const seeded = heroSeed;

export const heroStats = (() => {
  const settled = seeded.filter((review) => review.at < HERO_NOW - 2 * DAY);
  const era = eras(settled, HERO_NOW);
  const perWeek = era.after.count / 5;
  return { before: era.before, after: era.after, hours: Math.round((perWeek * 6) / 60) };
})();

const pinStats = Object.fromEntries(outlets.map((outlet) => [outlet.id, listing(seeded, outlet.id)])) as Record<OutletId, ReturnType<typeof listing>>;

const pick = (author: string) => seedReviews.find((review) => review.author === author)!;
/** One review for each route, then one in English. */
const LOOP = [pick("Nadia Putri"), pick("Rizky Aditya"), pick("Hendra Wijaya"), pick("Sarah Mitchell")];


export function Hero({ lang }: { lang: Lang }) {
  const t = dict[lang];
  const demo = useStore((s) => s.demo);
  const ready = useStore((s) => s.ready);
  const start = () => {
    toApp();
    window.setTimeout(() => void playDemo(), 650);
  };
  return (
    <section className="hero">
      <div className="hero-copy">
        <p className="eyebrow">
          <Icon name="pin" size={14} /> {t.eyebrow}
        </p>
        <h1>
          {t.heroTitleA} <span className="swipe swipe-a">{t.heroTitleA2}</span>
          <br />
          {t.heroTitleB} <span className="swipe swipe-b">{t.heroTitleB2}</span>
        </h1>
        <p className="lead">{t.heroLead}</p>
        <div className="cta">
          {demo ? (
            <button className="btn btn-primary btn-lg" onClick={() => stopDemo()}>
              <Icon name="stop" size={16} /> {t.stopDemo}
            </button>
          ) : (
            <button className="btn btn-primary btn-lg" disabled={!ready} onClick={start}>
              <Icon name="play" size={16} /> {t.play}
            </button>
          )}
          <a className="btn btn-line btn-lg" href="#try">
            <Icon name="pen" size={16} /> {t.tryCta}
          </a>
        </div>
        <dl className="hero-stats">
          <div>
            <dt>
              <s>{Math.round(heroStats.before.rate * 100)}%</s>
              <Icon name="arrow" size={18} />
              {Math.round(heroStats.after.rate * 100)}%
            </dt>
            <dd>{t.statReplied}</dd>
          </div>
          <div>
            <dt>
              <s>{minutesLabel(heroStats.before.medianMin, lang)}</s>
              <Icon name="arrow" size={18} />
              {minutesLabel(heroStats.after.medianMin, lang)}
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
      <HeroStage lang={lang} />
    </section>
  );
}

type Phase = 0 | 1 | 2 | 3 | 4;

/** The hero scene: a review pops up at its outlet on the map, gets read, routed and answered, on a loop. */
function HeroStage({ lang }: { lang: Lang }) {
  const t = dict[lang];
  const ref = useRef<HTMLDivElement>(null);
  const onScreen = useOnScreen(ref, "120px");
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>(0);
  const [still, setStill] = useState(false);
  const item = LOOP[index]!;
  const analysis = useMemo(() => analyze(item.text, item.stars, defaultSettings.watchWords), [item]);
  const path = useMemo(() => route(item, defaultSettings), [item]);
  const reply = useMemo(() => composeReply({ ...item, id: `hero-${index}` }, analysis, defaultSettings, "short"), [item, analysis, index]);
  const outlet = outletById(item.outlet);

  useEffect(() => {
    setStill(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  useEffect(() => {
    if (!onScreen) return;
    if (still) {
      setPhase(4);
      const timer = window.setTimeout(() => setIndex((i) => (i + 1) % LOOP.length), 9000);
      return () => window.clearTimeout(timer);
    }
    // phase 3 for a reply that gets typed is moved on by the typing itself
    if (phase === 3 && path !== "escalated") return;
    const waits: Record<Phase, number> = { 0: 1000, 1: 1700, 2: 1100, 3: 2400, 4: 3600 };
    const timer = window.setTimeout(() => {
      if (phase === 4) {
        setIndex((i) => (i + 1) % LOOP.length);
        setPhase(0);
      } else setPhase((phase + 1) as Phase);
    }, waits[phase]);
    return () => window.clearTimeout(timer);
  }, [phase, onScreen, still, path, index]);

  const pins = outlets.map((o) => ({ id: o.id, name: o.short, rating: pinStats[o.id].avg.toFixed(1).replace(".", lang === "id" ? "," : "."), note: t.reviewsCount(pinStats[o.id].count) }));
  const pickOutlet = (id: OutletId) => {
    setState({ outlet: id, tab: "inbox", filter: "all", selected: undefined, topic: undefined, query: "", detailOpen: false }, false);
    toApp();
  };

  const pin = PIN[item.outlet];
  const routeKey = path === "scheduled" ? "auto" : path === "approval" ? "owner" : "held";
  const routeName = { auto: t.routeAuto, owner: t.routeOwner, held: t.routeHeld }[routeKey];
  const stamp = { auto: t.stampAuto, owner: t.stampOwner, held: t.stampHeld }[routeKey];
  const stampSub = { auto: t.stampAutoSub, owner: t.stampOwnerSub, held: t.stampHeldSub }[routeKey];
  const style = { "--px": `${(pin.x / MAP_W) * 100}%`, "--py": `${(pin.y / MAP_H) * 100}%` } as CSSProperties;

  return (
    <div className="stage" ref={ref}>
      <div className="stage-map">
        <CityMap pins={pins} active={item.outlet} onPick={pickOutlet} labels={{ north: t.mapNorth, scale: t.mapScale, merapi: t.mapMerapi, pick: t.mapPick }} />
        <span className="stage-note">{t.mapNote}</span>
      </div>
      <article className={`loop-card at-${item.outlet} route-${routeKey} ph-${phase}`} key={index} style={style} aria-hidden>
        <header className="loop-head">
          <span className="loop-new">
            <i /> {t.heroCardNew}
          </span>
          <span className="loop-outlet">
            <Icon name="pin" size={12} /> {outlet.short}
          </span>
        </header>
        <div className="loop-who">
          <Avatar name={item.author} size={34} />
          <div>
            <strong>{item.author}</strong>
            <Stars value={item.stars} size={13} />
          </div>
        </div>
        <p className="loop-text">
          <ReadText text={item.text} stars={item.stars} watchWords={defaultSettings.watchWords} lang={lang} reveal on={phase >= 1} />
        </p>
        <div className="loop-tags">
          {phase === 0 ? (
            <span className="loop-status">
              <span className="reading-dot" />
              <span className="reading-dot" />
              <span className="reading-dot" />
              {t.heroCardReading}
            </span>
          ) : (
            <>
              {analysis.praise.slice(0, 2).map((topic) => (
                <span key={topic} className="tag tag-good">
                  <Icon name="check" size={11} /> {topicLabel[topic][lang]}
                </span>
              ))}
              {analysis.complaints.slice(0, 2).map((topic) => (
                <span key={topic} className="tag tag-bad">
                  <Icon name="x" size={11} /> {topicLabel[topic][lang]}
                  {topic === "tunggu" && analysis.waitMinutes ? ` · ${t.waitTag(analysis.waitMinutes)}` : ""}
                </span>
              ))}
              {analysis.risks.slice(0, 1).map((risk) => (
                <span key={risk} className="tag tag-risk">
                  <Icon name="alert" size={11} /> {t.risks[risk]}
                </span>
              ))}
            </>
          )}
        </div>
        {phase >= 2 ? (
          <div className={`loop-route r-${routeKey}`}>
            <span className="loop-route-line" />
            <span className="loop-route-dot" />
            <span>{routeName}</span>
          </div>
        ) : null}
        {phase >= 3 ? (
          path === "escalated" ? (
            <div className="loop-wa">
              <span className="loop-wa-icon">
                <Icon name="wa" size={15} />
              </span>
              <p>{t.waAlert(item.stars, outlet.short, analysis.risks[0] ? t.risks[analysis.risks[0]] : "")}</p>
            </div>
          ) : (
            <div className="loop-reply">
              <strong>{path === "approval" ? t.draftLabel : t.ownerReply}</strong>
              <p>
                <TypeText text={reply} animate={phase === 3 && !still} speed={15} onDone={() => setPhase(4)} />
              </p>
            </div>
          )
        ) : null}
        {phase === 4 ? (
          <div className={`stamp stamp-${routeKey}`}>
            <b>{stamp}</b>
            <span>{stampSub}</span>
          </div>
        ) : null}
      </article>
      <div className="loop-dots" aria-hidden>
        {LOOP.map((entry, i) => (
          <i key={entry.author} className={i === index ? "on" : ""} />
        ))}
      </div>
    </div>
  );
}
