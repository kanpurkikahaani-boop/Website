"use client";

/**
 * One view-count request per post per page load, shared by the header badge and the counter at
 * the end of the story (v10.1). Live pages POST (the server decides whether the visit counts);
 * previews only GET.
 */
export type ViewState =
  | { status: "loading" }
  | { status: "ok"; views: number; counted?: boolean; reason?: string | null }
  | { status: "unavailable"; reason: string | null };

const states = new Map<string, ViewState>();
const started = new Set<string>();
const listeners = new Set<() => void>();
const LOADING: ViewState = { status: "loading" };

const set = (slug: string, s: ViewState) => {
  states.set(slug, s);
  listeners.forEach((l) => l());
};

export const getViewState = (slug: string) => states.get(slug) ?? LOADING;
export const serverViewState = (): ViewState => LOADING;
export function subscribeViews(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function loadViews(slug: string, record: boolean) {
  if (started.has(slug)) return;
  started.add(slug);
  fetch(`/api/views/${encodeURIComponent(slug)}`, { method: record ? "POST" : "GET", credentials: "same-origin", cache: "no-store" })
    .then((r) => r.json() as Promise<{ views: number | null; counted?: boolean; reason?: string }>)
    .then((j) => set(slug, typeof j.views === "number" ? { status: "ok", views: j.views, counted: j.counted, reason: j.reason ?? null } : { status: "unavailable", reason: j.reason ?? null }))
    .catch(() => set(slug, { status: "unavailable", reason: "network" }));
}

/** Signed-in team members carry this (non-secret) hint cookie; used only to show set-up help. */
export const isTeamBrowser = () => typeof document !== "undefined" && document.cookie.split("; ").includes("kkk_admin_hint=1");

/**
 * Blog cards (v18.1): live totals for every card on the page in one GET, batched across cards that
 * mount together. Runs on each page visit, so going back to a list after reading a story shows the
 * new number. Never counts a view. A slug already counted on this page load keeps its POST result.
 */
let queue = new Set<string>();
let timer: ReturnType<typeof setTimeout> | null = null;
export function refreshCardViews(slug: string) {
  queue.add(slug);
  if (timer) return;
  timer = setTimeout(() => {
    const slugs = [...queue].slice(0, 60);
    queue = new Set();
    timer = null;
    fetch(`/api/views?slugs=${slugs.map(encodeURIComponent).join(",")}`, { credentials: "same-origin", cache: "no-store" })
      .then((r) => r.json() as Promise<{ views?: Record<string, number> }>)
      .then((j) => {
        for (const [s, n] of Object.entries(j.views ?? {})) {
          const cur = states.get(s);
          // Never show a lower number than this page already showed (e.g. right after counting).
          if (typeof n === "number" && !(cur?.status === "ok" && cur.views > n)) set(s, cur?.status === "ok" ? { ...cur, views: n } : { status: "ok", views: n });
        }
      })
      .catch(() => undefined);
  }, 50);
}

