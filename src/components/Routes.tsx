"use client";

import type { CSSProperties } from "react";
import { dict } from "@/lib/i18n";
import type { Lang, Settings } from "@/lib/types";
import { Icon } from "./bits";
import type { IconName } from "./bits";

export type RouteCounts = { scheduled: number; approval: number; escalated: number };
type RouteKey = "auto" | "owner" | "held";

/**
 * The three routes a review can take, drawn like lines on a transit map: one trunk
 * (review comes in, Sahut reads it) that forks into green, orange and red. The line
 * thickness follows how many reviews took each route.
 */
export function Routes({ lang, counts, settings, samples }: { lang: Lang; counts: RouteCounts; settings: Pick<Settings, "autopilot" | "autoMinStars" | "delaySeconds" | "waAlert">; samples?: Partial<Record<RouteKey, { author: string; text: string }>> }) {
  const t = dict[lang];
  const total = counts.scheduled + counts.approval + counts.escalated || 1;
  const share = { auto: counts.scheduled / total, owner: counts.approval / total, held: counts.escalated / total };
  const pct = (value: number) => (value > 0 && value < 0.01 ? "<1%" : `${Math.round(value * 100)}%`);
  const rows: { key: RouteKey; icon: IconName; when: string; then: string; n: number }[] = [
    { key: "auto", icon: "bolt", when: settings.autopilot ? t.flowGood(settings.autoMinStars) : t.flowOff, then: settings.autopilot ? t.flowAuto(settings.delaySeconds) : t.flowAutoOff, n: counts.scheduled },
    { key: "owner", icon: "pen", when: settings.autopilot ? t.flowElse : t.flowElseOff, then: t.flowApproval, n: counts.approval },
    { key: "held", icon: "shield", when: t.flowRisk, then: settings.waAlert ? t.flowRiskYes : t.flowRiskYesNoWa, n: counts.escalated },
  ];
  const width = (value: number) => 3 + Math.round(value * 9);
  return (
    <div className={`routes ${settings.autopilot ? "" : "auto-off"}`}>
      <div className="routes-trunk">
        <div className="station">
          <span className="station-dot" />
          <div>
            <strong>{t.flowIn}</strong>
            <small>{t.flowInSub}</small>
          </div>
        </div>
        <span className="trunk-line" aria-hidden />
        <div className="station">
          <span className="station-dot read" />
          <div>
            <strong>{t.flowRead}</strong>
            <small>{t.flowReadSub}</small>
          </div>
        </div>
      </div>
      <svg className="routes-fork" viewBox="0 0 80 300" preserveAspectRatio="none" aria-hidden>
        <path className="fork f-auto" d="M0 150 C44 150 36 50 80 50" style={{ strokeWidth: width(share.auto) }} />
        <path className="fork f-owner" d="M0 150 H80" style={{ strokeWidth: width(share.owner) }} />
        <path className="fork f-held" d="M0 150 C44 150 36 250 80 250" style={{ strokeWidth: width(share.held) }} />
      </svg>
      <ol className="routes-rows">
        {rows.map((row) => (
          <li key={row.key} className={`route r-${row.key} ${row.key === "auto" && !settings.autopilot ? "is-off" : ""}`} style={{ "--w": `${width(share[row.key])}px` } as CSSProperties}>
            <span className="route-line" aria-hidden>
              <i />
            </span>
            <div className="route-body">
              <span className="route-when">{row.when}</span>
              <strong className="route-then">
                <Icon name={row.icon} size={15} /> {row.then}
              </strong>
              {samples?.[row.key] ? (
                <span className="route-sample">
                  “{samples[row.key]!.text}” <em>{samples[row.key]!.author}</em>
                </span>
              ) : null}
            </div>
            <div className="route-share">
              <b>{pct(share[row.key])}</b>
              <small>{t.flowCount(row.n)}</small>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
