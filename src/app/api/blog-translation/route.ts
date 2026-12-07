import { NextResponse } from "next/server";
import { createPublicClient } from "@/lib/supabase/public";
import { getPostTranslationPublic } from "@/lib/translate/posts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LANGS = new Set(["hi", "bho", "ur"]);

/**
 * GET /api/blog-translation?post=<id>&lang=hi — the saved Hindi / Bhojpuri / Urdu version of a
 * published blog. Loaded only when a reader picks that language, so English pages stay light.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const post = url.searchParams.get("post") ?? "";
  const lang = url.searchParams.get("lang") ?? "";
  if (!UUID.test(post) || !LANGS.has(lang)) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const db = createPublicClient();
  const t = db ? await getPostTranslationPublic(db, post, lang as "hi" | "bho" | "ur") : null;
  // Browsers always re-check (so a correction shows on the next visit); Vercel's CDN keeps it a minute.
  const headers = { "Cache-Control": "public, max-age=0, must-revalidate", "CDN-Cache-Control": "public, max-age=60, stale-while-revalidate=600" };
  if (!t) return NextResponse.json({ error: "not found" }, { status: 404, headers });
  return NextResponse.json(t, { headers });
}
