import raw from "./stays.json";
import type { Stay, StayType } from "./types";

/**
 * Accommodation data lives in src/data/stays.json (stays, current offers, types, amenities).
 * These are SAMPLE listings: names are illustrative and figures approximate. Booking buttons
 * search each partner site for the AREA and dates, never for a made-up hotel.
 */
interface StaysFile {
  types: StayType[];
  amenities: Record<string, string>;
  citiesWithMetro: string[];
  currentOffers: CurrentOffer[];
  stays: Omit<Stay, "slug">[];
}

export interface CurrentOffer {
  id: string;
  partner: "Booking.com" | "MakeMyTrip" | "Airbnb";
  title: string;
  details: string;
  validTill: string;
  url: string;
}

const file = raw as unknown as StaysFile;

export const stays: Stay[] = file.stays.map((s) => ({ ...s, slug: s.id }));
export const stayTypes = file.types;
export const amenityLabels = file.amenities;
export const citiesWithMetro = file.citiesWithMetro;
export const currentOffers = file.currentOffers;
