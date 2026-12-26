"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { outletById, outlets, topicLabel } from "@/data/business";
import { photosFor } from "@/data/photos";
import { ago, dict } from "@/lib/i18n";
import { analysisOf, needsOwner } from "@/lib/pipeline";
import { minutesLabel } from "@/lib/report";
import { WEEK } from "@/lib/seed";
import { bulkAnswerOld, clearFresh, editDraft, editPublished, hold, playDemo, publishNow, rewrite, select, setState, startReply, upgradeDraft, useStore } from "@/lib/store";
import type { Filter } from "@/lib/store";
import type { Lang, OutletId, Review, Settings, Tone } from "@/lib/types";
import { Avatar, Countdown, Icon, ROUTE_OF, Stars, StatusPill, toApp, TypeText, useCopy, useNow } from "./bits";
import { MapsCard } from "./MapsCard";
import { ReadText } from "./ReadText";

const FILTERS: Filter[] = ["needs", "scheduled", "published", "all", "old"];
/** Reviews shown before "show more"; a long list would bury the page on a phone. */
const PAGE = 14;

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

const isPhone = () => typeof window !== "undefined" && window.matchMedia("(max-width: 899px)").matches;

export function Inbox({ lang }: { lang: Lang }) {
  const t = dict[lang];
  const reviews = useStore((s) => s.reviews);
  const settings = useStore((s) => s.settings);
  const filter = useStore((s) => s.filter);
  const outlet = useStore((s) => s.outlet);
  const selected = useStore((s) => s.selected);
  const query = useStore((s) => s.query);
  const topic = useStore((s) => s.topic);
  const detailOpen = useStore((s) => s.detailOpen);
  const demo = useStore((s) => s.demo);
  const ai = useStore((s) => s.ai);
  const now = useNow(20_000);
  const listRef = useRef<HTMLDivElement>(null);
  const [limit, setLimit] = useState(PAGE);

  const base = useMemo(() => {
    const words = query.trim().toLowerCase();
    return reviews.filter((review) => {
      if (outlet !== "all" && review.outlet !== outlet) return false;
      if (words && !`${review.author} ${review.text}`.toLowerCase().includes(words)) return false;
      if (topic && !(review.at > now - WEEK && analysisOf(review, settings).complaints.includes(topic))) return false;
      return true;
    });
  }, [reviews, outlet, query, topic, settings, now]);
  const counts = useMemo(() => Object.fromEntries(FILTERS.map((f) => [f, base.filter((review) => matches(review, f)).length])) as Record<Filter, number>, [base]);
  const list = useMemo(() => base.filter((review) => matches(review, filter)), [base, filter]);
  const current = reviews.find((review) => review.id === selected) || list[0];
  const waiting = useMemo(() => base.filter((review) => needsOwner(review) && review.id !== current?.id), [base, current?.id]);
  const narrowed = Boolean(query.trim() || topic || outlet !== "all");

  useEffect(() => {
    if (current) void upgradeDraft(current.id);
  }, [current?.id, ai]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setLimit(PAGE);
  }, [filter, outlet, query, topic]);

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
    setState({ selected: id, detailOpen: true }, false);
    if (isPhone()) toApp("instant");
  };
  const back = () => {
    setState({ detailOpen: false }, false);
    if (isPhone()) toApp("instant");
  };
  const clear = () => setState({ query: "", topic: undefined, outlet: "all", selected: undefined }, false);

  return (
    <div className={`inbox ${detailOpen && current ? "detail-open" : ""}`}>
      <section className="inbox-list" aria-label={t.tabInbox}>
        <div className="list-tools">
          <label className="search">
            <Icon name="search" size={15} />
            <input type="search" value={query} placeholder={t.searchPh} aria-label={t.searchPh} onChange={(event) => setState({ query: event.target.value.slice(0, 60), selected: undefined }, false)} />
            {query ? (
              <button type="button" aria-label={t.clear} onClick={() => setState({ query: "" }, false)}>
                <Icon name="x" size={13} />
              </button>
            ) : null}
          </label>
          <label className="outlet-pick">
            <span className="sr">{t.tOutlet}</span>
            <select value={outlet} onChange={(event) => setState({ outlet: event.target.value as OutletId | "all", selected: undefined }, false)}>
              <option value="all">{t.allOutlets}</option>
              {outlets.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.short}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="filters" role="tablist" aria-label={t.filterLabel}>
          {FILTERS.map((f) => (
            <button key={f} role="tab" aria-selected={filter === f} className={`chip ${filter === f ? "on" : ""} ${f === "needs" && counts.needs ? "hot" : ""}`} onClick={() => setState({ filter: f, selected: undefined }, false)}>
              {{ needs: t.fNeeds, scheduled: t.fScheduled, published: t.fPublished, all: t.fAll, old: t.fOld }[f]}
              <span className="chip-n">{counts[f]}</span>
            </button>
          ))}
        </div>
        {topic ? (
          <div className="topic-note">
            <span>
              <Icon name="chart" size={14} /> {t.topicNote(topicLabel[topic][lang])}
            </span>
            <button className="link" onClick={() => setState({ topic: undefined, selected: undefined }, false)}>
              {t.clear}
            </button>
          </div>
        ) : null}
        {filter === "old" && counts.old > 0 ? (
          <div className="old-banner">
            <p>{t.oldBanner(counts.old)}</p>
            <button className="btn btn-primary btn-sm" onClick={() => bulkAnswerOld()}>
              <Icon name="spark" size={15} /> {t.oldButton}
            </button>
          </div>
        ) : null}
        <div className="list-scroll" ref={listRef}>
          {list.length === 0 ? (
            <div className="empty">
              <span className={`empty-icon ${filter === "needs" && !narrowed ? "ok" : ""}`}>
                <Icon name={filter === "needs" && !narrowed ? "check" : "search"} size={20} />
              </span>
              <p>{narrowed ? t.emptySearch : filter === "needs" ? t.emptyNeeds : t.emptyList}</p>
              {narrowed ? (
                <button className="btn btn-line btn-sm" onClick={clear}>
                  {t.clearFilters}
                </button>
              ) : filter === "needs" && !demo ? (
                <button className="btn btn-line btn-sm" onClick={() => void playDemo()}>
                  <Icon name="play" size={14} /> {t.playShort}
                </button>
              ) : null}
            </div>
          ) : null}
          {list.slice(0, limit).map((review) => (
            <ListItem key={review.id} review={review} lang={lang} now={now} settings={settings} active={current?.id === review.id} onOpen={() => open(review.id)} />
          ))}
          {list.length > limit ? (
            <button className="list-more" onClick={() => setLimit((n) => n + 20)}>
              {t.listMore(list.length - limit)}
            </button>
          ) : null}
        </div>
      </section>

      <section className="inbox-detail" aria-live="polite">
        {current ? (
          <>
            <button className="back-btn" onClick={back}>
              <Icon name="back" size={16} /> {t.back}
            </button>
            <Detail
              key={current.id}
              review={current}
              lang={lang}
              settings={settings}
              waiting={waiting.length}
              onNext={
                waiting[0]
                  ? () => {
                      select(waiting[0]!.id);
                      if (isPhone()) toApp("instant");
                    }
                  : undefined
              }
            />
            <details className="preview-inline">
              <summary>
                <Icon name="eye" size={15} /> {t.mapsToggle}
                <Icon name="chevron" size={14} className="chev" />
              </summary>
              <MapsCard review={current} reviews={reviews} lang={lang} now={now} />
            </details>
          </>
        ) : (
          <div className="empty">
            <span className="empty-icon">
              <Icon name="inbox" size={20} />
            </span>
            <p>{t.pickReview}</p>
          </div>
        )}
      </section>

      <aside className="inbox-preview" aria-label={t.mapsTitle}>
        <h4 className="side-title">
          <Icon name="eye" size={14} /> {t.mapsTitle}
        </h4>
        {current ? <MapsCard review={current} reviews={reviews} lang={lang} now={now} /> : null}
      </aside>
    </div>
  );
}

function ListItem({ review, lang, now, settings, active, onOpen }: { review: Review; lang: Lang; now: number; settings: Settings; active: boolean; onOpen: () => void }) {
  const t = dict[lang];
  const analysis = analysisOf(review, settings);
  return (
    <button className={`item r-${ROUTE_OF[review.status]} ${active ? "active" : ""} ${review.live ? "is-live" : ""}`} data-id={review.id} aria-current={active ? "true" : undefined} onClick={onOpen}>
      <Avatar name={review.author} size={34} />
      <span className="item-body">
        <span className="item-top">
          <strong>{review.author}</strong>
          <span className="item-time">{ago(review.at, now, lang)}</span>
        </span>
        <span className="item-mid">
          <Stars value={review.stars} size={12} />
          <span className="outlet-tag">{outletById(review.outlet).short}</span>
          {review.photos ? (
            <span className="item-photo" title={t.photos(review.photos)}>
              <Icon name="camera" size={12} /> {review.photos}
            </span>
          ) : null}
        </span>
        <span className={`item-text ${review.text ? "" : "muted"}`}>{review.text || t.ratingOnly}</span>
        <span className="item-foot">
          <StatusPill status={review.status}>
            {t.status[review.status]}
            {review.status === "scheduled" && review.publishAt ? <Countdown until={review.publishAt} total={review.scheduledAt ? (review.publishAt - review.scheduledAt) / 1000 : settings.delaySeconds || 6} /> : null}
          </StatusPill>
          {analysis.risks.length && review.status !== "published" ? (
            <span className="risk-dot" title={t.riskTitle}>
              <Icon name="alert" size={12} />
            </span>
          ) : null}
          {review.draft?.mode === "ai" && review.status !== "unanswered" ? <span className="ai-tag">AI</span> : null}
        </span>
      </span>
    </button>
  );
}

/** A textarea that grows with its text, so a reply is never read through a scrollbar. */
function GrowArea({ value, onChange, onSubmit, label, autoFocus }: { value: string; onChange: (text: string) => void; onSubmit?: () => void; label: string; autoFocus?: boolean }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const fit = () => {
      node.style.height = "auto";
      node.style.height = `${node.scrollHeight + 2}px`;
    };
    fit();
    // on phones the detail pane is hidden until a review is opened, so measure again once it has a width
    let width = node.clientWidth;
    const watcher = new ResizeObserver(() => {
      if (node.clientWidth === width) return;
      width = node.clientWidth;
      fit();
    });
    watcher.observe(node);
    return () => watcher.disconnect();
  }, [value]);
  return (
    <textarea
      ref={ref}
      className="draft-box"
      value={value}
      rows={4}
      maxLength={1500}
      aria-label={label}
      autoFocus={autoFocus}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={(event) => {
        if (onSubmit && event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
          event.preventDefault();
          onSubmit();
        }
      }}
    />
  );
}

function Detail({ review, lang, settings, waiting, onNext }: { review: Review; lang: Lang; settings: Settings; waiting: number; onNext?: () => void }) {
  const t = dict[lang];
  const now = useNow(15_000);
  const pending = useStore((s) => Boolean(s.pending[review.id]));
  const fresh = useStore((s) => Boolean(s.fresh[review.id]));
  const filter = useStore((s) => s.filter);
  const analysis = analysisOf(review, settings);
  const outlet = outletById(review.outlet);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(review.reply?.text ?? "");
  const [copied, copy] = useCopy();
  const photos = photosFor(review, analysis);
  const routeKey = ROUTE_OF[review.status];

  const why = (() => {
    switch (review.status) {
      case "approval":
        return { icon: "pen" as const, title: t.whyApprovalTitle, text: t.whyApproval };
      case "escalated":
        return { icon: "shield" as const, title: t.whyEscalatedTitle, text: t.whyEscalated };
      case "scheduled":
        return { icon: "clock" as const, title: t.whyScheduledTitle, text: t.whyScheduled };
      case "published": {
        const by = review.reply!.by === "auto" ? t.byAuto : review.reply!.by === "owner" ? t.byOwner : t.byManual;
        return { icon: "check" as const, title: by, text: t.whyPublished(minutesLabel((review.reply!.at - review.at) / 60_000, lang)) };
      }
      case "unanswered":
        return { icon: "clock" as const, title: t.whyUnansweredTitle, text: t.whyUnanswered };
      default:
        return null;
    }
  })();

  const draft = review.draft;
  const open = review.status === "approval" || review.status === "escalated" || review.status === "scheduled";
  const hasTags = analysis.praise.length + analysis.complaints.length + analysis.risks.length > 0;

  return (
    <div className={`detail r-${routeKey}`}>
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
        <Stars value={review.stars} size={17} />
        <span>{ago(review.at, now, lang)}</span>
        {review.text ? <span className={`sent sent-${analysis.sentiment}`}>{t.sentiment[analysis.sentiment]}</span> : null}
        {review.text ? <span className="lang-tag">{analysis.lang === "id" ? "Bahasa Indonesia" : "English"}</span> : null}
      </div>
      <blockquote className={`detail-text ${review.text ? "" : "muted"}`}>
        {review.text ? <ReadText text={review.text} stars={review.stars} watchWords={settings.watchWords} lang={lang} reveal={review.live && review.status !== "published"} on={review.status !== "processing"} /> : t.ratingOnly}
      </blockquote>
      {photos.length ? (
        <div className="detail-photos">
          {photos.map((src) => (
            <img key={src} src={src} alt="" width={84} height={84} loading="lazy" decoding="async" />
          ))}
        </div>
      ) : null}

      {review.status === "processing" ? (
        <div className="reading">
          <span className="reading-dot" />
          <span className="reading-dot" />
          <span className="reading-dot" />
          <span>{t.heroCardReading}</span>
        </div>
      ) : hasTags ? (
        <div className="tags">
          <span className="tags-label">{t.readLabel}</span>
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
      ) : null}

      {why ? (
        <div className={`why why-${routeKey}`}>
          <span className="why-icon">
            <Icon name={why.icon} size={15} />
          </span>
          <p>
            <strong>{why.title}</strong> {why.text}
          </p>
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
              <span className={`mode ${draft.mode === "ai" ? "mode-ai" : ""}`} title={draft.mode === "ai" ? t.aiOnTip : t.aiOffTip}>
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
            <GrowArea value={draft.text} label={t.draftLabel} onChange={(value) => editDraft(review.id, value)} onSubmit={() => publishNow(review.id)} />
          )}
          <div className="editor-actions">
            <button className="btn btn-quiet btn-sm" disabled={pending} onClick={() => void rewrite(review.id, draft.tone)}>
              <Icon name="refresh" size={15} /> {t.rewrite}
            </button>
            <button className="btn btn-quiet btn-sm" disabled={pending} onClick={() => copy(draft.text)}>
              <Icon name={copied ? "check" : "copy"} size={15} /> {copied ? t.copied : t.copy}
            </button>
            <span className="grow" />
            {review.status === "scheduled" && review.publishAt ? (
              <>
                <span className="sched-note">
                  {t.publishesIn} <Countdown until={review.publishAt} total={review.scheduledAt ? (review.publishAt - review.scheduledAt) / 1000 : settings.delaySeconds || 6} />
                </span>
                <button className="btn btn-line btn-sm" onClick={() => hold(review.id)}>
                  <Icon name="pause" size={15} /> {t.hold}
                </button>
                <button className="btn btn-primary btn-sm" disabled={pending} onClick={() => publishNow(review.id)}>
                  <Icon name="send" size={15} /> {t.publishNow}
                </button>
              </>
            ) : (
              <button className="btn btn-primary" disabled={pending || !draft.text.trim()} onClick={() => publishNow(review.id)}>
                <Icon name="send" size={16} /> {t.publish}
              </button>
            )}
          </div>
          <p className="editor-hint">{t.editorHint}</p>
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
              <span className="editor-mini">
                <button className="btn btn-quiet btn-sm" onClick={() => copy(review.reply!.text)}>
                  <Icon name={copied ? "check" : "copy"} size={15} /> {copied ? t.copied : t.copy}
                </button>
                <button
                  className="btn btn-quiet btn-sm"
                  onClick={() => {
                    setText(review.reply!.text);
                    setEditing(true);
                  }}
                >
                  <Icon name="edit" size={15} /> {t.edit}
                </button>
              </span>
            ) : null}
          </div>
          {editing ? (
            <>
              <GrowArea value={text} label={t.replyLabel} onChange={setText} autoFocus />
              <div className="editor-actions">
                <span className="grow" />
                <button className="btn btn-line btn-sm" onClick={() => setEditing(false)}>
                  {t.cancel}
                </button>
                <button
                  className="btn btn-primary btn-sm"
                  disabled={!text.trim()}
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
        <div className="editor-actions solo">
          <button className="btn btn-primary" onClick={() => startReply(review.id)}>
            <Icon name="spark" size={16} /> {t.writeReply}
          </button>
        </div>
      ) : null}

      {review.status === "published" && filter === "needs" && onNext ? (
        <button className="next-up" onClick={onNext}>
          <span>
            <strong>{t.nextTitle}</strong> {t.nextLeft(waiting)}
          </span>
          <Icon name="arrow" size={18} />
        </button>
      ) : null}
    </div>
  );
}
