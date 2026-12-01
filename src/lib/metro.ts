/**
 * Kanpur Metro: one data file (src/data/metro.json) feeds the schematic map, its downloads, the
 * traveller guide and the "Nearest metro" chips on place cards. Shared by server and client code.
 */
import raw from "@/data/metro.json";
import { institutions } from "@/data/campus";
import { food } from "@/data/food";
import { landmarks } from "@/data/history";
import { outdoor } from "@/data/outdoor";
import { kanpurPlaces } from "@/data/places";
import { shopping } from "@/data/shopping";
import { stays } from "@/data/stays";

export type LineId = "orange" | "blue";
export type StationStatus = "operational" | "coming-soon";

export interface Nearby {
  ref: string;
  km: number;
  mode: "walk" | "auto";
}

export interface Station {
  id: string;
  name: string;
  hindi: string;
  line: LineId;
  status: StationStatus;
  interchange?: LineId;
  nearby: Nearby[];
  tip?: boolean;
}

export interface Line {
  id: LineId;
  number: number;
  color: string;
  from: string;
  to: string;
  lengthKm: number;
  totalStations?: number;
  underConstruction?: boolean;
  note: string;
}

export const metro = raw as unknown as {
  lastChecked: string;
  official: { home: string; planner: string; timings: string; faqs: string; project: string; appName: string; customerCare: string };
  facts: { firstTrain: string; lastTrain: string; minFare: number; goSmartDiscountPct: number; goSmartCardPrice: number; peakHeadwayMin: number; motiJheelToIitMin: number; maxJourneyMin: number };
  routes: { id: string; stops: string[] }[];
  lines: Line[];
  stations: Station[];
};

export const METRO_PATH = "/discover-stay/metro-lines";
export const stationAnchor = (id: string) => `station-${id}`;
export const stationHref = (id: string) => `${METRO_PATH}#${stationAnchor(id)}`;

export const lineStations = (line: LineId) => metro.stations.filter((s) => s.line === line);
export const station = (id: string) => metro.stations.find((s) => s.id === id);
export const lineOf = (id: LineId) => metro.lines.find((l) => l.id === id)!;

// ---------- our own pages for each referenced place ----------
export interface PlaceRef {
  ref: string;
  name: string;
  href: string;
  /** Translation key of the page the card is on (e.g. nav.tourism). */
  pageKey: string;
  pageLabel: string;
}

const collections: Record<string, (slug: string) => Omit<PlaceRef, "ref"> | null | undefined> = {
  places: (s) => {
    const p = kanpurPlaces.find((x) => x.slug === s);
    return p && { name: p.name, href: `/tourism#${s}`, pageKey: "nav.tourism", pageLabel: "Tourism in Kanpur" };
  },
  landmarks: (s) => {
    const p = landmarks.find((x) => x.slug === s);
    return p && { name: p.name, href: `/culture-history#${s}`, pageKey: "nav.culture", pageLabel: "Culture & History" };
  },
  shopping: (s) => {
    const p = shopping.find((x) => x.slug === s && x.city === "kanpur");
    return p && { name: p.name, href: `/shopping#${s}`, pageKey: "nav.shopping", pageLabel: "Shopping Streets" };
  },
  food: (s) => {
    const p = food.find((x) => x.slug === s && x.city === "kanpur" && !x.sample);
    return p && { name: p.name, href: `/food-nightlife?tab=${p.kind}#${s}`, pageKey: "nav.food", pageLabel: "Food & Night Life" };
  },
  outdoor: (s) => {
    const p = outdoor.find((x) => x.slug === s);
    return p && { name: p.name, href: `/outdoor-sports#${s}`, pageKey: "nav.outdoor", pageLabel: "Outdoor & Sports" };
  },
  campus: (s) => {
    const p = institutions.find((x) => x.slug === s);
    return p && { name: p.name, href: `/discover-stay/campus#${s}`, pageKey: "nav.campus", pageLabel: "Campus Life" };
  },
  stays: (s) => {
    const p = stays.find((x) => x.slug === s && x.city === "kanpur");
    // Stays are sample listings: link the AREA, never present the made-up hotel as real.
    return p && { name: p.area, href: `/discover-stay/accommodation#${s}`, pageKey: "nav.accommodation", pageLabel: "Accommodation" };
  },
};

export function resolveRef(ref: string): PlaceRef | null {
  const [col, slug] = ref.split(":");
  const r = collections[col]?.(slug ?? "");
  return r ? { ref, ...r } : null;
}

/** Same place shown on several pages (e.g. JK Temple on Tourism and on Culture & History). */
const ALIASES: Record<string, string> = {
  "landmarks:jk-temple": "places:jk-temple",
  "landmarks:phool-bagh": "places:phool-bagh",
  "landmarks:kanpur-memorial-church": "places:kanpur-memorial-church",
  "outdoor:allen-forest-zoo": "places:allen-forest-zoo",
  "outdoor:nana-rao-park": "places:nana-rao-park",
  "places:naveen-market": "shopping:naveen-market",
};

export interface MetroHint {
  station: Station;
  line: Line;
  km: number;
  mode: "walk" | "auto";
}

/** Nearest metro station for a card on our site (e.g. "places:moti-jheel"), or null. */
export function nearestMetro(ref: string): MetroHint | null {
  const keys = [ref, ALIASES[ref], ...Object.entries(ALIASES).filter(([, v]) => v === ref).map(([k]) => k)].filter(Boolean) as string[];
  for (const s of metro.stations) {
    const n = s.nearby.find((x) => keys.includes(x.ref));
    if (n) return { station: s, line: lineOf(s.line), km: n.km, mode: n.mode };
  }
  return null;
}

/** Every nearby ref must point at a card that exists (checked by tests and the build). */
export function brokenRefs() {
  return metro.stations.flatMap((s) => s.nearby.filter((n) => !resolveRef(n.ref)).map((n) => `${s.id} → ${n.ref}`));
}

export const walkMinutes = (km: number) => Math.max(1, Math.round((km * 1000) / 80));
