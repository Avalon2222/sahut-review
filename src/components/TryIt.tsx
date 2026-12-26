"use client";

import { useEffect, useRef, useState } from "react";
import { business, outletById, outlets, topicLabel } from "@/data/business";
import { listingPhotos } from "@/data/photos";
import { dict } from "@/lib/i18n";
import { analysisOf } from "@/lib/pipeline";
import { listing } from "@/lib/stats";
import { addReview, openReview, publishNow, useStore } from "@/lib/store";
import type { Lang, OutletId, Review } from "@/lib/types";
import { Countdown, Icon, ROUTE_OF, Stars, TypeText } from "./bits";
import { ReadText } from "./ReadText";

type Stage = "idle" | "reading" | "deciding" | "writing" | "done";
const STEPS = ["reading", "deciding", "writing"] as const;
const STAR = "M10 1.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L10 14.9l-5.2 2.7 1-5.8L1.6 7.7l5.8-.8z";

export function TryIt({ lang }: { lang: Lang }) {
  const t = dict[lang];
  const reviews = useStore((s) => s.reviews);
  const settings = useStore((s) => s.settings);
  const [name, setName] = useState("");
  const [outlet, setOutlet] = useState<OutletId>("prawirotaman");
  const [stars, setStars] = useState<number>(4);
  const [hoverStars, setHoverStars] = useState(0);
  const [text, setText] = useState("");
  const [stage, setStage] = useState<Stage>("idle");
  const [resultId, setResultId] = useState<string>();
  const [error, setError] = useState("");
  const outRef = useRef<HTMLDivElement>(null);
  const result = reviews.find((review) => review.id === resultId);
  const stats = listing(reviews, outlet);
  const busy = stage !== "idle" && stage !== "done";

  useEffect(() => {
    if (stage === "idle" || stage === "done") return;
    const timer = window.setInterval(() => setStage((s) => (s === "done" || s === "idle" ? s : STEPS[Math.min(2, STEPS.indexOf(s) + 1)]!)), 800);
    return () => window.clearInterval(timer);
  }, [stage]);

  const submit = async () => {
    if (text.trim().split(/\s+/).filter(Boolean).length < 3) {
      setError(t.tNeedText);
      return;
    }
    setError("");
    setStage("reading");
    setResultId(undefined);
    // on phones the answer appears below the form, so bring it into view
    if (window.matchMedia("(max-width: 899px)").matches) window.setTimeout(() => outRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
    const placed = await addReview({ author: name.trim().slice(0, 40) || t.tGuest, outlet, stars: stars as Review["stars"], text: text.trim().slice(0, 800), photos: 0, authorReviews: 1 }, { delaySeconds: 8, quiet: true });
    if (!placed) {
      setStage("idle");
      return;
    }
    setResultId(placed.id);
    setStage("done");
  };

  // a demo reset removes the review this panel was showing
  useEffect(() => {
    if (stage === "done" && !result) setStage("idle");
  }, [stage, result]);

  const again = () => {
    setStage("idle");
    setText("");
    setResultId(undefined);
  };

  const shown = hoverStars || stars;
  const analysis = result ? analysisOf(result, settings) : null;
  const routeKey = result ? (ROUTE_OF[result.status] as "auto" | "owner" | "held") : "auto";
  const outcome = result
    ? result.status === "escalated"
      ? { title: t.routeHeld, text: t.tResultEscalated, icon: "shield" as const }
      : result.status === "approval"
        ? { title: t.routeOwner, text: t.tResultApproval, icon: "pen" as const }
        : result.status === "scheduled"
          ? { title: t.routeAuto, text: t.tResultScheduled, icon: "clock" as const }
          : { title: result.reply?.by === "owner" ? t.byOwner.replace(/,$/, "") : t.routeAuto, text: t.tResultAuto, icon: "check" as const }
    : null;
  const reply = result?.reply?.text ?? result?.draft?.text ?? "";

  return (
    <div className="try">
      <form
        className="try-form"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <div className="try-place">
          <img src={outlet === "kaliurang" ? listingPhotos.cover : listingPhotos.interior} alt="" width={960} height={600} loading="lazy" decoding="async" />
          <div className="try-place-info">
            <strong>{outletById(outlet).name}</strong>
            <span>
              <b>{stats.avg.toFixed(1).replace(".", lang === "id" ? "," : ".")}</b> <Stars value={stats.avg} size={12} /> ({stats.count}) · {business.category[lang]}
            </span>
          </div>
        </div>
        <div className="try-fields">
          <div className="field">
            <span className="field-label">{t.tStars}</span>
            <div className="star-pick" role="radiogroup" aria-label={t.tStars} onMouseLeave={() => setHoverStars(0)}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button type="button" key={n} role="radio" aria-checked={stars === n} className={n <= shown ? "on" : ""} onMouseEnter={() => setHoverStars(n)} onFocus={() => setHoverStars(0)} onClick={() => setStars(n)} aria-label={t.tStarLabel(n)}>
                  <svg viewBox="0 0 20 20" width="34" height="34" aria-hidden>
                    <path d={STAR} />
                  </svg>
                </button>
              ))}
              <span className="star-word">{t.starWords[shown - 1]}</span>
            </div>
          </div>
          <label className="field">
            <span className="field-label">{t.tText}</span>
            <textarea
              className="input"
              rows={4}
              maxLength={800}
              value={text}
              placeholder={t.tTextPh}
              onChange={(event) => {
                setText(event.target.value);
                if (error) setError("");
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && (event.metaKey || event.ctrlKey) && !busy) {
                  event.preventDefault();
                  void submit();
                }
              }}
            />
          </label>
          <div className="samples">
            <span>{t.tSamples}</span>
            {t.samples.map((sample) => (
              <button
                type="button"
                key={sample.label}
                className="chip"
                onClick={() => {
                  setText(sample.text);
                  setStars(sample.stars);
                  setError("");
                }}
              >
                {sample.label}
              </button>
            ))}
          </div>
          <div className="row2">
            <label className="field">
              <span className="field-label">{t.tName}</span>
              <input className="input" value={name} maxLength={40} placeholder={t.tNamePh} autoComplete="off" onChange={(event) => setName(event.target.value)} />
            </label>
            <label className="field">
              <span className="field-label">{t.tOutlet}</span>
              <select className="input" value={outlet} onChange={(event) => setOutlet(event.target.value as OutletId)}>
                {outlets.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.short}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {error ? (
            <p className="form-error" role="alert">
              {error}
            </p>
          ) : null}
          <div className="try-submit">
            <button className="btn btn-primary" type="submit" disabled={busy}>
              <Icon name="send" size={16} /> {busy ? t.tSending : t.tSubmit}
            </button>
            <small>
              <Icon name="lock" size={12} /> {t.tPrivacy}
            </small>
          </div>
        </div>
      </form>

      <div className={`try-out stage-${stage} ${result ? `r-${routeKey}` : ""}`} ref={outRef} aria-live="polite">
        <span className="label">{t.tOwnerSide}</span>
        <ol className="steps">
          {STEPS.map((step, index) => {
            const at = stage === "done" ? 3 : stage === "idle" ? -1 : STEPS.indexOf(stage as (typeof STEPS)[number]);
            const state = index < at ? "done" : index === at ? "now" : "";
            return (
              <li key={step} className={state}>
                <span className="step-dot">{state === "done" ? <Icon name="check" size={12} /> : index + 1}</span>
                <span>{{ reading: t.tStepRead, deciding: t.tStepDecide, writing: t.tStepWrite }[step]}</span>
              </li>
            );
          })}
        </ol>

        {stage === "idle" ? (
          <div className="try-empty">
            <p>{t.tIdle}</p>
            <ul>
              <li className="r-auto">
                <i /> {t.tIdleAuto}
              </li>
              <li className="r-owner">
                <i /> {t.tIdleOwner}
              </li>
              <li className="r-held">
                <i /> {t.tIdleHeld}
              </li>
            </ul>
          </div>
        ) : null}

        {busy ? (
          <div className="try-wait">
            <span className="reading-dot" />
            <span className="reading-dot" />
            <span className="reading-dot" />
          </div>
        ) : null}

        {stage === "done" && result && outcome && analysis ? (
          <div className="try-result">
            <div className={`verdict r-${routeKey}`}>
              <span className="verdict-icon">
                <Icon name={outcome.icon} size={17} />
              </span>
              <div>
                <strong>{outcome.title}</strong>
                <p>{outcome.text}</p>
              </div>
              {result.status === "scheduled" && result.publishAt ? <Countdown until={result.publishAt} total={result.scheduledAt ? (result.publishAt - result.scheduledAt) / 1000 : 8} /> : null}
            </div>
            <div className="try-read">
              <span className="label">{t.readLabel}</span>
              <p>
                <ReadText text={result.text} stars={result.stars} watchWords={settings.watchWords} lang={lang} reveal />
              </p>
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
                {analysis.praise.length + analysis.complaints.length + analysis.risks.length === 0 ? <span className="tag">{t.tNoTags}</span> : null}
              </div>
            </div>
            <div className={`try-reply ${result.reply ? "" : "is-draft"}`}>
              <div className="try-reply-head">
                <strong>{result.reply ? t.ownerReply : t.draftLabel}</strong>
                <span className={`mode ${(result.reply?.mode ?? result.draft?.mode) === "ai" ? "mode-ai" : ""}`}>
                  {(result.reply?.mode ?? result.draft?.mode) === "ai" ? (
                    <>
                      <Icon name="spark" size={12} /> {t.modeAi}
                    </>
                  ) : (
                    t.modeQuick
                  )}
                </span>
              </div>
              <p>
                <TypeText text={reply} animate key={result.id} />
              </p>
            </div>
            <div className="try-actions">
              {result.status === "approval" || result.status === "escalated" ? (
                <button className="btn btn-primary btn-sm" onClick={() => publishNow(result.id)}>
                  <Icon name="send" size={15} /> {t.tApprove}
                </button>
              ) : null}
              <a className="btn btn-line btn-sm" href="#workspace" onClick={() => openReview(result.id)}>
                <Icon name="inbox" size={15} /> {t.tOpenInbox}
              </a>
              <button className="btn btn-quiet btn-sm" onClick={again}>
                <Icon name="refresh" size={15} /> {t.tAgain}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
