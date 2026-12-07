import { NextResponse, type NextRequest } from "next/server";
import { createServiceClient } from "@/lib/supabase/admin";
import { VISITOR_COOKIE, VISITOR_MAX_AGE, visitorHash, visitorId } from "@/lib/views";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const noStore = { "Cache-Control": "no-store" };

/** POST /api/reviews/helpful { id } → { helpful } — one 👍 per visitor (hashed first-party cookie) per review. */
export async function POST(req: NextRequest) {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return NextResponse.json({ helpful: null }, { status: 403, headers: noStore });
  const { id } = (await req.json().catch(() => ({}))) as { id?: string };
  if (!id || !UUID.test(id)) return NextResponse.json({ helpful: null }, { status: 400, headers: noStore });
  const db = createServiceClient();
  if (!db) return NextResponse.json({ helpful: null }, { status: 503, headers: noStore });
  const visitor = visitorId(req.cookies.get(VISITOR_COOKIE)?.value);
  const { data, error } = await db.rpc("vote_review_helpful", { p_review: id, p_visitor: visitorHash(visitor.id) });
  if (error) console.error("[reviews] helpful failed:", error.code, error.message);
  const res = NextResponse.json({ helpful: error || data === null ? null : Number(data) }, { status: error ? 500 : data === null ? 404 : 200, headers: noStore });
  if (visitor.isNew) res.cookies.set(VISITOR_COOKIE, visitor.id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: VISITOR_MAX_AGE });
  return res;
}
