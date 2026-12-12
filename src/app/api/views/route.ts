import { NextResponse, type NextRequest } from "next/server";
import { createPublicClient } from "@/lib/supabase/public";

export const dynamic = "force-dynamic";

const SLUG = /^[a-z0-9-]{1,120}$/;
const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" };

/**
 * GET /api/views?slugs=a,b,c → { views: { a: 12, b: 0 } } — current totals for up to 60 live posts,
 * in one request (v18.1). Blog cards use it so their counts are live even though the list pages
 * themselves are cached. Never counts a view (that's POST /api/views/{slug} on the story page).
 */
export async function GET(req: NextRequest) {
  const slugs = [...new Set((req.nextUrl.searchParams.get("slugs") ?? "").split(",").filter((s) => SLUG.test(s)))].slice(0, 60);
  const db = createPublicClient();
  if (!db || !slugs.length) return NextResponse.json({ views: {} }, { headers });
  const { data: posts, error } = await db.from("posts").select("id, slug").in("slug", slugs);
  if (error || !posts?.length) return NextResponse.json({ views: {} }, { headers });
  const { data: counts, error: cErr } = await db.from("post_view_counts").select("post_id, views").in("post_id", posts.map((p) => p.id));
  // Tables missing (migration 0010 not run): say nothing, the cards keep hiding the chip.
  if (cErr) return NextResponse.json({ views: {} }, { headers });
  const byId = new Map((counts ?? []).map((c) => [String(c.post_id), Number(c.views)]));
  return NextResponse.json({ views: Object.fromEntries(posts.map((p) => [p.slug, byId.get(String(p.id)) ?? 0])) }, { headers });
}
