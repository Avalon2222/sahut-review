"use client";

import { Fragment, useMemo } from "react";
import type { CSSProperties, ReactNode } from "react";
import { topicLabel } from "@/data/business";
import { marks } from "@/lib/analyze";
import { dict } from "@/lib/i18n";
import type { Lang } from "@/lib/types";

/**
 * The review text, marked up the way Sahut read it: praise in green marker, complaints
 * in orange, risky words underlined in red. `reveal` sweeps the marker in, one stretch
 * after another; `on` holds the sweep back until the reading starts.
 */
export function ReadText({ text, stars, watchWords, lang, reveal, on = true }: { text: string; stars: number; watchWords?: string[]; lang: Lang; reveal?: boolean; on?: boolean }) {
  const t = dict[lang];
  const found = useMemo(() => marks(text, stars, watchWords), [text, stars, watchWords]);
  const nodes: ReactNode[] = [];
  let cursor = 0;
  found.forEach((mark, index) => {
    if (mark.start > cursor) nodes.push(<Fragment key={`t${index}`}>{text.slice(cursor, mark.start)}</Fragment>);
    const inner: ReactNode[] = [];
    let at = mark.start;
    mark.risks.forEach((risk, i) => {
      if (risk.start > at) inner.push(<Fragment key={`a${i}`}>{text.slice(at, risk.start)}</Fragment>);
      inner.push(
        <u key={`r${i}`} className="hl-word" title={t.riskWord(t.risks[risk.risk])}>
          {text.slice(risk.start, risk.end)}
        </u>,
      );
      at = risk.end;
    });
    if (at < mark.end) inner.push(<Fragment key="z">{text.slice(at, mark.end)}</Fragment>);
    const topics = mark.topics.map((topic) => topicLabel[topic][lang]).join(", ");
    const label = mark.kind === "praise" ? `${t.praised}: ${topics}` : mark.kind === "complaint" ? `${t.complained}: ${topics}` : t.riskTitle;
    nodes.push(
      <mark key={`m${index}`} className={`hl hl-${mark.kind}`} title={label} style={{ "--i": index } as CSSProperties}>
        {inner}
      </mark>,
    );
    cursor = mark.end;
  });
  if (cursor < text.length) nodes.push(<Fragment key="end">{text.slice(cursor)}</Fragment>);
  return <span className={`read ${reveal ? "read-reveal" : ""} ${on ? "read-on" : ""}`}>{nodes}</span>;
}
