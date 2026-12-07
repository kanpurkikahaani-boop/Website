"use client";

import { useEffect, useState } from "react";
import { addContent } from "@/i18n/content";
import { textKey } from "@/i18n/hash";
import { useI18n } from "@/i18n/LanguageProvider";

export interface BlogTranslation {
  lang: "hi" | "bho" | "ur";
  title: string;
  standfirst: string | null;
  excerpt: string | null;
  html: string;
  dict: Record<string, string>;
}

/**
 * Shows the saved Hindi / Bhojpuri / Urdu version of a blog: swaps the story body (formatting
 * kept) and hands the rest of the page's text (title, boxes, glossary…) to the site translator.
 */
export function BlogTranslations({ postId, langs, title, standfirst, excerpt }: { postId: string; langs: string[]; title: string; standfirst: string | null; excerpt: string | null }) {
  const { lang } = useI18n();
  // fetched on demand, kept for the visit (switching back and forth costs nothing)
  const [loaded, setLoaded] = useState<Record<string, BlogTranslation | null>>({});
  const wanted = lang !== "en" && langs.includes(lang);
  useEffect(() => {
    if (!wanted || lang in loaded) return;
    let live = true;
    fetch(`/api/blog-translation?post=${encodeURIComponent(postId)}&lang=${lang}`)
      .then((r) => (r.ok ? (r.json() as Promise<BlogTranslation>) : null))
      .catch(() => null)
      .then((t) => live && setLoaded((m) => ({ ...m, [lang]: t })));
    return () => {
      live = false;
    };
  }, [wanted, lang, postId, loaded]);
  const t = wanted ? loaded[lang] : null;
  const pending = wanted && !(lang in loaded);

  useEffect(() => {
    if (pending) return; // keep the English on screen until the translation arrives
    const h1 = document.querySelector<HTMLElement>("[data-blog-title]");
    if (h1) h1.dataset.en ??= h1.innerHTML;
    const intro = document.getElementById("introduction");
    const rest = document.querySelector<HTMLElement>("[data-blog-rest]");
    if (!intro) return;
    intro.dataset.en ??= intro.innerHTML;
    if (rest) rest.dataset.en ??= rest.innerHTML;
    if (lang === "en" || !t) {
      // put the English back only if a translation is on screen (no needless re-render of images)
      if (intro.dataset.shown) {
        if (h1) {
          h1.innerHTML = h1.dataset.en!;
          delete h1.dataset.noTranslate;
        }
        intro.innerHTML = intro.dataset.en;
        if (rest) rest.innerHTML = rest.dataset.en ?? "";
        delete intro.dataset.shown;
      }
      document.documentElement.toggleAttribute("data-blog-untranslated", lang !== "en");
      return;
    }
    intro.dataset.shown = lang;
    document.documentElement.removeAttribute("data-blog-untranslated");
    const extra: Record<string, string> = { ...t.dict, [textKey(title)]: t.title };
    if (standfirst && t.standfirst) extra[textKey(standfirst)] = t.standfirst;
    if (excerpt && t.excerpt) extra[textKey(excerpt)] = t.excerpt;
    addContent(lang, extra);
    // the title as one sentence (the English splits it around an emphasised phrase)
    if (h1) {
      h1.dataset.noTranslate = "";
      h1.textContent = t.title;
    }
    // same split as the English: intro = up to the first H2, rest = from it
    const i = t.html.search(/<h2[\s>]/);
    intro.innerHTML = i > 0 ? t.html.slice(0, i) : t.html;
    if (rest) rest.innerHTML = i > 0 ? t.html.slice(i) : "";
  }, [lang, t, pending, title, standfirst, excerpt]);
  return null;
}
