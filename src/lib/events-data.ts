/**
 * Live Events tab data: src/data/events.json (edited by hand, no code changes needed), plus any
 * events the team adds in the admin panel (Supabase), converted to the same shape.
 * Shared by the server page and the client listing, so it must stay free of server-only imports.
 */
import { z } from "zod";
import raw from "@/data/events.json";
import { bookMyShowCityUrls } from "@/data/site";

export const EVENT_CITIES = ["kanpur", "lucknow", "agra", "prayagraj", "varanasi", "ayodhya"] as const;
export type EventCity = (typeof EVENT_CITIES)[number];

/** District has no per-city events page we can link, so "Browse on District" opens its events home. */
export const DISTRICT_EVENTS_URL = "https://www.district.in/events/";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "use YYYY-MM-DD");
const httpsUrl = z.string().url().startsWith("https://");

export const offerSchema = z.object({
  platform: z.enum(["BookMyShow", "District", "Both"]),
  text: z.string().min(1),
  code: z.string().optional(),
  validTill: isoDate.optional(),
});

export const eventSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  genre: z.string().min(1),
  city: z.enum(EVENT_CITIES),
  venue: z.string(),
  date: isoDate,
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "use 24-hour HH:MM").nullable().optional(),
  endDate: isoDate.nullable().optional(),
  language: z.string().nullable().optional(),
  priceFrom: z.number().min(0).nullable().optional(),
  posterImage: httpsUrl.nullable().optional(),
  shortDescription: z.string(),
  bookMyShowUrl: httpsUrl.refine((u) => u.startsWith("https://in.bookmyshow.com/"), "must be an in.bookmyshow.com link"),
  districtUrl: httpsUrl.refine((u) => /^https:\/\/(www\.)?district\.in\//.test(u), "must be a district.in link"),
  offers: z.array(offerSchema).default([]),
  lastVerified: isoDate,
  sample: z.boolean().optional(),
});

export const fileSchema = z.object({
  genres: z.array(z.object({ value: z.string(), label: z.string() })).min(1),
  events: z.array(eventSchema),
});

export type EventOffer = z.infer<typeof offerSchema>;
export type EventItem = z.infer<typeof eventSchema> & { source?: "file" | "admin" };
export type Genre = { value: string; label: string };

/** Parse and check the events file (throws with a readable message when an edit breaks it). */
export function parseEventsFile(data: unknown): { genres: Genre[]; events: EventItem[] } {
  const parsed = fileSchema.safeParse(data);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    throw new Error(`events.json: ${first.path.join(".")}: ${first.message}`);
  }
  const values = new Set(parsed.data.genres.map((g) => g.value));
  for (const e of parsed.data.events) {
    if (!values.has(e.genre)) throw new Error(`events.json: event "${e.id}" has unknown genre "${e.genre}"`);
  }
  const ids = new Set<string>();
  for (const e of parsed.data.events) {
    if (ids.has(e.id)) throw new Error(`events.json: duplicate id "${e.id}"`);
    ids.add(e.id);
  }
  return { genres: parsed.data.genres, events: parsed.data.events.map((e) => ({ ...e, source: "file" as const })) };
}

export function loadEventsFile() {
  return parseEventsFile(raw);
}

// ---------- links ----------
/** City/category pages (not a single event): the button reads "Browse on …" instead of "Book on …". */
export function isBrowseUrl(url: string) {
  return (
    /in\.bookmyshow\.com\/explore\//.test(url) ||
    /in\.bookmyshow\.com\/?$/.test(url) ||
    /district\.in\/events\/?$/.test(url) ||
    /district\.in\/events\/[a-z-]+-in-[a-z-]+-book-tickets\/?$/.test(url)
  );
}

// ---------- dates (all in India time) ----------
const IST = "+05:30";
export const startOf = (e: Pick<EventItem, "date" | "time">) => new Date(`${e.date}T${e.time ?? "00:00"}:00${IST}`);
/** End of the event's last day (an event stays listed until its last day is over). */
export const endOf = (e: Pick<EventItem, "date" | "endDate">) => new Date(`${e.endDate ?? e.date}T23:59:59${IST}`);
export const isUpcoming = (e: EventItem, now = new Date()) => endOf(e).getTime() >= now.getTime();

/** YYYY-MM-DD for "now" in India. */
export function todayIST(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

const addDays = (ymd: string, n: number) => {
  const d = new Date(`${ymd}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const weekday = (ymd: string) => new Date(`${ymd}T12:00:00Z`).getUTCDay(); // 0 = Sunday

export const WHEN_VALUES = ["all", "weekend", "week", "month"] as const;
export type When = (typeof WHEN_VALUES)[number];

/** [from, to] inclusive date range for a "when" filter, from today's date in India. */
export function whenRange(when: When, today: string): [string, string] | null {
  if (when === "all") return null;
  const wd = weekday(today);
  if (when === "week") return [today, addDays(today, wd === 0 ? 0 : 7 - wd)]; // today → Sunday
  if (when === "weekend") {
    if (wd === 6) return [today, addDays(today, 1)];
    if (wd === 0) return [today, today];
    return [addDays(today, 6 - wd), addDays(today, 7 - wd)]; // coming Sat–Sun
  }
  const [y, m] = today.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return [today, `${today.slice(0, 7)}-${String(last).padStart(2, "0")}`];
}

export function inRange(e: EventItem, range: [string, string] | null) {
  if (!range) return true;
  const start = e.date;
  const end = e.endDate ?? e.date;
  return start <= range[1] && end >= range[0];
}

export function sortEvents(a: EventItem, b: EventItem) {
  return startOf(a).getTime() - startOf(b).getTime() || a.title.localeCompare(b.title);
}

// ---------- admin (Supabase) events → the same shape ----------
const CATEGORY_TO_GENRE: Record<string, string> = {
  cultural: "spiritual",
  festival: "spiritual",
  music: "music",
  comedy: "comedy",
  sports: "sports",
  expo: "exhibitions",
  literature: "poetry",
  workshop: "workshops",
  theatre: "theatre",
};

export interface AdminEventLike {
  id: string;
  title: string;
  category: string;
  city: string;
  venue: string;
  startAt: string;
  endAt: string | null;
  bmsUrl: string | null;
  sourceUrl: string | null;
  imageUrl?: string | null;
  description?: string | null;
}

const istParts = (iso: string) => {
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(iso));
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  return { date: `${g("year")}-${g("month")}-${g("day")}`, time: `${g("hour")}:${g("minute")}` };
};

export function fromAdminEvent(e: AdminEventLike): EventItem | null {
  if (!(EVENT_CITIES as readonly string[]).includes(e.city)) return null;
  const city = e.city as EventCity;
  const start = istParts(e.startAt);
  const end = e.endAt ? istParts(e.endAt).date : null;
  return {
    id: `admin-${e.id}`,
    title: e.title,
    genre: CATEGORY_TO_GENRE[e.category] ?? "spiritual",
    city,
    venue: e.venue,
    date: start.date,
    time: start.time,
    endDate: end && end !== start.date ? end : null,
    language: null,
    priceFrom: null,
    posterImage: e.imageUrl && e.imageUrl.startsWith("https://") ? e.imageUrl : null,
    shortDescription: e.description ?? "",
    bookMyShowUrl: e.bmsUrl ?? bookMyShowCityUrls[city],
    districtUrl: DISTRICT_EVENTS_URL,
    offers: [],
    lastVerified: start.date,
    source: "admin",
  };
}
