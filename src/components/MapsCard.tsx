"use client";

import { business, outletById } from "@/data/business";
import { listingPhotos, photosFor } from "@/data/photos";
import { ago, dict } from "@/lib/i18n";
import { analysisOf } from "@/lib/pipeline";
import { listing } from "@/lib/stats";
import { useStore } from "@/lib/store";
import type { Lang, Review } from "@/lib/types";
import { Avatar, Icon, Star, Stars, TypeText } from "./bits";

/**
 * How the review and the owner's reply look to the public, on a made-up business
 * listing. Deliberately Sahut's own layout, not a copy of any real Maps app.
 */
export function MapsCard({ review, reviews, lang, now, animate, compact }: { review: Review; reviews: Review[]; lang: Lang; now: number; animate?: boolean; compact?: boolean }) {
  const t = dict[lang];
  const settings = useStore((s) => s.settings);
  const outlet = outletById(review.outlet);
  const stats = listing(reviews, review.outlet);
  const reply = review.reply?.text ?? review.draft?.text;
  const isPreview = !review.reply;
  const photos = photosFor(review, analysisOf(review, settings));
  const most = Math.max(1, ...stats.stars);
  const rating = stats.avg.toFixed(1).replace(".", lang === "id" ? "," : ".");
  return (
    <div className={`maps ${compact ? "maps-compact" : ""}`}>
      <div className="maps-cover">
        <img src={review.outlet === "kaliurang" ? listingPhotos.cover : listingPhotos.interior} alt="" width={960} height={600} loading="lazy" decoding="async" />
        <span className="maps-cover-tag">
          <Icon name="camera" size={12} /> {t.mapsPhotos}
        </span>
      </div>
      <div className="maps-info">
        <strong className="maps-name">{outlet.name}</strong>
        <span className="maps-rating">
          <b>{rating}</b>
          <Stars value={stats.avg} size={13} />
          <span>({stats.count})</span>
        </span>
        <span className="maps-sub maps-line">
          {business.category[lang]} ·{" "}
          <span className="maps-hours">
            <span className="maps-open">{t.openNow}</span> · {business.hours}
          </span>
        </span>
        <span className="maps-sub">
          <Icon name="pin" size={12} /> {outlet.address}
        </span>
      </div>
      {!compact ? (
        <div className="maps-hist" role="img" aria-label={`${rating} / 5, ${t.reviewsCount(stats.count)}`}>
          {[5, 4, 3, 2, 1].map((star) => (
            <span key={star} className="maps-hist-row">
              <i>{star}</i>
              <Star size={10} />
              <span className="maps-hist-bar">
                <span style={{ width: `${(stats.stars[star - 1]! / most) * 100}%` }} />
              </span>
            </span>
          ))}
        </div>
      ) : null}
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
        {photos.length ? (
          <div className="maps-photos">
            {photos.map((src) => (
              <img key={src} src={src} alt="" width={72} height={72} loading="lazy" decoding="async" />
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
        ) : (
          <div className="maps-reply is-empty">
            <span>{t.mapsNoReply}</span>
          </div>
        )}
      </article>
      {!compact ? <p className="maps-note">{t.mapsNote}</p> : null}
    </div>
  );
}
