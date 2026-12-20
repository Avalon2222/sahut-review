"use client";

import { business, outletById } from "@/data/business";
import { ago, dict } from "@/lib/i18n";
import { listing } from "@/lib/stats";
import type { Lang, Review } from "@/lib/types";
import { Avatar, Icon, Stars, TypeText } from "./bits";

/**
 * A neutral, made-up "business listing" look: how the review and the owner's reply
 * appear to the public. Deliberately not a copy of any real Maps app.
 */
export function MapsCard({ review, reviews, lang, now, animate, compact }: { review: Review; reviews: Review[]; lang: Lang; now: number; animate?: boolean; compact?: boolean }) {
  const t = dict[lang];
  const outlet = outletById(review.outlet);
  const stats = listing(reviews, review.outlet);
  const reply = review.reply?.text ?? review.draft?.text;
  const isPreview = !review.reply;
  return (
    <div className={`maps ${compact ? "maps-compact" : ""}`}>
      <div className="maps-head">
        <div className="maps-photo" aria-hidden>
          <span className="maps-photo-glow" />
          <span className="maps-photo-sign">{business.name}</span>
        </div>
        <div className="maps-title">
          <strong>{outlet.name}</strong>
          <span className="maps-rating">
            <b>{stats.avg.toFixed(1).replace(".", lang === "id" ? "," : ".")}</b>
            <Stars value={stats.avg} size={12} />
            <span>({stats.count})</span>
          </span>
          <span className="maps-sub">{business.category[lang]}</span>
          <span className="maps-sub">
            <span className="maps-open">{t.openNow}</span> · {business.hours}
          </span>
          <span className="maps-sub">
            <Icon name="pin" size={12} /> {outlet.address}
          </span>
        </div>
      </div>
      <div className="maps-tabs" aria-hidden>
        <span>{t.overview}</span>
        <span className="on">{t.reviewsTab}</span>
      </div>
      <article className="maps-review">
        <header>
          <Avatar name={review.author} size={32} />
          <div>
            <strong>{review.author}</strong>
            <span>
              {t.reviewsCount(review.authorReviews)}
              {review.photos ? ` · ${t.photos(review.photos)}` : ""}
            </span>
          </div>
        </header>
        <div className="maps-meta">
          <Stars value={review.stars} size={13} />
          <span>{ago(review.at, now, lang)}</span>
        </div>
        {review.text ? <p className="maps-text">{review.text}</p> : null}
        {review.photos ? (
          <div className="maps-photos" aria-hidden>
            {Array.from({ length: Math.min(3, review.photos) }, (_, i) => (
              <span key={i} className={`maps-ph maps-ph-${i}`} />
            ))}
          </div>
        ) : null}
        {reply ? (
          <div className={`maps-reply ${isPreview ? "is-preview" : ""}`}>
            <div className="maps-reply-head">
              <strong>{t.ownerReply}</strong>
              <span>{isPreview ? t.mapsPreview : ago(review.reply!.at, now, lang)}</span>
            </div>
            <p>
              <TypeText text={reply} animate={animate} />
            </p>
          </div>
        ) : null}
      </article>
      {!compact ? <p className="maps-note">{t.mapsNote}</p> : null}
    </div>
  );
}
