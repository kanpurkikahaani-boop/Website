import "server-only";
import { createPublicClient } from "@/lib/supabase/public";
import { EMPTY_STATS, REVIEWS_PER_PAGE, statsKey, type PublicReview, type ReviewSort, type ReviewStats, type ReviewType } from "./shared";

interface StatsRow {
  item_type: ReviewType;
  item_id: string;
  count: number;
  average: number;
  r5: number;
  r4: number;
  r3: number;
  r2: number;
  r1: number;
}
const toStats = (r: StatsRow): ReviewStats => ({ count: r.count, average: Number(r.average), breakdown: [r.r5, r.r4, r.r3, r.r2, r.r1] });

/** Approved-review stats for every item, keyed "type:id". Empty when Supabase / migration 0015 isn't there. */
export async function allReviewStats(): Promise<Record<string, ReviewStats>> {
  const db = createPublicClient();
  if (!db) return {};
  const { data, error } = await db.from("review_stats").select("item_type, item_id, count, average, r5, r4, r3, r2, r1");
  if (error) {
    if (!/PGRST205|42P01/.test(error.code ?? "")) console.error("[reviews] stats failed:", error.code, error.message);
    return {};
  }
  return Object.fromEntries((data as StatsRow[]).map((r) => [statsKey(r.item_type, r.item_id), toStats(r)]));
}

export async function itemStats(type: ReviewType, id: string): Promise<ReviewStats> {
  const db = createPublicClient();
  if (!db) return EMPTY_STATS;
  const { data } = await db.from("review_stats").select("item_type, item_id, count, average, r5, r4, r3, r2, r1").eq("item_type", type).eq("item_id", id).maybeSingle();
  return data ? toStats(data as StatsRow) : EMPTY_STATS;
}

/** One page of approved reviews, plus whether there are more. */
export async function listReviews(type: ReviewType, id: string, sort: ReviewSort, offset: number): Promise<{ reviews: PublicReview[]; more: boolean }> {
  const db = createPublicClient();
  if (!db) return { reviews: [], more: false };
  let q = db.from("public_reviews").select("id, name, rating, title, body, visited_month, lang, helpful, created_at").eq("item_type", type).eq("item_id", id);
  q = sort === "newest" ? q.order("created_at", { ascending: false }) : q.order("rating", { ascending: sort === "lowest" }).order("created_at", { ascending: false });
  // one extra row tells us whether "Load more" is needed
  const { data, error } = await q.range(offset, offset + REVIEWS_PER_PAGE);
  if (error) {
    console.error("[reviews] list failed:", error.code, error.message);
    return { reviews: [], more: false };
  }
  const rows = (data ?? []) as PublicReview[];
  return { reviews: rows.slice(0, REVIEWS_PER_PAGE), more: rows.length > REVIEWS_PER_PAGE };
}
