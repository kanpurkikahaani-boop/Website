"use client";

/**
 * "My Saved" — places, food, stays, events and blogs a visitor ♡-saves. Stored only in this
 * browser (localStorage), no account, nothing sent to our servers. A share link carries the list
 * itself in the URL (read-only for whoever opens it).
 */
import { useSyncExternalStore } from "react";

export const SAVED_TYPES = ["place", "food", "stay", "event", "blog"] as const;
export type SavedType = (typeof SAVED_TYPES)[number];

export interface SavedItem {
  type: SavedType;
  id: string;
  title: string;
  /** City slug (kanpur, agra…) or "" when the item isn't tied to one city. */
  city: string;
  /** Site-relative link back to the item (always starts with "/"). */
  href: string;
  /** Image key or URL for the card (optional). */
  image?: string;
  savedAt: number;
}

const KEY = "kkk-saved-v1";
const EVENT = "kkk-saved-change";
const MAX = 200;
const EMPTY: SavedItem[] = [];

const isSafeHref = (h: unknown): h is string => typeof h === "string" && h.startsWith("/") && !h.startsWith("//") && h.length < 300;
function clean(x: unknown): SavedItem | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  if (!SAVED_TYPES.includes(o.type as SavedType) || typeof o.id !== "string" || typeof o.title !== "string" || !isSafeHref(o.href)) return null;
  return {
    type: o.type as SavedType,
    id: o.id.slice(0, 120),
    title: o.title.slice(0, 160),
    city: typeof o.city === "string" ? o.city.slice(0, 40) : "",
    href: o.href,
    image: typeof o.image === "string" && (o.image.startsWith("/") || o.image.startsWith("https://")) ? o.image : undefined,
    savedAt: typeof o.savedAt === "number" ? o.savedAt : 0,
  };
}

let cache: { raw: string | null; items: SavedItem[] } = { raw: null, items: EMPTY };
function read(): SavedItem[] {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return EMPTY;
  }
  if (raw === cache.raw) return cache.items;
  let items: SavedItem[] = EMPTY;
  try {
    const parsed = raw ? JSON.parse(raw) : [];
    items = Array.isArray(parsed) ? parsed.map(clean).filter((x): x is SavedItem => !!x) : EMPTY;
  } catch {
    items = EMPTY;
  }
  cache = { raw, items };
  return items;
}
function write(items: SavedItem[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(items.slice(0, MAX)));
  } catch {
    // storage full or blocked (private mode): nothing we can do
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  const onStorage = (e: StorageEvent) => e.key === KEY && cb();
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", onStorage); // other tabs
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", onStorage);
  };
}

/** All saved items (newest first). Empty during server render. */
export function useSaved(): SavedItem[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export const sameItem = (a: { type: string; id: string }, b: { type: string; id: string }) => a.type === b.type && a.id === b.id;

/** Adds or removes; returns true when the item is now saved. */
export function toggleSaved(item: Omit<SavedItem, "savedAt">): boolean {
  const items = read();
  if (items.some((x) => sameItem(x, item))) {
    write(items.filter((x) => !sameItem(x, item)));
    return false;
  }
  write([{ ...item, savedAt: Date.now() }, ...items]);
  return true;
}
export function addSaved(list: SavedItem[]) {
  const items = read();
  const fresh = list.filter((x) => !items.some((y) => sameItem(x, y)));
  write([...fresh.map((x) => ({ ...x, savedAt: Date.now() })), ...items]);
}
export const removeSaved = (item: { type: string; id: string }) => write(read().filter((x) => !sameItem(x, item)));
export const clearSaved = () => write([]);

/* ── Share link: /saved?list=… (base64url JSON of [type, id, title, city, href] rows) ──────── */

const TYPE_CODE: Record<SavedType, string> = { place: "p", food: "f", stay: "s", event: "e", blog: "b" };
const CODE_TYPE = Object.fromEntries(Object.entries(TYPE_CODE).map(([k, v]) => [v, k])) as Record<string, SavedType>;

const b64url = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64url = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));

export function encodeList(items: SavedItem[]): string {
  return b64url(JSON.stringify(items.slice(0, 60).map((x) => [TYPE_CODE[x.type], x.id, x.title, x.city, x.href])));
}
export function decodeList(param: string | null): SavedItem[] | null {
  if (!param || param.length > 12000) return null;
  try {
    const rows = JSON.parse(unb64url(param));
    if (!Array.isArray(rows)) return null;
    return rows
      .map((r) => (Array.isArray(r) ? clean({ type: CODE_TYPE[r[0]], id: r[1], title: r[2], city: r[3], href: r[4], savedAt: 0 }) : null))
      .filter((x): x is SavedItem => !!x);
  } catch {
    return null;
  }
}

/* ── Toast: one shared toast for every ♡ button (mounted once in the layout) ──────────────── */

export const SAVED_TOAST_EVENT = "kkk-saved-toast";
export const announceSaved = (saved: boolean, title: string) => window.dispatchEvent(new CustomEvent(SAVED_TOAST_EVENT, { detail: { saved, title } }));
