"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode, RefObject } from "react";
import type { Status } from "@/lib/types";

/** Initial circles like the ones a listing shows for reviewers without a photo. */
const PALETTE = ["#b4491c", "#0f766e", "#2850c8", "#7a3fc4", "#b3246b", "#55730f", "#a5610a", "#0e7490", "#5b5bd6", "#4b5a70"];

export function hue(name: string) {
  let h = 0;
  for (const char of name) h = (h * 31 + char.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length]!;
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] || "") + (parts[1]?.[0] || "")).toUpperCase() || "?";
}

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  return (
    <span className="avatar" style={{ width: size, height: size, background: hue(name), fontSize: Math.round(size * 0.38) }} aria-hidden>
      {initials(name)}
    </span>
  );
}

const STAR = "M10 1.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L10 14.9l-5.2 2.7 1-5.8L1.6 7.7l5.8-.8z";

export function Stars({ value, size = 14, label }: { value: number; size?: number; label?: string }) {
  const uid = useId().replace(/:/g, "");
  return (
    <span className="stars" role="img" aria-label={label || `${value} / 5`}>
      {[1, 2, 3, 4, 5].map((n) => {
        const fill = Math.max(0, Math.min(1, value - n + 1));
        if (fill >= 0.95 || fill <= 0.05)
          return (
            <svg key={n} width={size} height={size} viewBox="0 0 20 20" aria-hidden>
              <path d={STAR} className={fill >= 0.95 ? "star-on" : "star-off"} />
            </svg>
          );
        return (
          <svg key={n} width={size} height={size} viewBox="0 0 20 20" aria-hidden>
            <defs>
              <clipPath id={`${uid}-${n}`}>
                <rect x="0" y="0" width={20 * fill} height="20" />
              </clipPath>
            </defs>
            <path d={STAR} className="star-off" />
            <path d={STAR} className="star-on" clipPath={`url(#${uid}-${n})`} />
          </svg>
        );
      })}
    </span>
  );
}

/** One star glyph, for "4,2 ★" style numbers where a font star would look off. */
export function Star({ size = 12, className }: { size?: number; className?: string }) {
  return (
    <svg className={`star-one ${className || ""}`} width={size} height={size} viewBox="0 0 20 20" aria-hidden>
      <path d={STAR} className="star-on" />
    </svg>
  );
}

/** The three routes a review can take, plus the states around them. */
export const ROUTE_OF: Record<Status, "auto" | "owner" | "held" | "idle" | "busy"> = {
  processing: "busy",
  scheduled: "auto",
  published: "auto",
  approval: "owner",
  escalated: "held",
  unanswered: "idle",
};

const STATUS_ICON: Record<Status, IconName> = { processing: "spark", scheduled: "clock", approval: "pen", escalated: "shield", published: "check", unanswered: "dash" };

export function StatusPill({ status, children }: { status: Status; children: ReactNode }) {
  return (
    <span className={`pill pill-${status}`}>
      <Icon name={STATUS_ICON[status]} size={12} />
      {children}
    </span>
  );
}

/** Types text out once when `animate` is true; otherwise shows it at once. */
export function TypeText({ text, animate, onDone, speed = 14 }: { text: string; animate?: boolean; onDone?: () => void; speed?: number }) {
  const [shown, setShown] = useState(animate ? 0 : text.length);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (!animate) {
      setShown(text.length);
      return;
    }
    setShown(0);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setShown(text.length);
      done.current?.();
      return;
    }
    let i = 0;
    const step = Math.max(1, Math.round(text.length / 160));
    const timer = window.setInterval(() => {
      i = Math.min(text.length, i + step);
      setShown(i);
      if (i >= text.length) {
        window.clearInterval(timer);
        done.current?.();
      }
    }, speed);
    return () => window.clearInterval(timer);
  }, [text, animate, speed]);
  return (
    <>
      {text.slice(0, shown)}
      {shown < text.length ? <span className="caret" aria-hidden /> : null}
    </>
  );
}

export function useNow(interval = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), interval);
    return () => window.clearInterval(timer);
  }, [interval]);
  return now;
}

/** True while the element is on screen and the tab is visible; animations rest otherwise. */
export function useOnScreen(ref: RefObject<Element | null>, margin = "0px") {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    let inView = true;
    const update = () => setOn(inView && document.visibilityState === "visible");
    const observer = new IntersectionObserver(
      ([entry]) => {
        inView = Boolean(entry?.isIntersecting);
        update();
      },
      { rootMargin: margin },
    );
    observer.observe(node);
    document.addEventListener("visibilitychange", update);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, [ref, margin]);
  return on;
}

export function Countdown({ until, total }: { until: number; total: number }) {
  const now = useNow(250);
  const left = Math.max(0, until - now);
  const sec = Math.ceil(left / 1000);
  const frac = total > 0 ? Math.min(1, left / (total * 1000)) : 0;
  const r = 7;
  const c = 2 * Math.PI * r;
  return (
    <span className="countdown">
      <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
        <circle cx="9" cy="9" r={r} fill="none" stroke="currentColor" strokeOpacity=".22" strokeWidth="2.2" />
        <circle cx="9" cy="9" r={r} fill="none" stroke="currentColor" strokeWidth="2.2" strokeDasharray={c} strokeDashoffset={c * (1 - frac)} transform="rotate(-90 9 9)" strokeLinecap="round" />
      </svg>
      <b>
        {Math.floor(sec / 60)}:{String(sec % 60).padStart(2, "0")}
      </b>
    </span>
  );
}

export type IconName =
  | "spark"
  | "check"
  | "clock"
  | "alert"
  | "pin"
  | "play"
  | "stop"
  | "wa"
  | "refresh"
  | "edit"
  | "back"
  | "inbox"
  | "chart"
  | "bolt"
  | "send"
  | "pen"
  | "shield"
  | "x"
  | "plus"
  | "reply"
  | "pause"
  | "camera"
  | "search"
  | "copy"
  | "undo"
  | "menu"
  | "arrow"
  | "arrow-up-right"
  | "chevron"
  | "dash"
  | "eye"
  | "store"
  | "sliders"
  | "globe"
  | "lock";

const PATHS: Record<IconName, ReactNode> = {
  spark: <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" fill="currentColor" stroke="none" />,
  check: <path d="M5 12.5l4.2 4.2L19 7" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  alert: (
    <>
      <path d="M12 3.5l9 16H3z" />
      <path d="M12 10v4M12 17v.5" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0113 0c0 5-6.5 11-6.5 11z" />
      <circle cx="12" cy="10" r="2.3" />
    </>
  ),
  play: <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />,
  stop: <rect x="7" y="7" width="10" height="10" rx="1.5" fill="currentColor" />,
  pause: <path d="M8.5 6v12M15.5 6v12" />,
  wa: <path d="M12 3.2a8.7 8.7 0 00-7.5 13.2L3.4 20.6l4.3-1.1A8.7 8.7 0 1012 3.2zm4.7 12.2c-.2.6-1.2 1.1-1.7 1.2-.4.1-1 .1-1.6-.1-.4-.1-.9-.3-1.5-.6-2.6-1.1-4.3-3.8-4.4-4-.1-.2-1-1.4-1-2.6s.6-1.8.9-2.1c.2-.2.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 1.9c.1.1.1.3 0 .5l-.3.5-.4.4c-.1.1-.3.3-.1.6.2.3.7 1.2 1.6 2 1.1 1 2 1.3 2.3 1.4.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.6-.1l1.8.9c.3.1.4.2.5.3.1.2.1.7-.1 1.3z" fill="currentColor" stroke="none" />,
  refresh: <path d="M19 12a7 7 0 11-2.1-5M19 4v4h-4" />,
  edit: <path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />,
  pen: <path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />,
  back: <path d="M15 5l-7 7 7 7" />,
  inbox: <path d="M4 13l2.5-7.5h11L20 13v6H4zM4 13h4.5l1.5 2.5h4l1.5-2.5H20" />,
  chart: <path d="M4 20V10M10 20V4M16 20v-7M21 20H3" />,
  bolt: <path d="M13 3L5 13.5h6L10 21l8-10.5h-6z" />,
  send: <path d="M4 12l16-8-6 16-2.5-6.5z" />,
  shield: <path d="M12 3l7.5 3v5.5c0 4.8-3.2 8.2-7.5 9.5-4.3-1.3-7.5-4.7-7.5-9.5V6z" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  plus: <path d="M12 5v14M5 12h14" />,
  reply: <path d="M10 8V4.5L3.5 11l6.5 6.5V14c4.5 0 7.7 1.3 10 5-1-5.5-4-10-10-11z" />,
  camera: (
    <>
      <path d="M4 8h3.5L9 5.5h6L16.5 8H20v11H4z" />
      <circle cx="12" cy="13" r="3.2" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4.5 4.5" />
    </>
  ),
  copy: (
    <>
      <rect x="8.5" y="8.5" width="11" height="11" rx="2" />
      <path d="M15.5 8.5v-2a2 2 0 00-2-2h-7a2 2 0 00-2 2v7a2 2 0 002 2h2" />
    </>
  ),
  undo: <path d="M8 5L3.5 9.5 8 14M4 9.5h10a6 6 0 010 12h-3" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  arrow: <path d="M4 12h15M13 6l6 6-6 6" />,
  "arrow-up-right": <path d="M7 17L17 7M9 7h8v8" />,
  chevron: <path d="M9 5l7 7-7 7" />,
  dash: <path d="M6 12h12" />,
  eye: (
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="2.8" />
    </>
  ),
  store: <path d="M4 10l1.5-5.5h13L20 10M4 10v9.5h16V10M4 10h16M9.5 19.5v-5h5v5" />,
  sliders: <path d="M5 7h7M16 7h3M5 12h2M11 12h8M5 17h9M18 17h1M14 5v4M9 10v4M16 15v4" />,
  globe: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5c2.5 2.6 2.5 14.4 0 17M12 3.5c-2.5 2.6-2.5 14.4 0 17" />
    </>
  ),
  lock: (
    <>
      <rect x="5.5" y="11" width="13" height="9" rx="2" />
      <path d="M8.5 11V8a3.5 3.5 0 017 0v3" />
    </>
  ),
};

export function Icon({ name, size = 18, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {PATHS[name]}
    </svg>
  );
}

/** The Sahut mark: a speech bubble that is also a map pin, holding a star. */
export function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <path d="M14 3h12a10 10 0 0 1 10 10v6a10 10 0 0 1-10 10h-1.4L20 37.5 15.4 29H14A10 10 0 0 1 4 19v-6A10 10 0 0 1 14 3z" fill="#11203a" />
      <path d={STAR} fill="#f6b21a" transform="translate(12.4 8.2) scale(.76)" />
    </svg>
  );
}

/** Brings the owner's app window under the sticky header. */
export function toApp(behavior: "smooth" | "instant" = "smooth") {
  document.getElementById("app")?.scrollIntoView({ behavior, block: "start" });
}

/** Copies text and reports back for a short "copied" state. */
export function useCopy(): [boolean, (text: string) => void] {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const copy = (text: string) => {
    const done = () => {
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1800);
    };
    const fallback = () => {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      try {
        document.execCommand("copy");
        done();
      } catch {
        /* nothing more to try */
      }
      area.remove();
    };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(done, fallback);
    else fallback();
  };
  return [copied, copy];
}
