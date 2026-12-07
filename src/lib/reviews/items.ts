/**
 * What can be reviewed: every place, food spot and stay on the site, looked up by type + id, with
 * the page it lives on. Sample listings (sample food spots, every stay today) are shown with their
 * reviews closed: a review of a made-up business would present it as real.
 */
import { food } from "@/data/food";
import { allPlaces } from "@/data/places";
import { stays } from "@/data/stays";
import { foodHref, placeHref, stayHref } from "@/lib/item-links";
import type { ReviewType } from "./shared";

export interface ReviewTarget {
  type: ReviewType;
  id: string;
  name: string;
  city: string;
  href: string;
  /** Sample listing: reviews closed, no rating markup for search engines. */
  sample: boolean;
}

export function reviewTarget(type: ReviewType, id: string): ReviewTarget | null {
  if (type === "place") {
    const p = allPlaces.find((x) => x.slug === id);
    return p ? { type, id, name: p.name, city: p.city, href: placeHref(p.city, p.slug), sample: false } : null;
  }
  if (type === "food") {
    const f = food.find((x) => x.slug === id);
    if (!f) return null;
    return { type, id, name: f.name, city: f.city, href: foodHref(f.city, f.kind, f.slug), sample: Boolean(f.sample) };
  }
  const s = stays.find((x) => x.id === id);
  return s ? { type, id, name: s.name, city: s.city, href: stayHref(s.city, s.id), sample: s.sample === true } : null;
}
