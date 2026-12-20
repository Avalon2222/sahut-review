"use client";

import { useEffect, useState } from "react";
import { outlets } from "@/data/business";
import { dict } from "@/lib/i18n";
import { addReview, publishNow, select, setState, useStore } from "@/lib/store";
import type { Lang, OutletId, Review } from "@/lib/types";
import { Countdown, Icon, Stars } from "./bits";
import { MapsCard } from "./MapsCard";

type Stage = "idle" | "reading" | "deciding" | "writing" | "done";

export function TryIt({ lang }: { lang: Lang }) {
  const t = dict[lang];
  const reviews = useStore((s) => s.reviews);
  const [name, setName] = useState("");
  const [outlet, setOutlet] = useState<OutletId>("prawirotaman");
  const [stars, setStars] = useState<number>(4);
  const [text, setText] = useState("");
  const [stage, setStage] = useState<Stage>("idle");
  const [resultId, setResultId] = useState<string>();
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const result = reviews.find((review) => review.id === resultId);

  useEffect(() => {
    if (stage === "idle" || stage === "done") return;
    const steps: Stage[] = ["reading", "deciding", "writing"];
    const timer = window.setInterval(() => setStage((s) => (s === "done" ? s : steps[Math.min(2, steps.indexOf(s) + 1)]!)), 900);
    return () => window.clearInterval(timer);
  }, [stage]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const submit = async () => {
    if (text.trim().split(/\s+/).length < 3) {
      setError(t.tNeedText);
      return;
    }
    setError("");
    setStage("reading");
    setResultId(undefined);
    const placed = await addReview({ author: name.trim().slice(0, 40) || (lang === "id" ? "Tamu" : "Guest"), outlet, stars: stars as Review["stars"], text: text.trim().slice(0, 800), photos: 0, authorReviews: 1 }, { delaySeconds: 8 });
    setResultId(placed?.id);
    setStage("done");
  };

  const outcome = result
    ? result.status === "escalated"
      ? { cls: "esc", icon: "shield" as const, text: t.tResultEscalated }
      : result.status === "approval"
        ? { cls: "appr", icon: "pen" as const, text: t.tResultApproval }
        : { cls: "pub", icon: "check" as const, text: t.tResultAuto }
    : null;

  return (
    <div className="try">
      <form
        className="card try-form"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <div className="row2">
          <label>
            <span>{t.tName}</span>
            <input className="input" value={name} maxLength={40} placeholder={t.tNamePh} onChange={(event) => setName(event.target.value)} />
          </label>
          <label>
            <span>{t.tOutlet}</span>
            <select className="input" value={outlet} onChange={(event) => setOutlet(event.target.value as OutletId)}>
              {outlets.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.short}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="field">
          <span>{t.tStars}</span>
          <div className="star-pick" role="radiogroup" aria-label={t.tStars}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button type="button" key={n} role="radio" aria-checked={stars === n} className={n <= stars ? "on" : ""} onClick={() => setStars(n)} aria-label={`${n}`}>
                <svg viewBox="0 0 20 20" width="30" height="30" aria-hidden>
                  <path d="M10 1.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L10 14.9l-5.2 2.7 1-5.8L1.6 7.7l5.8-.8z" fill="currentColor" />
                </svg>
              </button>
            ))}
          </div>
        </div>
        <label className="field">
          <span>{t.tText}</span>
          <textarea className="input" rows={4} maxLength={800} value={text} placeholder={t.tTextPh} onChange={(event) => setText(event.target.value)} />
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
              }}
            >
              {sample.label}
            </button>
          ))}
        </div>
        {error ? <p className="form-error">{error}</p> : null}
        <div className="try-submit">
          <button className="btn btn-amber" type="submit" disabled={stage !== "idle" && stage !== "done"}>
            <Icon name="send" size={16} /> {t.tSubmit}
          </button>
          <small>{t.tPrivacy}</small>
        </div>
      </form>

      <div className="try-out">
        {stage === "idle" ? (
          <div className="try-empty">
            <Stars value={stars} size={22} />
            <p>{t.tLead}</p>
          </div>
        ) : stage !== "done" ? (
          <ol className="steps">
            {(["reading", "deciding", "writing"] as Stage[]).map((step) => {
              const order = ["reading", "deciding", "writing"];
              const state = order.indexOf(step) < order.indexOf(stage) ? "done" : step === stage ? "now" : "";
              return (
                <li key={step} className={state}>
                  <span className="step-dot">{state === "done" ? <Icon name="check" size={13} /> : null}</span>
                  {{ reading: t.tStepRead, deciding: t.tStepDecide, writing: t.tStepWrite }[step as "reading" | "deciding" | "writing"]}
                </li>
              );
            })}
          </ol>
        ) : result ? (
          <div className="try-result">
            {outcome ? (
              <div className={`why why-${outcome.cls}`}>
                <Icon name={outcome.icon} size={16} />
                <span>{outcome.text}</span>
                {result.status === "scheduled" && result.publishAt ? <Countdown until={result.publishAt} total={8} /> : null}
              </div>
            ) : null}
            <MapsCard review={result} reviews={reviews} lang={lang} now={now} animate compact />
            <div className="try-actions">
              {result.status === "approval" ? (
                <button className="btn btn-amber btn-sm" onClick={() => publishNow(result.id)}>
                  <Icon name="send" size={15} /> {t.publish}
                </button>
              ) : null}
              <a
                className="btn btn-ghost btn-sm"
                href="#workspace"
                onClick={() => {
                  select(result.id);
                  setState({ tab: "inbox", filter: "all" }, false);
                }}
              >
                <Icon name="inbox" size={15} /> {t.tOpenInbox}
              </a>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setStage("idle");
                  setText("");
                }}
              >
                {t.tAgain}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
