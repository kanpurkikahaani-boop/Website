/**
 * Site languages. Only these four: English, Hindi, Bhojpuri and Urdu.
 * Translation files live next to this file (en.json, hi.json, bho.json, ur.json); en.json is the
 * source of truth for every key. See SETUP.md → Languages for how to add or change a string.
 */
export type Lang = "en" | "hi" | "bho" | "ur";

export interface LangInfo {
  code: Lang;
  /** Name written in its own script (shown in the switcher). */
  native: string;
  /** English name, shown alongside for clarity. */
  english: string;
  /** Value for <html lang>. */
  htmlLang: string;
  dir: "ltr" | "rtl";
  /** Locale for dates and numbers (Bhojpuri falls back to Hindi formatting). */
  locale: string;
}

export const LANGS: LangInfo[] = [
  { code: "en", native: "English", english: "English", htmlLang: "en-IN", dir: "ltr", locale: "en-IN" },
  { code: "hi", native: "हिन्दी", english: "Hindi", htmlLang: "hi", dir: "ltr", locale: "hi-IN" },
  { code: "bho", native: "भोजपुरी", english: "Bhojpuri", htmlLang: "bho", dir: "ltr", locale: "hi-IN" },
  { code: "ur", native: "اردو", english: "Urdu", htmlLang: "ur", dir: "rtl", locale: "ur-IN" },
];

export const DEFAULT_LANG: Lang = "en";
/** localStorage key for the visitor's choice (always read/written inside try/catch). */
export const LANG_STORAGE_KEY = "kkk-lang";
/** Set once the first-visit popup has been answered or dismissed. */
export const LANG_PROMPTED_KEY = "kkk-lang-prompted";

export const isLang = (v: unknown): v is Lang => typeof v === "string" && LANGS.some((l) => l.code === v);
export const langInfo = (code: Lang) => LANGS.find((l) => l.code === code) ?? LANGS[0];

/**
 * Runs in <head> before the page paints so a returning Urdu/Hindi reader doesn't see the layout
 * flip after load. Kept tiny and dependency-free; mirrors applyLang() in LanguageProvider.
 */
export const LANG_BOOT_SCRIPT = `(function(){try{var l=localStorage.getItem(${JSON.stringify(LANG_STORAGE_KEY)});var m=${JSON.stringify(
  Object.fromEntries(LANGS.map((l) => [l.code, [l.htmlLang, l.dir]])),
)};if(l&&m[l]){var h=document.documentElement;h.lang=m[l][0];h.dir=m[l][1];h.setAttribute("data-lang",l);}}catch(e){}})();`;
