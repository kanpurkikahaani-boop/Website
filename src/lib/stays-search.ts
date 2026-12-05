/**
 * Accommodation search: pure functions shared by the page and the tests.
 * Dates are calendar dates (YYYY-MM-DD) in India; a stay is available when none of the nights
 * check-in … check-out−1 falls inside one of its unavailableDates ranges.
 */
import type { CitySlug, Stay, StayType } from "@/data/types";

export const STAY_CITIES: CitySlug[] = ["kanpur", "lucknow", "agra", "prayagraj", "varanasi", "ayodhya"];
export const CITY_NAMES: Record<CitySlug, string> = { kanpur: "Kanpur", lucknow: "Lucknow", agra: "Agra", prayagraj: "Prayagraj", varanasi: "Varanasi", ayodhya: "Ayodhya" };

/** MakeMyTrip city listing pages (no date-prefilled public URL could be verified). */
const MMT_CITY: Record<CitySlug, string> = {
  kanpur: "https://www.makemytrip.com/hotels/kanpur-hotels.html",
  lucknow: "https://www.makemytrip.com/hotels/lucknow-hotels.html",
  agra: "https://www.makemytrip.com/hotels/agra-hotels.html",
  prayagraj: "https://www.makemytrip.com/hotels/prayagraj_allahabad/best-hotels-in-prayagraj_allahabad.html",
  varanasi: "https://www.makemytrip.com/hotels/varanasi-hotels.html",
  ayodhya: "https://www.makemytrip.com/hotels/ayodhya-hotels.html",
};

/** Slider top: "₹20,000+" means no upper limit. */
export const PRICE_CAP = 20000;
export const BUDGETS = [
  { id: "u2", label: "Under ₹2,000", min: 0, max: 2000 },
  { id: "2-5", label: "₹2,000–5,000", min: 2000, max: 5000 },
  { id: "5-10", label: "₹5,000–10,000", min: 5000, max: 10000 },
  { id: "10p", label: "₹10,000+", min: 10000, max: PRICE_CAP },
] as const;

export type Sort = "recommended" | "price-asc" | "price-desc" | "rating";

export interface Search {
  city: CitySlug;
  checkin: string | null;
  checkout: string | null;
  adults: number;
  children: number;
  rooms: number;
  types: StayType[];
  min: number;
  max: number;
  /** minimum star rating, 0 = any */
  stars: number;
  /** minimum guest rating, 0 = any */
  score: number;
  freeCancellation: boolean;
  breakfast: boolean;
  payAtProperty: boolean;
  /** km from the city centre, 0 = any */
  maxDistance: number;
  sort: Sort;
}

export const DEFAULT_SEARCH: Search = {
  city: "kanpur",
  checkin: null,
  checkout: null,
  adults: 2,
  children: 0,
  rooms: 1,
  types: [],
  min: 0,
  max: PRICE_CAP,
  stars: 0,
  score: 0,
  freeCancellation: false,
  breakfast: false,
  payAtProperty: false,
  maxDistance: 0,
  sort: "recommended",
};

const ymd = /^\d{4}-\d{2}-\d{2}$/;
const toUtc = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
export const addDays = (d: string, n: number) => new Date(toUtc(d) + n * 86400000).toISOString().slice(0, 10);
export const nightsBetween = (a: string, b: string) => Math.round((toUtc(b) - toUtc(a)) / 86400000);
export const todayIST = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

/** Valid stay dates: both set, check-in not in the past, check-out after check-in. */
export function validDates(checkin: string | null, checkout: string | null, today: string) {
  return !!checkin && !!checkout && ymd.test(checkin) && ymd.test(checkout) && checkin >= today && checkout > checkin;
}

/** Free for every night from check-in to the night before check-out. */
export function isAvailable(stay: Pick<Stay, "unavailableDates">, checkin: string, checkout: string) {
  const lastNight = addDays(checkout, -1);
  return stay.unavailableDates.every((r) => r.to < checkin || r.from > lastNight);
}

export function offerActive(o: { validTill: string } | null | undefined, today: string) {
  return !!o && o.validTill >= today;
}

export function filterStays(all: Stay[], q: Search, today: string) {
  const dates = validDates(q.checkin, q.checkout, today);
  const list = all.filter(
    (s) =>
      s.city === q.city &&
      (q.types.length === 0 || q.types.includes(s.type)) &&
      s.pricePerNight >= q.min &&
      (q.max >= PRICE_CAP || s.pricePerNight <= q.max) &&
      s.starRating >= q.stars &&
      s.guestRating >= q.score &&
      (!q.freeCancellation || s.freeCancellation) &&
      (!q.breakfast || s.breakfastIncluded) &&
      (!q.payAtProperty || s.payAtProperty) &&
      (!q.maxDistance || s.distanceFromCentreKm <= q.maxDistance) &&
      (!dates || isAvailable(s, q.checkin!, q.checkout!)),
  );
  const rec = (s: Stay) => s.guestRating * 10 + s.starRating * 3 + (offerActive(s.offer, today) ? 4 : 0) - s.distanceFromCentreKm * 0.3;
  const sorters: Record<Sort, (a: Stay, b: Stay) => number> = {
    recommended: (a, b) => rec(b) - rec(a),
    "price-asc": (a, b) => a.pricePerNight - b.pricePerNight,
    "price-desc": (a, b) => b.pricePerNight - a.pricePerNight,
    rating: (a, b) => b.guestRating - a.guestRating || b.reviewCount - a.reviewCount,
  };
  return [...list].sort(sorters[q.sort]);
}

/** Booking links: the stay's own listing when the data has one, else a search for its area and dates. */
export function bookingLinks(stay: Stay, q: Search, today: string) {
  const city = CITY_NAMES[stay.city];
  const dates = validDates(q.checkin, q.checkout, today);
  const b = new URLSearchParams({ ss: `${stay.area}, ${city}, Uttar Pradesh, India` });
  if (dates) {
    b.set("checkin", q.checkin!);
    b.set("checkout", q.checkout!);
  }
  b.set("group_adults", String(q.adults));
  b.set("group_children", String(q.children));
  b.set("no_rooms", String(q.rooms));
  const a = new URLSearchParams();
  if (dates) {
    a.set("checkin", q.checkin!);
    a.set("checkout", q.checkout!);
  }
  a.set("adults", String(q.adults));
  if (q.children) a.set("children", String(q.children));
  return {
    booking: stay.bookingLinks.booking ?? `https://www.booking.com/searchresults.html?${b}`,
    makemytrip: stay.bookingLinks.makemytrip ?? MMT_CITY[stay.city],
    airbnb: stay.bookingLinks.airbnb ?? `https://www.airbnb.co.in/s/${encodeURIComponent(`${stay.area}, ${city}`)}/homes?${a}`,
  };
}

// ---------- URL query (?city=agra&checkin=2026-12-05&checkout=2026-12-10…) ----------
const num = (v: string | null, d: number, lo: number, hi: number) => {
  const n = Number(v);
  return v !== null && v !== "" && Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : d;
};

export function parseSearch(p: URLSearchParams, types: readonly string[]): Search {
  const city = (p.get("city") ?? "").toLowerCase() as CitySlug;
  const sort = p.get("sort") as Sort;
  return {
    city: STAY_CITIES.includes(city) ? city : DEFAULT_SEARCH.city,
    checkin: ymd.test(p.get("checkin") ?? "") ? p.get("checkin") : null,
    checkout: ymd.test(p.get("checkout") ?? "") ? p.get("checkout") : null,
    adults: num(p.get("adults"), 2, 1, 16),
    children: num(p.get("children"), 0, 0, 10),
    rooms: num(p.get("rooms"), 1, 1, 8),
    types: (p.get("types") ?? "").split(",").filter((t): t is StayType => types.includes(t)),
    min: num(p.get("min"), 0, 0, PRICE_CAP),
    max: num(p.get("max"), PRICE_CAP, 0, PRICE_CAP),
    stars: num(p.get("stars"), 0, 0, 5),
    score: num(p.get("score"), 0, 0, 10),
    freeCancellation: p.get("cancel") === "1",
    breakfast: p.get("breakfast") === "1",
    payAtProperty: p.get("pay") === "1",
    maxDistance: num(p.get("dist"), 0, 0, 50),
    sort: (["recommended", "price-asc", "price-desc", "rating"] as Sort[]).includes(sort) ? sort : "recommended",
  };
}

export function searchToQuery(q: Search) {
  const p = new URLSearchParams();
  const D = DEFAULT_SEARCH;
  p.set("city", q.city);
  if (q.checkin) p.set("checkin", q.checkin);
  if (q.checkout) p.set("checkout", q.checkout);
  if (q.adults !== D.adults) p.set("adults", String(q.adults));
  if (q.children) p.set("children", String(q.children));
  if (q.rooms !== D.rooms) p.set("rooms", String(q.rooms));
  if (q.types.length) p.set("types", q.types.join(","));
  if (q.min) p.set("min", String(q.min));
  if (q.max < PRICE_CAP) p.set("max", String(q.max));
  if (q.stars) p.set("stars", String(q.stars));
  if (q.score) p.set("score", String(q.score));
  if (q.freeCancellation) p.set("cancel", "1");
  if (q.breakfast) p.set("breakfast", "1");
  if (q.payAtProperty) p.set("pay", "1");
  if (q.maxDistance) p.set("dist", String(q.maxDistance));
  if (q.sort !== "recommended") p.set("sort", q.sort);
  return p.toString();
}
