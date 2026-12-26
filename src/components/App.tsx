"use client";

import { useEffect, useRef, useState } from "react";
import { business, defaultSettings } from "@/data/business";
import { photoCredits } from "@/data/photos";
import { seedReviews } from "@/data/reviews";
import { dict, STUDIO_URL } from "@/lib/i18n";
import { route } from "@/lib/pipeline";
import { DAY } from "@/lib/seed";
import { boot, dismiss, openReview, setState, useStore } from "@/lib/store";
import type { Tab } from "@/lib/store";
import type { Lang } from "@/lib/types";
import { Icon, Logo, toApp } from "./bits";
import type { IconName } from "./bits";
import { Hero, HERO_NOW, heroSeed } from "./Hero";
import { Routes } from "./Routes";
import { TryIt } from "./TryIt";
import { Workspace } from "./Workspace";

/** The "how it works" numbers come from the same fixed seed as the hero, so server and browser agree. */
const howCounts = (() => {
  const counts = { scheduled: 0, approval: 0, escalated: 0 };
  for (const review of heroSeed) if (review.at > HERO_NOW - 35 * DAY) counts[route(review, defaultSettings)]++;
  return counts;
})();

const sample = (author: string) => {
  const review = seedReviews.find((item) => item.author === author)!;
  const first = review.text.split(/(?<=[.!?])\s+/)[0]!;
  return { author: review.author, text: first.length > 78 ? `${first.slice(0, 76).trimEnd()}…` : first };
};
const HOW_SAMPLES = { auto: sample("Nadia Putri"), owner: sample("Ayu Lestari"), held: sample("Hendra Wijaya") };


type Section = "how" | "workspace" | "try" | "guard";

export function App({ initialLang }: { initialLang: Lang }) {
  const ready = useStore((s) => s.ready);
  const storeLang = useStore((s) => s.lang);
  const tab = useStore((s) => s.tab);
  const lang = ready ? storeLang : initialLang;
  const t = dict[lang];
  const [menu, setMenu] = useState(false);
  const [active, setActive] = useState<Section | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    boot(initialLang);
  }, [initialLang]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // which section is in the middle of the screen, for the header
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const seen = new Map<string, boolean>();
    const order: Section[] = ["how", "workspace", "try", "guard"];
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) seen.set(entry.target.id, entry.isIntersecting);
        setActive(order.find((id) => seen.get(id)) ?? null);
      },
      { rootMargin: "-40% 0px -55% 0px" },
    );
    for (const id of order) {
      const node = document.getElementById(id);
      if (node) observer.observe(node);
    }
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!menu) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !menuRef.current?.contains(event.target as Node)) setMenu(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [menu]);

  const switchLang = (next: Lang) => {
    setState({ lang: next, report: {} }, false);
    const url = new URL(window.location.href);
    if (next === "en") url.searchParams.set("lang", "en");
    else url.searchParams.delete("lang");
    window.history.replaceState(null, "", url);
  };

  const goTab = (next: Tab) => {
    setState({ tab: next }, false);
    setMenu(false);
    toApp();
  };

  const links: { key: string; label: string; icon: IconName; href?: string; tab?: Tab; on: boolean }[] = [
    { key: "how", label: t.navHow, icon: "arrow", href: "#how", on: active === "how" },
    { key: "inbox", label: t.navInbox, icon: "inbox", tab: "inbox", on: active === "workspace" && tab === "inbox" },
    { key: "report", label: t.navReport, icon: "chart", tab: "report", on: active === "workspace" && tab === "report" },
    { key: "autopilot", label: t.navAutopilot, icon: "sliders", tab: "autopilot", on: active === "workspace" && tab === "autopilot" },
    { key: "try", label: t.navTry, icon: "pen", href: "#try", on: active === "try" },
  ];
  const navItems = (inMenu: boolean) =>
    links.map((link) =>
      link.href ? (
        <a key={link.key} href={link.href} className={link.on ? "on" : ""} aria-current={link.on ? "location" : undefined} onClick={() => setMenu(false)}>
          {inMenu ? <Icon name={link.icon} size={16} /> : null}
          {link.label}
        </a>
      ) : (
        <button key={link.key} className={link.on ? "on" : ""} aria-current={link.on ? "location" : undefined} onClick={() => goTab(link.tab!)}>
          {inMenu ? <Icon name={link.icon} size={16} /> : null}
          {link.label}
        </button>
      ),
    );

  return (
    <>
      <div className="concept">
        <span className="concept-tag">{t.conceptTag}</span>
        <span className="concept-text">{t.conceptText}</span>
        <a href={STUDIO_URL} target="_blank" rel="noopener">
          <span className="cta-long">{t.conceptCta}</span>
          <span className="cta-short">{t.conceptCtaShort}</span> <Icon name="arrow-up-right" size={13} />
        </a>
      </div>
      <header className="topbar">
        <div className="topbar-in">
          <a className="brand" href="#top" aria-label="Sahut">
            <Logo size={30} />
            <span className="brand-name">Sahut</span>
            <span className="brand-for">{t.brandFor(business.name)}</span>
          </a>
          <nav className="nav" aria-label={t.navLabel}>
            {navItems(false)}
          </nav>
          <div className="top-right">
            <AiPill lang={lang} />
            <div className="lang" role="group" aria-label={t.langLabel}>
              <button className={lang === "en" ? "on" : ""} aria-pressed={lang === "en"} onClick={() => switchLang("en")}>
                ENG
              </button>
              <i aria-hidden />
              <button className={lang === "id" ? "on" : ""} aria-pressed={lang === "id"} onClick={() => switchLang("id")}>
                ID
              </button>
            </div>
            <div className="menu-wrap" ref={menuRef}>
              <button className="menu-btn" aria-expanded={menu} aria-controls="menu-sheet" aria-label={t.navLabel} onClick={() => setMenu((open) => !open)}>
                <Icon name={menu ? "x" : "menu"} size={20} />
              </button>
              {menu ? (
                <div className="menu-sheet" id="menu-sheet">
                  {navItems(true)}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </header>

      <main>
        <Hero lang={lang} />

        <section className="band how" id="how">
          <div className="section-head">
            <span className="kicker">{t.howKicker}</span>
            <h2>{t.howTitle}</h2>
            <p>{t.howLead}</p>
          </div>
          <div className="how-board">
            <Routes lang={lang} counts={howCounts} settings={defaultSettings} samples={HOW_SAMPLES} />
            <p className="how-note">{t.howNote}</p>
          </div>
          <div className="how-next">
            <div>
              <span className="how-next-icon">
                <Icon name="wa" size={18} />
              </span>
              <div>
                <strong>{t.howReportTitle}</strong>
                <p>{t.howReportText}</p>
                <button className="link" onClick={() => goTab("report")}>
                  {t.howReportCta} <Icon name="arrow" size={14} />
                </button>
              </div>
            </div>
            <div>
              <span className="how-next-icon">
                <Icon name="sliders" size={18} />
              </span>
              <div>
                <strong>{t.howRulesTitle}</strong>
                <p>{t.howRulesText}</p>
                <button className="link" onClick={() => goTab("autopilot")}>
                  {t.howRulesCta} <Icon name="arrow" size={14} />
                </button>
              </div>
            </div>
          </div>
        </section>

        <section className="band workspace-wrap" id="workspace">
          <div className="section-head">
            <span className="kicker">{t.wsKicker}</span>
            <h2>{t.wsTitle}</h2>
            <p>{t.wsLead}</p>
          </div>
          <Workspace lang={lang} ready={ready} />
        </section>

        <section className="band try-wrap" id="try">
          <div className="section-head">
            <span className="kicker">{t.tKicker}</span>
            <h2>{t.tTitle}</h2>
            <p>{t.tLead}</p>
          </div>
          {ready ? <TryIt lang={lang} /> : <div className="skeleton tall" />}
        </section>

        <section className="band guard" id="guard">
          <div className="section-head">
            <span className="kicker">{t.hKicker}</span>
            <h2>{t.hTitle}</h2>
            <p>{t.hLead}</p>
          </div>
          <div className="guard-grid">
            <figure className="check">
              <figcaption className="label">{t.checkTitle}</figcaption>
              <div className="check-draft is-out">
                <span className="check-tag">{t.checkDraft}</span>
                <p>
                  {t.checkOpen} <del>{t.checkBad}</del>
                </p>
                <span className="stamp stamp-held stamp-sm">
                  <b>{t.checkRejected}</b>
                  <span>{t.checkWhy}</span>
                </span>
              </div>
              <div className="check-arrow">
                <i />
                <span>{t.checkThen}</span>
              </div>
              <div className="check-draft is-in">
                <span className="check-tag">{t.checkFinal}</span>
                <p>
                  {t.checkOpen} {t.checkGood}
                </p>
                <span className="stamp stamp-auto stamp-sm">
                  <b>{t.checkPassed}</b>
                  <span>{t.checkPassedWhy}</span>
                </span>
              </div>
              <ul className="check-rules">
                <li className="label">{t.checkRulesLabel}</li>
                {t.checkRules.map((rule) => (
                  <li key={rule}>
                    <Icon name="x" size={11} /> {rule}
                  </li>
                ))}
              </ul>
            </figure>
            <ol className="guard-list">
              {t.how.map((item, index) => (
                <li key={item.title}>
                  <span className="guard-icon">
                    <Icon name={(["lock", "shield", "chart", "bolt"] as const)[index]!} size={18} />
                  </span>
                  <div>
                    <h3>{item.title}</h3>
                    <p>{item.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="cta-band">
          <div className="cta-in">
            <div>
              <span className="kicker">{t.ctaKicker}</span>
              <h2>{t.ctaTitle}</h2>
              <p>{t.ctaText}</p>
            </div>
            <div className="cta-actions">
              <a className="btn btn-gold btn-lg" href={STUDIO_URL} target="_blank" rel="noopener">
                {t.ctaButton} <Icon name="arrow-up-right" size={16} />
              </a>
              <a className="btn btn-ghost-light btn-lg" href="#workspace">
                {t.ctaBack}
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="footer-in">
          <div className="footer-brand">
            <Logo size={26} />
            <strong>Sahut</strong>
          </div>
          <p>{t.footer}</p>
          <p className="footer-credits">{t.footerPhotos(photoCredits.join(", "))}</p>
          <p className="footer-built">
            {t.footerBuilt}{" "}
            <a href={STUDIO_URL} target="_blank" rel="noopener">
              ADFA STONES
            </a>
          </p>
        </div>
      </footer>
      <Toasts lang={lang} />
    </>
  );
}

function AiPill({ lang }: { lang: Lang }) {
  const ai = useStore((s) => s.ai);
  const t = dict[lang];
  if (ai === null) return <span className="ai-pill wait" aria-hidden />;
  return (
    <span className={`ai-pill ${ai ? "on" : ""}`} title={ai ? t.aiOnTip : t.aiOffTip} tabIndex={0}>
      <i />
      {ai ? t.aiOn : t.aiOff}
    </span>
  );
}

const TOAST_ICON: Record<string, IconName> = { alert: "wa", published: "check", approval: "pen", new: "pin", info: "spark" };

function Toasts({ lang }: { lang: Lang }) {
  const toasts = useStore((s) => s.toasts);
  const t = dict[lang];
  const open = (id: string) => {
    openReview(id);
    toApp();
  };
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((item) => (
        <div key={item.id} className={`toast toast-${item.kind}`}>
          <span className="toast-icon">
            <Icon name={TOAST_ICON[item.kind] ?? "spark"} size={15} />
          </span>
          {item.reviewId ? (
            <button
              className="toast-body"
              onClick={() => {
                open(item.reviewId!);
                dismiss(item.id);
              }}
            >
              {item.sub ? <small>{item.sub}</small> : null}
              <span>{item.text}</span>
            </button>
          ) : (
            <div className="toast-body">
              {item.sub ? <small>{item.sub}</small> : null}
              <span>{item.text}</span>
            </div>
          )}
          {item.action ? (
            <button
              className="toast-action"
              onClick={() => {
                item.action!.run();
                dismiss(item.id);
              }}
            >
              <Icon name="undo" size={13} /> {item.action.label}
            </button>
          ) : null}
          <button className="toast-x" onClick={() => dismiss(item.id)} aria-label={t.close}>
            <Icon name="x" size={13} />
          </button>
        </div>
      ))}
    </div>
  );
}
