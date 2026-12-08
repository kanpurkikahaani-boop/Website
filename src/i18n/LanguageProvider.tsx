"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore } from "react";
import { DEFAULT_LANG, LANG_STORAGE_KEY, isLang, langInfo, type Lang } from "./config";
import en from "./en.json";

type Dict = Record<string, unknown>;
/** English ships with the page; Hindi, Bhojpuri and Urdu download only for visitors who pick them (v17, ~35 KB less JS for everyone else). */
const DICTS: Partial<Record<Lang, Dict>> = { en };
const LOADERS: Record<Exclude<Lang, "en">, () => Promise<{ default: Dict }>> = {
  hi: () => import("./hi.json"),
  bho: () => import("./bho.json"),
  ur: () => import("./ur.json"),
};
const pendingDicts: Partial<Record<Lang, Promise<void>>> = {};
const dictListeners = new Set<() => void>();
let dictVersion = 0;

/** Make sure a language's dictionary is loaded (resolves at once for English or one already loaded). */
export function loadDict(lang: Lang): Promise<void> {
  if (DICTS[lang] || lang === "en") return Promise.resolve();
  return (pendingDicts[lang] ??= LOADERS[lang]()
    .then((m) => {
      DICTS[lang] = m.default;
      dictVersion++;
      dictListeners.forEach((l) => l());
    })
    .catch(() => {
      delete pendingDicts[lang]; // offline: English stays, try again next time
    }));
}
const subscribeDicts = (cb: () => void) => {
  dictListeners.add(cb);
  return () => dictListeners.delete(cb);
};
const getDictVersion = () => dictVersion;

// A returning Hindi/Bhojpuri/Urdu reader: start downloading their dictionary as soon as this script runs.
if (typeof window !== "undefined") {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (isLang(saved) && saved !== "en") void loadDict(saved);
  } catch {
    // storage blocked
  }
}

/** Look up "a.b.c" in a nested dictionary. */
function lookup(dict: Dict, key: string): string | undefined {
  let cur: unknown = dict;
  for (const part of key.split(".")) {
    if (cur && typeof cur === "object" && part in (cur as Dict)) cur = (cur as Dict)[part];
    else return undefined;
  }
  return typeof cur === "string" ? cur : undefined;
}

export type Vars = Record<string, string | number>;
const fill = (s: string, vars?: Vars) => (vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s);

/** Translate without React (used by tests and server-side helpers). Falls back to English, then to `fallback`, then the key. */
export function translate(lang: Lang, key: string, vars?: Vars, fallback?: string) {
  const s = (DICTS[lang] && lookup(DICTS[lang], key)) ?? lookup(en, key) ?? fallback ?? key;
  return fill(s, vars);
}

// ---------- the visitor's language: a tiny external store over localStorage ----------
const listeners = new Set<() => void>();
let memory: Lang | null = null; // used when storage is blocked

function readLang(): Lang {
  if (memory) return memory;
  try {
    const v = localStorage.getItem(LANG_STORAGE_KEY);
    return isLang(v) ? v : DEFAULT_LANG;
  } catch {
    return DEFAULT_LANG;
  }
}

export function storeLang(next: Lang) {
  memory = next;
  try {
    localStorage.setItem(LANG_STORAGE_KEY, next);
  } catch {
    // storage blocked: the choice lasts for this page view
  }
  // Switch once the new language's words are here, so the page never shows a half-translated mix.
  void loadDict(next).then(() => {
    if (memory !== next) return; // the visitor picked another language meanwhile
    applyLang(next);
    listeners.forEach((l) => l());
  });
}

/** <html lang/dir> + data-lang (fonts and line heights hang off it in globals.css). */
export function applyLang(code: Lang) {
  const info = langInfo(code);
  const h = document.documentElement;
  h.lang = info.htmlLang;
  h.dir = info.dir;
  h.setAttribute("data-lang", code);
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => e.key === LANG_STORAGE_KEY && cb();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
};

interface Ctx {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string, vars?: Vars, fallback?: string) => string;
  locale: string;
  dir: "ltr" | "rtl";
}

const LanguageContext = createContext<Ctx | null>(null);

/** Whole-site language switching with no reload. Server HTML is English; the chosen language applies on hydration. */
export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const lang = useSyncExternalStore(subscribe, readLang, () => DEFAULT_LANG);
  const version = useSyncExternalStore(subscribeDicts, getDictVersion, () => 0);
  useEffect(() => {
    applyLang(lang);
    void loadDict(lang);
  }, [lang]);
  const setLang = useCallback((l: Lang) => storeLang(l), []);
  const value = useMemo<Ctx>(() => {
    const info = langInfo(lang);
    return { lang, setLang, t: (k, v, f) => translate(lang, k, v, f), locale: info.locale, dir: info.dir };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `version` re-creates t() when a dictionary arrives
  }, [lang, setLang, version]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

const FALLBACK_CTX: Ctx = { lang: "en", setLang: () => {}, t: (k, v, f) => translate("en", k, v, f), locale: "en-IN", dir: "ltr" };

export function useI18n(): Ctx {
  return useContext(LanguageContext) ?? FALLBACK_CTX;
}
