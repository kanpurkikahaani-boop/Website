import { NextResponse, type NextRequest } from "next/server";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { createPublicClient } from "@/lib/supabase/public";
import { translate, translateConfigured } from "@/lib/translate/google";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const TARGETS = ["en", "hi", "bho", "ur"] as const;
type Target = (typeof TARGETS)[number];

/**
 * POST /api/reviews/translate { id, target } → { title, body } — machine translation of one approved
 * review, only when a reader taps "Translate". Reviews themselves always stay as written.
 */
export async function POST(req: NextRequest) {
  const { id, target } = (await req.json().catch(() => ({}))) as { id?: string; target?: Target };
  if (!id || !UUID.test(id) || !target || !TARGETS.includes(target)) return NextResponse.json({ error: "invalid" }, { status: 400 });
  if (!translateConfigured()) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  if (!rateLimit(`review-tr:${clientIp(req.headers)}`, 30, 10 * 60 * 1000).ok) return NextResponse.json({ error: "tooMany" }, { status: 429 });
  const db = createPublicClient();
  const { data } = db ? await db.from("public_reviews").select("title, body, lang").eq("id", id).maybeSingle() : { data: null };
  if (!data) return NextResponse.json({ error: "not_found" }, { status: 404 });
  try {
    const texts = [data.body as string, ...(data.title ? [data.title as string] : [])];
    const [body, title] = await translate(texts, target, "text", data.lang === "en" ? "en" : null);
    return NextResponse.json({ body, title: title ?? null }, { headers: { "Cache-Control": "public, s-maxage=86400" } });
  } catch (e) {
    console.error("[reviews] translate failed:", e);
    return NextResponse.json({ error: "failed" }, { status: 502 });
  }
}
