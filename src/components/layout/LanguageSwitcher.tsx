"use client";

import { Check, Globe, X } from "lucide-react";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { LANGS, LANG_PROMPTED_KEY, LANG_STORAGE_KEY, type Lang } from "@/i18n/config";
import { useI18n } from "@/i18n/LanguageProvider";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";

const markPrompted = () => {
  try {
    localStorage.setItem(LANG_PROMPTED_KEY, "1");
  } catch {
    // storage blocked: the popup may show again next visit
  }
};

/** Each language written in its own script, with the right lang/dir so it renders correctly. */
function LangOptions({ onPick, current, className }: { onPick: (l: Lang) => void; current: Lang; className?: string }) {
  return (
    <ul className={cn("grid gap-1.5", className)}>
      {LANGS.map((l) => {
        const on = l.code === current;
        return (
          <li key={l.code}>
            <button
              type="button"
              onClick={() => onPick(l.code)}
              aria-pressed={on}
              data-lang-option={l.code}
              className={cn(
                "flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border px-3.5 text-start transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral",
                on ? "border-primary bg-primary-soft text-primary" : "border-border bg-surface text-ink hover:border-primary/50",
              )}
            >
              <span lang={l.htmlLang} dir={l.dir} className={cn("text-[15px] font-semibold", l.code === "ur" && "text-[17px]", l.code === "ur" && (on ? "font-urdu" : "font-urdu-sys"), (l.code === "hi" || l.code === "bho") && (on ? "font-deva-ui" : "font-deva-sys"))}>
                {l.native}
              </span>
              <span className="flex items-center gap-2 text-xs text-muted" lang="en">
                {l.code !== "en" && l.english}
                {on && <Check size={16} className="text-primary" aria-hidden />}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Permanent globe button in the header. */
export function LanguageSwitcher() {
  const { t, lang, setLang } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        btnRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const pick = (l: Lang) => {
    setLang(l);
    markPrompted();
    track("language_change", { language: l, from: "header" });
    setOpen(false);
    btnRef.current?.focus();
  };
  const current = LANGS.find((l) => l.code === lang)!;

  return (
    <div ref={ref} className="relative">
      <button
        ref={btnRef}
        type="button"
        aria-label={t("lang.change")}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        data-lang-switcher
        className="inline-flex h-11 items-center gap-1.5 rounded-full px-2.5 text-ink transition hover:bg-primary-soft hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral"
      >
        <Globe size={20} aria-hidden />
        <span className="text-[13px] font-semibold" aria-hidden lang={current.htmlLang}>
          {current.code === "en" ? "EN" : current.native}
        </span>
      </button>
      <div id={panelId} hidden={!open} className="absolute end-0 top-full z-[60] mt-2 w-[min(86vw,280px)] rounded-2xl border border-border bg-surface p-3 shadow-[0_18px_40px_-16px_rgba(40,20,10,0.3)]">
        <p className="mb-2 px-1 text-xs font-bold uppercase tracking-[0.14em] text-muted">{t("lang.title")}</p>
        <LangOptions onPick={pick} current={lang} />
      </div>
    </div>
  );
}

const noop = () => () => {};
/** True when the visitor has never chosen a language or dismissed the popup (read in the browser only). */
function useFirstVisit() {
  return useSyncExternalStore(
    noop,
    () => {
      try {
        return !localStorage.getItem(LANG_PROMPTED_KEY) && !localStorage.getItem(LANG_STORAGE_KEY);
      } catch {
        return false; // storage blocked: don't nag on every page
      }
    },
    () => false,
  );
}

/** First-visit card in the top-right (top-left in Urdu) corner. Not a full-screen modal. */
export function LanguagePopup() {
  const { t, lang, setLang } = useI18n();
  const first = useFirstVisit();
  const [closed, setClosed] = useState(false);
  const titleId = useId();
  const open = first && !closed;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        markPrompted();
        setClosed(true);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;
  const close = () => {
    markPrompted();
    setClosed(true);
  };
  const pick = (l: Lang) => {
    setLang(l);
    markPrompted();
    track("language_change", { language: l, from: "popup" });
    setClosed(true);
  };
  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      data-lang-popup
      className="fixed end-3 top-[120px] z-[70] w-[min(calc(100vw-1.5rem),320px)] rounded-2xl border border-border bg-surface p-4 shadow-[0_24px_60px_-20px_rgba(40,20,10,0.45)] sm:end-5 sm:top-[156px]"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p id={titleId} className="flex items-center gap-2 font-display text-lg font-bold text-primary">
            <Globe size={18} aria-hidden /> {t("lang.title")}
          </p>
          <p className="mt-0.5 text-xs text-muted">
            <span lang="hi">भाषा चुनें</span> · <span lang="ur" dir="rtl" className="font-urdu-sys">زبان منتخب کریں</span>
          </p>
        </div>
        <button type="button" onClick={close} aria-label={t("common.close")} className="-me-1 -mt-1 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral">
          <X size={18} aria-hidden />
        </button>
      </div>
      <LangOptions onPick={pick} current={lang} className="mt-3" />
    </div>
  );
}
