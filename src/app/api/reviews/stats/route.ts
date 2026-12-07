import { NextResponse } from "next/server";
import { allReviewStats } from "@/lib/reviews/server";

export const dynamic = "force-dynamic";

/** GET /api/reviews/stats → { "place:taj-mahal": { count, average, breakdown }, … } (approved reviews only). */
// Browsers always re-check (a just-approved review shows on reload); the CDN may keep it briefly.
export async function GET() {
  return NextResponse.json(await allReviewStats(), { headers: { "Cache-Control": "no-cache", "CDN-Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } });
}
