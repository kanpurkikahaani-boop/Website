import { NextResponse } from "next/server";
import { isAuthorizedCron } from "@/lib/cron-auth";
import { sendDailyDigest, sendDueBlogEmails } from "@/lib/newsletter/campaigns";
import { sendConfirmation } from "@/lib/newsletter/subscribers";
import { createServiceClient } from "@/lib/supabase/admin";
import { translateNewPosts } from "@/lib/translate/posts";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * GET /api/cron/daily-digest (Bearer CRON_SECRET) — runs daily at 02:30 UTC = 8:00 AM IST (vercel.json).
 * Sends any due "new blog" emails, then the daily digest of new Daily Updates (none → no email),
 * then confirmation requests to older subscribers who never got one.
 */
export async function GET(req: Request) {
  if (!isAuthorizedCron(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = createServiceClient();
  if (!db) return NextResponse.json({ error: "Supabase is not configured" }, { status: 503 });
  const translated = await translateNewPosts(db);
  const blogs = await sendDueBlogEmails(db);
  const digest = await sendDailyDigest(db);
  // Subscribers from before double opt-in (or whose email failed): ask them to confirm, 50 a day.
  const { data: unconfirmed } = await db.from("subscribers").select("email").is("confirmed_at", null).is("unsubscribed_at", null).is("confirmation_sent_at", null).limit(50);
  let confirmations = 0;
  for (const s of unconfirmed ?? []) {
    if (!(await sendConfirmation(s.email))) break;
    await db.from("subscribers").update({ confirmation_sent_at: new Date().toISOString() }).eq("email", s.email);
    confirmations++;
  }
  return NextResponse.json({ translated, blogs, digest, confirmations }, { headers: { "Cache-Control": "no-store" } });
}
