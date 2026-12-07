import { NextResponse, type NextRequest } from "next/server";
import { addSubscriber } from "@/lib/newsletter/subscribers";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { reviewTarget } from "@/lib/reviews/items";
import { itemStats, listReviews } from "@/lib/reviews/server";
import { fieldErrors, REVIEW_SORTS, REVIEW_TYPES, reviewInputSchema, type ReviewSort, type ReviewSubmitResult, type ReviewType } from "@/lib/reviews/shared";
import { createServiceClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
const noStore = { "Cache-Control": "no-store" };

/** GET /api/reviews?type=place&id=taj-mahal&sort=newest&offset=0 → { stats, reviews, more } (approved only). */
// Browsers always re-check (a just-approved review shows on reload); the CDN may keep it briefly.
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const type = sp.get("type") as ReviewType;
  const id = sp.get("id") ?? "";
  const sort = (REVIEW_SORTS.includes(sp.get("sort") as ReviewSort) ? sp.get("sort") : "newest") as ReviewSort;
  const offset = Math.min(10_000, Math.max(0, Number(sp.get("offset")) || 0));
  if (!REVIEW_TYPES.includes(type) || !reviewTarget(type, id)) return NextResponse.json({ error: "not_found" }, { status: 404, headers: noStore });
  const [stats, page] = await Promise.all([itemStats(type, id), listReviews(type, id, sort, offset)]);
  return NextResponse.json({ stats, ...page }, { headers: { "Cache-Control": "no-cache", "CDN-Cache-Control": "public, s-maxage=30, stale-while-revalidate=120" } });
}

const json = (body: ReviewSubmitResult, status = 200) => NextResponse.json(body, { status, headers: noStore });

/**
 * POST /api/reviews — a visitor's review. Checked here (schema, bad words, links, honeypot, rate
 * limit, the item exists and isn't a sample), then saved as PENDING with the service key; it shows
 * on the site only after the team approves it in Admin → Reviews. One review per email per item.
 */
export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ status: "error", message: "invalid" }, 400);
  }
  // Bots that fill the hidden field get a quiet "thanks" and nothing is stored.
  if (typeof body === "object" && body && "website" in body && (body as { website?: unknown }).website) return json({ status: "pending" });
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return json({ status: "error", message: "invalid" }, 403);
  const parsed = reviewInputSchema.safeParse(body);
  if (!parsed.success) return json({ status: "error", message: "fields", fields: fieldErrors(parsed.error.issues) }, 400);
  const r = parsed.data;
  // counted only for well-formed reviews, so fixing a typo doesn't use up the allowance
  if (!rateLimit(`review:${clientIp(req.headers)}`, 10, 60 * 60 * 1000).ok) return json({ status: "error", message: "tooMany" }, 429);
  const target = reviewTarget(r.type, r.id);
  if (!target) return json({ status: "error", message: "invalid" }, 404);
  if (target.sample) return json({ status: "error", message: "sample" }, 403);

  const db = createServiceClient();
  if (!db) return json({ status: "error", message: "notOpen" }, 503);
  const { error } = await db.from("reviews").insert({
    item_type: r.type,
    item_id: r.id,
    name: r.name,
    email: r.email,
    rating: r.rating,
    title: r.title || null,
    body: r.body,
    visited_month: r.visited || null,
    lang: r.lang,
  });
  if (error?.code === "23505") return json({ status: "duplicate" }, 409);
  if (error) {
    console.error("[reviews] insert failed:", error.code, error.message);
    return json({ status: "error", message: /PGRST205|42P01/.test(error.code ?? "") ? "notOpen" : "failed" }, 500);
  }
  // Optional, unticked by default: the same newsletter list (and double opt-in) as the contact form.
  if (r.newsletter) {
    try {
      await addSubscriber(db, r.email, "review");
    } catch {
      // the review is saved; a newsletter hiccup shouldn't fail it
    }
  }
  return json({ status: "pending" });
}
