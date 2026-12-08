/** Reviews: types and constants with no dependencies (safe to import in eagerly loaded client code). */
export const REVIEW_TYPES = ["place", "food", "stay"] as const;
export type ReviewType = (typeof REVIEW_TYPES)[number];
export const REVIEW_SORTS = ["newest", "highest", "lowest"] as const;
export type ReviewSort = (typeof REVIEW_SORTS)[number];
/** Reviews shown per "page" (then "Load more"). */
export const REVIEWS_PER_PAGE = 5;
export const BODY_MIN = 20;
export const BODY_MAX = 1000;

export interface PublicReview {
  id: string;
  name: string;
  rating: number;
  title: string | null;
  body: string;
  visited_month: string | null;
  lang: "en" | "hi" | "bho" | "ur";
  helpful: number;
  created_at: string;
}

export interface ReviewStats {
  count: number;
  average: number;
  /** How many 5★, 4★ … 1★ reviews (index 0 = 5 stars). */
  breakdown: [number, number, number, number, number];
}
export const EMPTY_STATS: ReviewStats = { count: 0, average: 0, breakdown: [0, 0, 0, 0, 0] };
/** "place:taj-mahal" — key of the stats map. */
export const statsKey = (type: ReviewType, id: string) => `${type}:${id}`;
