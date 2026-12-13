"use client";

import Script from "next/script";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useSyncExternalStore } from "react";
import { GA_MEASUREMENT_ID, gaAllowedHost, gaPageLocation, gaPrivatePath } from "@/lib/analytics-config";
import { AnalyticsEvents } from "./AnalyticsEvents";

/**
 * GA4 (gtag.js), page views sent manually — method (b):
 *   config has send_page_view:false, and one `page_view` goes out per route change from the router
 *   (first load included). Turn OFF GA4 → Admin → Data streams → Enhanced measurement →
 *   "Page changes based on browser history events", or in-app navigations would count twice.
 * Why (b): the language switcher rewrites the URL (?lang=hi) with history.replaceState, which
 * history-based tracking can count as an extra page view, and admin pages must be skipped.
 *
 * Loads only on the live domain (see analytics-config), never on admin/sign-in/preview pages.
 * ?ga_debug=1 turns on debug_mode for this browser tab (DebugView); ?ga_debug=0 turns it off.
 */

let started = false;

/** The standard Google tag snippet, run once, before any page_view or event is queued. */
export function startGtag() {
  if (started || typeof window === "undefined") return;
  started = true;
  window.dataLayer = window.dataLayer || [];
  // Must push the real `arguments` object, exactly like Google's snippet.
  // eslint-disable-next-line prefer-rest-params
  window.gtag = function gtag() { window.dataLayer!.push(arguments); };
  window.gtag("js", new Date());
  let debug = false;
  try {
    const q = new URLSearchParams(location.search).get("ga_debug");
    if (q === "1") sessionStorage.setItem("ga_debug", "1");
    if (q === "0") sessionStorage.removeItem("ga_debug");
    debug = sessionStorage.getItem("ga_debug") === "1";
  } catch {
    // storage blocked: debug only via the URL
  }
  // debug_mode must be left out (not set to false) for normal visitors: any value turns it on.
  window.gtag("config", GA_MEASUREMENT_ID, { send_page_view: false, ...(debug ? { debug_mode: true } : {}) });
}

/** Waits for the new page's <title> (up to 1 s), then sends one page_view. */
function PageViews() {
  const pathname = usePathname();
  const params = useSearchParams();
  // ?lang= is written by the language switcher after the navigation; it changes the URL, not the page.
  const rest = new URLSearchParams(params.toString());
  rest.delete("lang");
  rest.delete("ga_debug");
  const key = `${pathname}?${rest.toString()}`;
  const lastTitle = useRef<string | null>(null);

  useEffect(() => {
    if (gaPrivatePath(pathname, location.search)) return;
    startGtag();
    const t0 = performance.now();
    let raf = 0;
    const send = () => {
      const title = document.title;
      // Same title as the last page and under 1 s: the new title may not be in yet.
      if (title === lastTitle.current && performance.now() - t0 < 1000) {
        raf = requestAnimationFrame(send);
        return;
      }
      raf = 0;
      lastTitle.current = title;
      const page_location = gaPageLocation(location.href);
      const u = new URL(page_location);
      // `set` so later events on this page carry the same cleaned URL and title.
      window.gtag?.("set", { page_location, page_title: title });
      window.gtag?.("event", "page_view", { page_location, page_path: u.pathname + u.search, page_title: title });
    };
    raf = requestAnimationFrame(send);
    return () => {
      if (raf) cancelAnimationFrame(raf);
    };
  }, [key, pathname]);

  return null;
}

const noSubscribe = () => () => {};
export function GoogleAnalytics() {
  const pathname = usePathname();
  // "" during server render and hydration, the real hostname after: nothing GA-related is in the HTML.
  const host = useSyncExternalStore(noSubscribe, () => location.hostname, () => "");
  // Not on admin/sign-in/preview pages. next/script loads a src only once, so moving from a
  // private page back to a public one doesn't fetch gtag.js again.
  if (!host || !gaAllowedHost(host) || gaPrivatePath(pathname)) return null;
  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`} strategy="afterInteractive" />
      <Suspense fallback={null}>
        <PageViews />
      </Suspense>
      <AnalyticsEvents />
    </>
  );
}
