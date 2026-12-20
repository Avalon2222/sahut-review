"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { outletById, topicLabel } from "@/data/business";
import { ago, dict } from "@/lib/i18n";
import { analysisOf, needsOwner } from "@/lib/pipeline";
import { minutesLabel } from "@/lib/report";
import { bulkAnswerOld, clearFresh, editDraft, editPublished, hold, publishNow, rewrite, select, setState, startReply, upgradeDraft, useStore } from "@/lib/store";
import type { Filter } from "@/lib/store";
import type { Lang, Review, Settings, Tone } from "@/lib/types";
import { Avatar, Countdown, Icon, Stars, StatusPill, TypeText, useNow } from "./bits";
import { MapsCard } from "./MapsCard";

const FILTERS: Filter[] = ["needs", "scheduled", "published", "all", "old"];

function matches(review: Review, filter: Filter) {
  switch (filter) {
    case "needs":
      return needsOwner(review) || review.status === "processing";
    case "scheduled":
      return review.status === "scheduled";
    case "published":
      return review.status === "published";
    case "old":
      return review.status === "unanswered";
    default:
      return true;
  }
}

export function Inbox({ lang }: { lang: Lang }) {
  const t = dict[lang];
  const reviews = useStore((s) => s.reviews);
  const settings = useStore((s) => s.settings);
  const filter = useStore((s) => s.filter);
  const outlet = useStore((s) => s.outlet);
  const selected = useStore((s) => s.selected);
  const ai = useStore((s) => s.ai);
  const now = useNow(20_000);
  const [mobileOpen, setMobileOpen] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const scoped = useMemo(() => (outlet === "all" ? reviews : reviews.filter((review) => review.outlet === outlet)), [reviews, outlet]);
  const counts = useMemo(() => Object.fromEntries(FILTERS.map((f) => [f, scoped.filter((review) => matches(review, f)).length])) as Record<Filter, number>, [scoped]);
  const list = useMemo(() => scoped.filter((review) => matches(review, filter)), [scoped, filter]);
  const current = reviews.find((review) => review.id === selected) || list[0];

  useEffect(() => {
    if (current) void upgradeDraft(current.id);
  }, [current?.id, ai]); // eslint-disable-line react-hooks/exhaustive-deps

  // keep the selected review in view when the demo adds one
  useEffect(() => {
    if (!selected) return;
    const node = listRef.current?.querySelector<HTMLElement>(`[data-id="${selected}"]`);
    if (node && listRef.current) {
      const box = listRef.current.getBoundingClientRect();
      const item = node.getBoundingClientRect();
      if (item.top < box.top || item.bottom > box.bottom) listRef.current.scrollTop += item.top - box.top - 8;
    }
  }, [selected]);

  const open = (id: string) => {
    select(id);
    setMobileOpen(true);
  };

  return (
    <div className={`inbox ${mobileOpen ? "detail-open" : ""}`}>
      <section className="inbox-list" aria-label={t.tabInbox}>
        <div className="filters" role="tablist">
          {FILTERS.map((f) => (
            <button key={f} role="tab" aria-selected={filter === f} className={`chip ${filter === f ? "on" : ""} ${f === "needs" && counts.needs ? "hot" : ""}`} onClick={() => setState({ filter: f, selected: undefined }, false)}>
              {{ needs: t.fNeeds, scheduled: t.fScheduled, published: t.fPublished, all: t.fAll, old: t.fOld }[f]}
              <span className="chip-n">{counts[f]}</span>
            </button>
          ))}
        </div>
        {filter === "old" && counts.old > 0 ? (
          <div className="old-banner">
            <p>{t.oldBanner(counts.old)}</p>
            <button className="btn btn-amber btn-sm" onClick={() => bulkAnswerOld()}>
              <Icon name="spark" size={15} /> {t.oldButton}
            </button>
          </div>
        ) : null}
        <div className="list-scroll" ref={listRef}>
          {list.length === 0 ? <p className="empty">{filter === "needs" ? t.emptyNeeds : t.emptyList}</p> : null}
          {list.slice(0, 80).map((review) => (
            <ListItem key={review.id} review={review} lang={lang} now={now} settings={settings} active={current?.id === review.id} onOpen={() => open(review.id)} />
          ))}
        </div>
      </section>
      <section className="inbox-detail" aria-live="polite">
        {current ? (
          <>
            <button className="back-btn" onClick={() => setMobileOpen(false)}>
              <Icon name="back" size={16} /> {t.back}
            </button>
            <Detail key={current.id} review={current} lang={lang} settings={settings} />
            <div className="preview-mobile">
              <h4 className="side-title">{t.mapsTitle}</h4>
              <MapsCard review={current} reviews={reviews} lang={lang} now={now} />
            </div>
          </>
        ) : (
          <p className="empty">{t.pickReview}</p>
        )}
      </section>
      <aside className="inbox-preview">
        <h4 className="side-title">{t.mapsTitle}</h4>
        {current ? <MapsCard review={current} reviews={reviews} lang={lang} now={now} /> : null}
      </aside>
    </div>
  );
}

function ListItem({ review, lang, now, settings, active, onOpen }: { review: Review; lang: Lang; now: number; settings: Settings; active: boolean; onOpen: () => void }) {
  const t = dict[lang];
  const analysis = analysisOf(review, settings);
  return (
    <button className={`item ${active ? "active" : ""} ${review.live ? "is-live" : ""}`} data-id={review.id} onClick={onOpen}>
      <Avatar name={review.author} size={34} />
      <span className="item-body">
        <span className="item-top">
          <strong>{review.author}</strong>
          <span className="item-time">{ago(review.at, now, lang)}</span>
        </span>
        <span className="item-mid">
          <Stars value={review.stars} size={12} />
          <span className="outlet-tag">{outletById(review.outlet).short}</span>
          {analysis.risks.length ? (
            <span className="risk-dot" title={t.riskTitle}>
              <Icon name="alert" size={12} />
            </span>
          ) : null}
        </span>
        <span className="item-text">{review.text || t.ratingOnly}</span>
        <span className="item-foot">
          <StatusPill status={review.status}>
            {review.status === "scheduled" && review.publishAt ? <Countdown until={review.publishAt} total={settings.delaySeconds || 6} /> : null}
            {t.status[review.status]}
          </StatusPill>
          {review.draft?.mode === "ai" && review.status !== "unanswered" ? <span className="ai-tag">AI</span> : null}
        </span>
      </span>
    </button>
  );
}

function Detail({ review, lang, settings }: { review: Review; lang: Lang; settings: Settings }) {
  const t = dict[lang];
  const now = useNow(15_000);
  const pending = useStore((s) => Boolean(s.pending[review.id]));
  const fresh = useStore((s) => Boolean(s.fresh[review.id]));
  const analysis = analysisOf(review, settings);
  const outlet = outletById(review.outlet);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(review.reply?.text ?? "");

  const why = (() => {
    switch (review.status) {
      case "approval":
        return { icon: "pen" as const, cls: "why-appr", text: t.whyApproval };
      case "escalated":
        return { icon: "shield" as const, cls: "why-esc", text: t.whyEscalated };
      case "scheduled":
        return { icon: "clock" as const, cls: "why-sched", text: t.whyScheduled };
      case "published": {
        const by = review.reply!.by === "auto" ? t.byAuto : review.reply!.by === "owner" ? t.byOwner : t.byManual;
        return { icon: "check" as const, cls: "why-pub", text: t.whyPublished(by, minutesLabel((review.reply!.at - review.at) / 60_000, lang)) };
      }
      case "unanswered":
        return { icon: "clock" as const, cls: "why-old", text: t.whyUnanswered };
      default:
        return { icon: "spark" as const, cls: "why-proc", text: t.heroCardReading };
    }
  })();

  const draft = review.draft;
  const open = review.status === "approval" || review.status === "escalated" || review.status === "scheduled";

  return (
    <div className="detail">
      <header className="detail-head">
        <Avatar name={review.author} size={44} />
        <div className="detail-who">
          <strong>{review.author}</strong>
          <span>
            {t.reviewsCount(review.authorReviews)}
            {review.photos ? ` · ${t.photos(review.photos)}` : ""} · {outlet.short}
          </span>
        </div>
        <StatusPill status={review.status}>{t.status[review.status]}</StatusPill>
      </header>
      <div className="detail-meta">
        <Stars value={review.stars} size={18} />
        <span>{ago(review.at, now, lang)}</span>
        {review.text ? <span className={`sent sent-${analysis.sentiment}`}>{t.sentiment[analysis.sentiment]}</span> : null}
        {review.text ? <span className="lang-tag">{analysis.lang.toUpperCase()}</span> : null}
      </div>
      <blockquote className={`detail-text ${review.text ? "" : "muted"}`}>{review.text || t.ratingOnly}</blockquote>

      {review.status === "processing" ? (
        <div className="reading">
          <span className="reading-dot" />
          <span className="reading-dot" />
          <span className="reading-dot" />
          <span>{t.heroCardReading}</span>
        </div>
      ) : (
        <div className="tags">
          {analysis.praise.map((topic) => (
            <span key={`p-${topic}`} className="tag tag-good">
              <Icon name="check" size={12} /> {topicLabel[topic][lang]}
            </span>
          ))}
          {analysis.complaints.map((topic) => (
            <span key={`c-${topic}`} className="tag tag-bad">
              <Icon name="x" size={12} /> {topicLabel[topic][lang]}
              {topic === "tunggu" && analysis.waitMinutes ? ` · ${t.waitTag(analysis.waitMinutes)}` : ""}
            </span>
          ))}
          {analysis.risks.map((risk) => (
            <span key={`r-${risk}`} className="tag tag-risk">
              <Icon name="alert" size={12} /> {t.risks[risk]}
            </span>
          ))}
        </div>
      )}

      {review.status !== "processing" ? (
        <div className={`why ${why.cls}`}>
          <Icon name={why.icon} size={16} />
          <span>{why.text}</span>
        </div>
      ) : null}

      {review.status === "escalated" && settings.waAlert ? (
        <div className="wa-alert">
          <span className="wa-alert-icon">
            <Icon name="wa" size={16} />
          </span>
          <div>
            <small>{t.waAlertTitle}</small>
            <p>{t.waAlert(review.stars, outlet.short, analysis.risks[0] ? t.risks[analysis.risks[0]] : "")}</p>
          </div>
        </div>
      ) : null}

      {open && draft ? (
        <div className="editor">
          <div className="editor-bar">
            <span className="editor-label">
              {t.draftLabel}
              <span className={`mode ${draft.mode === "ai" ? "mode-ai" : ""}`} title={draft.model || ""}>
                {draft.mode === "ai" ? (
                  <>
                    <Icon name="spark" size={12} /> {t.modeAi}
                  </>
                ) : (
                  t.modeQuick
                )}
              </span>
              {draft.edited ? <span className="mode">{t.edited}</span> : null}
            </span>
            <div className="seg" role="radiogroup" aria-label={t.tone}>
              {(["warm", "pro", "short"] as Tone[]).map((tone) => (
                <button key={tone} role="radio" aria-checked={draft.tone === tone} className={draft.tone === tone ? "on" : ""} disabled={pending} onClick={() => void rewrite(review.id, tone)}>
                  {t.tones[tone]}
                </button>
              ))}
            </div>
          </div>
          {pending ? (
            <div className="draft-box draft-pending">
              <span className="shimmer" />
              <span className="shimmer short" />
              <span className="shimmer" />
              <small>{t.writing}</small>
            </div>
          ) : fresh ? (
            <div className="draft-box draft-typing" onClick={() => clearFresh(review.id)}>
              <TypeText text={draft.text} animate onDone={() => window.setTimeout(() => clearFresh(review.id), 400)} />
            </div>
          ) : (
            <textarea className="draft-box" value={draft.text} onChange={(event) => editDraft(review.id, event.target.value)} rows={Math.min(14, Math.max(6, Math.ceil(draft.text.length / 62) + 2))} aria-label={t.draftLabel} />
          )}
          <div className="editor-actions">
            <button className="btn btn-ghost btn-sm" disabled={pending} onClick={() => void rewrite(review.id, draft.tone)}>
              <Icon name="refresh" size={15} /> {t.rewrite}
            </button>
            <span className="grow" />
            {review.status === "scheduled" && review.publishAt ? (
              <>
                <span className="sched-note">
                  {t.publishesIn} <Countdown until={review.publishAt} total={settings.delaySeconds || 6} />
                </span>
                <button className="btn btn-ghost btn-sm" onClick={() => hold(review.id)}>
                  <Icon name="pause" size={15} /> {t.hold}
                </button>
                <button className="btn btn-amber btn-sm" disabled={pending} onClick={() => publishNow(review.id)}>
                  <Icon name="send" size={15} /> {t.publishNow}
                </button>
              </>
            ) : (
              <button className="btn btn-amber" disabled={pending || !draft.text.trim()} onClick={() => publishNow(review.id)}>
                <Icon name="send" size={16} /> {t.publish}
              </button>
            )}
          </div>
        </div>
      ) : null}

      {review.status === "published" && review.reply ? (
        <div className="editor published">
          <div className="editor-bar">
            <span className="editor-label">
              {t.replyLabel}
              {review.reply.mode === "ai" ? (
                <span className="mode mode-ai">
                  <Icon name="spark" size={12} /> {t.modeAi}
                </span>
              ) : null}
            </span>
            {!editing ? (
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setText(review.reply!.text);
                  setEditing(true);
                }}
              >
                <Icon name="edit" size={15} /> {t.edit}
              </button>
            ) : null}
          </div>
          {editing ? (
            <>
              <textarea className="draft-box" value={text} onChange={(event) => setText(event.target.value)} rows={8} aria-label={t.replyLabel} />
              <div className="editor-actions">
                <span className="grow" />
                <button className="btn btn-ghost btn-sm" onClick={() => setEditing(false)}>
                  {t.cancel}
                </button>
                <button
                  className="btn btn-amber btn-sm"
                  onClick={() => {
                    editPublished(review.id, text);
                    setEditing(false);
                  }}
                >
                  {t.saveEdit}
                </button>
              </div>
            </>
          ) : (
            <div className="draft-box reply-box">{fresh ? <TypeText text={review.reply.text} animate onDone={() => clearFresh(review.id)} /> : review.reply.text}</div>
          )}
        </div>
      ) : null}

      {review.status === "unanswered" ? (
        <div className="editor-actions">
          <button className="btn btn-amber" onClick={() => startReply(review.id)}>
            <Icon name="spark" size={16} /> {t.writeReply}
          </button>
        </div>
      ) : null}
    </div>
  );
}
