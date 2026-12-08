"use client";

import { useEffect } from "react";

/**
 * Switches Hindi accent text (`.font-deva`) to Noto Serif Devanagari. The font is ~125 KB, so since
 * v17 it downloads only when such text is about to scroll into view (or straight after load when
 * the page shows Devanagari already, e.g. in Hindi/Bhojpuri). Until then the system font is used.
 */
export function DevaFontLoader() {
  useEffect(() => {
    const root = document.documentElement;
    const add = () => root.classList.add("deva-ready");
    // Never before the page has finished loading, so the font can't slow the first paint.
    const enable = () => {
      const idle = () => ("requestIdleCallback" in window ? window.requestIdleCallback(add, { timeout: 3000 }) : setTimeout(add, 1500));
      if (document.readyState === "complete") idle();
      else window.addEventListener("load", idle, { once: true });
    };
    const lang = root.getAttribute("data-lang");
    if (lang === "hi" || lang === "bho") return enable();
    if (!("IntersectionObserver" in window)) {
      enable();
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          enable();
        }
      },
      { rootMargin: "800px 0px" },
    );
    const watch = () => document.querySelectorAll(".font-deva").forEach((el) => io.observe(el));
    watch();
    // Client-rendered lists (filters, news) can add Hindi text later.
    let queued = 0;
    const mo = new MutationObserver(() => {
      if (root.classList.contains("deva-ready")) return mo.disconnect();
      if (!queued) queued = window.setTimeout(() => ((queued = 0), watch()), 250);
    });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
      clearTimeout(queued);
    };
  }, []);
  return null;
}
