"use client";

import { useMemo } from "react";
import { business, outletById } from "@/data/business";
import { scenarioReviews } from "@/data/reviews";
import { dict } from "@/lib/i18n";
import { analysisOf, needsOwner } from "@/lib/pipeline";
import { playDemo, reset, setState, stopDemo, useStore } from "@/lib/store";
import type { Tab } from "@/lib/store";
import type { Lang } from "@/lib/types";
import { Autopilot } from "./Autopilot";
import { Icon, ROUTE_OF, toApp } from "./bits";
import { Inbox } from "./Inbox";
import { Report } from "./Report";

const TABS: { id: Tab; icon: "inbox" | "chart" | "sliders" }[] = [
  { id: "inbox", icon: "inbox" },
  { id: "report", icon: "chart" },
  { id: "autopilot", icon: "sliders" },
];

/** The owner's app: the part of the page that is the product itself. */
export function Workspace({ lang, ready }: { lang: Lang; ready: boolean }) {
  const t = dict[lang];
  const tab = useStore((s) => s.tab);
  const reviews = useStore((s) => s.reviews);
  const demo = useStore((s) => s.demo);
  const needs = useMemo(() => reviews.filter(needsOwner).length, [reviews]);
  const label = { inbox: t.tabInbox, report: t.tabReport, autopilot: t.tabAutopilot };
  const short = { inbox: t.navInbox, report: t.navReport, autopilot: t.navAutopilot };

  return (
    <div className={`ws ${demo ? "is-demo" : ""}`} id="app">
      <div className="ws-bar">
        <div className="ws-id">
          <span className="ws-logo" aria-hidden>
            BL
          </span>
          <div>
            <strong>{business.name}</strong>
            <small>{t.wsMeta(business.since)}</small>
          </div>
        </div>
        <div className="ws-tabs" role="tablist" aria-label={t.wsTitle}>
          {TABS.map(({ id, icon }) => (
            <button key={id} role="tab" id={`tab-${id}`} aria-selected={tab === id} aria-controls="ws-panel" className={tab === id ? "on" : ""} onClick={() => setState({ tab: id }, false)}>
              <Icon name={icon} size={16} />
              <span className="tab-long">{label[id]}</span>
              <span className="tab-short">{short[id]}</span>
              {id === "inbox" && needs ? <span className="count">{needs}</span> : null}
            </button>
          ))}
        </div>
        <div className="ws-tools">
          {demo ? (
            <button className="btn btn-line btn-sm" onClick={() => stopDemo()}>
              <Icon name="stop" size={14} /> {t.stopDemoShort}
            </button>
          ) : (
            <button
              className="btn btn-primary btn-sm"
              disabled={!ready}
              onClick={() => {
                toApp();
                void playDemo();
              }}
            >
              <Icon name="play" size={14} /> {t.playShort}
            </button>
          )}
          <button className="btn btn-line btn-sm btn-icon" onClick={() => reset()} title={t.resetDemo} aria-label={t.resetDemo}>
            <Icon name="refresh" size={15} />
          </button>
        </div>
      </div>
      {demo ? <DemoBar lang={lang} /> : null}
      <div className={`ws-body tab-${tab}`} id="ws-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {!ready ? <div className="skeleton" /> : tab === "inbox" ? <Inbox lang={lang} /> : tab === "report" ? <Report lang={lang} /> : <Autopilot lang={lang} />}
      </div>
    </div>
  );
}

/** Says out loud what the guided demo is doing, one review at a time. */
function DemoBar({ lang }: { lang: Lang }) {
  const t = dict[lang];
  const step = useStore((s) => s.demoStep);
  const settings = useStore((s) => s.settings);
  const review = useStore((s) => (step?.reviewId ? s.reviews.find((item) => item.id === step.reviewId) : undefined));
  if (!step) return null;
  const scripted = scenarioReviews[step.index]!;
  const outlet = outletById(scripted.outlet).short;
  let route: "busy" | "auto" | "owner" | "held" = "busy";
  let text = t.demoReading(scripted.author, scripted.stars, outlet);
  if (step.phase === "routed" && review && review.status !== "processing") {
    route = ROUTE_OF[review.status] as "auto" | "owner" | "held";
    const analysis = analysisOf(review, settings);
    if (review.status === "scheduled") text = t.demoAuto;
    else if (review.status === "published") text = t.demoAutoDone;
    else if (review.status === "escalated") text = t.demoHeld(analysis.risks[0] ? t.risks[analysis.risks[0]] : t.riskTitle.toLowerCase());
    else text = t.demoOwner;
  }
  return (
    <div className={`demo-bar r-${route}`} role="status" aria-live="polite">
      <span className="demo-step">
        <i /> {t.demoStep(step.index + 1, step.total)}
      </span>
      <p key={`${step.index}-${route}-${review?.status}`}>{text}</p>
      <span className="demo-dots" aria-hidden>
        {Array.from({ length: step.total }, (_, i) => (
          <i key={i} className={i < step.index ? "done" : i === step.index ? "now" : ""} />
        ))}
      </span>
    </div>
  );
}
