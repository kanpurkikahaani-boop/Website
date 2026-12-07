"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import type { Lang } from "./config";
import { getContent, loadContent, useContentVersion } from "./content";
import { normaliseSource, textKey } from "./hash";
import { useI18n } from "./LanguageProvider";

/**
 * Translates EVERYTHING visible on the page into the visitor's language: text, alt text,
 * tooltips, aria-labels, placeholders, the page title and meta description. Uses the content
 * dictionary (machine translations + corrections); anything missing stays English (and is logged
 * in development). Watches the page, so text React renders later (filters, chatbot…) is
 * translated too. Switching back to English restores the originals. Admin pages are skipped.
 */
const ATTRS = ["alt", "title", "aria-label", "placeholder"] as const;
const originals = new WeakMap<Node, string>(); // text node → English
const attrOriginals = new WeakMap<Element, Record<string, string>>();
const touched = new Set<Node | Element>();
let docTitleEn: string | null = null;
let metaEn: string | null = null;
const MONTHS: Record<string, Record<string, string>> = {
  hi: { Jan: "जन॰", Feb: "फ़र॰", Mar: "मार्च", Apr: "अप्रैल", May: "मई", Jun: "जून", Jul: "जुल॰", Aug: "अग॰", Sep: "सित॰", Oct: "अक्टू॰", Nov: "नव॰", Dec: "दिस॰", January: "जनवरी", February: "फ़रवरी", March: "मार्च", April: "अप्रैल", June: "जून", July: "जुलाई", August: "अगस्त", September: "सितंबर", October: "अक्टूबर", November: "नवंबर", December: "दिसंबर", Mon: "सोम", Tue: "मंगल", Wed: "बुध", Thu: "गुरु", Fri: "शुक्र", Sat: "शनि", Sun: "रवि", Monday: "सोमवार", Tuesday: "मंगलवार", Wednesday: "बुधवार", Thursday: "गुरुवार", Friday: "शुक्रवार", Saturday: "शनिवार", Sunday: "रविवार", am: "पूर्वाह्न", pm: "अपराह्न" },
  ur: { Jan: "جنوری", Feb: "فروری", Mar: "مارچ", Apr: "اپریل", May: "مئی", Jun: "جون", Jul: "جولائی", Aug: "اگست", Sep: "ستمبر", Oct: "اکتوبر", Nov: "نومبر", Dec: "دسمبر", January: "جنوری", February: "فروری", March: "مارچ", April: "اپریل", June: "جون", July: "جولائی", August: "اگست", September: "ستمبر", October: "اکتوبر", November: "نومبر", December: "دسمبر", Mon: "پیر", Tue: "منگل", Wed: "بدھ", Thu: "جمعرات", Fri: "جمعہ", Sat: "ہفتہ", Sun: "اتوار", Monday: "پیر", Tuesday: "منگل", Wednesday: "بدھ", Thursday: "جمعرات", Friday: "جمعہ", Saturday: "ہفتہ", Sunday: "اتوار", am: "صبح", pm: "شام" },
};
MONTHS.bho = { ...MONTHS.hi };
const DATE_WORD = /\b(January|February|March|April|June|July|August|September|October|November|December|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|Mon|Tue|Wed|Thu|Fri|Sat|Sun|am|pm)\b/g;
const looksLikeDate = (s: string) => /\d/.test(s) && /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|Mon|Tue|Wed|Thu|Fri|Sat|Sun|am|pm)/.test(s) && s.length < 60;
const missingLogged = new Set<string>();

function translateString(lang: Lang, en: string, dict: Record<string, string>): string | null {
  const core = normaliseSource(en);
  if (!core || !/[A-Za-z]/.test(core)) return null;
  const hit = dict[textKey(core)];
  if (hit) {
    const lead = en.match(/^\s*/)![0];
    const trail = en.match(/\s*$/)![0];
    return lead + hit + trail;
  }
  if (looksLikeDate(core)) return en.replace(DATE_WORD, (w) => MONTHS[lang]?.[w] ?? w);
  if (process.env.NODE_ENV !== "production" && !missingLogged.has(core)) {
    missingLogged.add(core);
    console.debug(`[i18n] missing ${lang}:`, core);
  }
  return null;
}

function skip(el: Element | null) {
  return !el || !!el.closest("script, style, noscript, code, pre, textarea, [contenteditable], [data-no-translate], [data-admin-island], [lang]:not([lang^=en]):not(html)");
}

function apply(lang: Lang, root: Node, dict: Record<string, string>) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) texts.push(n as Text);
  for (const n of texts) {
    if (skip(n.parentElement)) continue;
    const current = n.nodeValue ?? "";
    const known = originals.get(n);
    // React may have re-rendered English into this node since we translated it
    const en = known !== undefined && touched.has(n) && current !== n.__kkkLast ? current : known ?? current;
    const tr = translateString(lang, en, dict);
    if (tr !== null && tr !== current) {
      originals.set(n, en);
      n.__kkkLast = tr;
      touched.add(n);
      n.nodeValue = tr;
    }
  }
  const els = root instanceof Element ? [root, ...root.querySelectorAll(ATTRS.map((a) => `[${a}]`).join(","))] : [];
  for (const el of els) {
    if (skip(el)) continue;
    const saved = attrOriginals.get(el) ?? {};
    for (const a of ATTRS) {
      const v = el.getAttribute(a);
      if (v == null) continue;
      const en = saved[a] !== undefined && v === saved[`${a}:tr`] ? saved[a] : v;
      const tr = translateString(lang, en, dict);
      if (tr !== null && tr !== v) {
        saved[a] = en;
        saved[`${a}:tr`] = tr;
        attrOriginals.set(el, saved);
        touched.add(el);
        el.setAttribute(a, tr);
      }
    }
  }
}

function restore() {
  for (const n of touched) {
    if (n.nodeType === Node.TEXT_NODE) {
      const en = originals.get(n);
      if (en !== undefined && (n as Text).nodeValue === (n as Text).__kkkLast) (n as Text).nodeValue = en;
    } else {
      const saved = attrOriginals.get(n as Element);
      if (saved) for (const a of ATTRS) if (saved[a] !== undefined && (n as Element).getAttribute(a) === saved[`${a}:tr`]) (n as Element).setAttribute(a, saved[a]);
    }
  }
  touched.clear();
  if (docTitleEn) document.title = docTitleEn;
  const meta = document.querySelector('meta[name="description"]');
  if (meta && metaEn) meta.setAttribute("content", metaEn);
}

declare global {
  interface Text {
    __kkkLast?: string;
  }
}

export function ContentTranslator() {
  const { lang } = useI18n();
  const pathname = usePathname();
  const version = useContentVersion();
  useEffect(() => {
    if (lang !== "en") void loadContent(lang);
  }, [lang]);

  useEffect(() => {
    if (pathname.startsWith("/admin")) return;
    if (lang === "en") {
      restore();
      return;
    }
    const dict = getContent(lang);
    if (!dict) return;
    let raf = 0;
    const run = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        observer.disconnect();
        apply(lang, document.body, dict);
        // page title + meta description (also what the browser tab shows)
        const t = document.title;
        if (t && !t.startsWith("​")) {
          docTitleEn = t;
          const tr = translateString(lang, t, dict);
          if (tr) document.title = tr;
        }
        const meta = document.querySelector('meta[name="description"]');
        const m = meta?.getAttribute("content");
        if (meta && m && m !== metaEn) {
          metaEn = m;
          const tr = translateString(lang, m, dict);
          if (tr) meta.setAttribute("content", tr);
        }
        observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: [...ATTRS] });
      });
    };
    const observer = new MutationObserver(run);
    run();
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [lang, pathname, version]);
  return null;
}
