import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendMail } from "@/lib/email/brevo";
import { button, layout, p, utm } from "@/lib/email/templates";
import { confirmUrl, unsubscribeUrl } from "./unsubscribe";

export type AddResult = "new" | "pending" | "confirmed" | "resubscribed";

/**
 * Adds an email to the one subscriber list (Supabase `subscribers`) without duplicates, and sends
 * the double opt-in email when the address isn't confirmed yet (at most once a day per address).
 */
export async function addSubscriber(db: SupabaseClient, email: string, source: string, cities: string[] = []): Promise<AddResult> {
  const { data: existing, error } = await db.from("subscribers").select("id, unsubscribed_at, confirmed_at, confirmation_sent_at").eq("email", email).maybeSingle();
  if (error?.code === "42703") return addSubscriberLegacy(db, email, source, cities);
  if (error) throw error;
  let result: AddResult;
  if (!existing) {
    const { error: e } = await db.from("subscribers").insert({ email, cities, source, consent: true });
    if (e && e.code !== "23505") throw e;
    result = "new";
  } else if (existing.unsubscribed_at) {
    await db.from("subscribers").update({ unsubscribed_at: null, confirmed_at: null, consent: true, source }).eq("id", existing.id);
    result = "resubscribed";
  } else {
    result = existing.confirmed_at ? "confirmed" : "pending";
  }
  const recentlySent = existing?.confirmation_sent_at && Date.now() - new Date(existing.confirmation_sent_at).getTime() < 86400000 && result === "pending";
  if (result !== "confirmed" && !recentlySent) {
    const sent = await sendConfirmation(email);
    if (sent) await db.from("subscribers").update({ confirmation_sent_at: new Date().toISOString() }).eq("email", email);
  }
  return result;
}

/**
 * Until migration 0012 runs (no confirmed_at column, older source list): the old single opt-in,
 * so sign-ups keep working. Confirmation emails start once the migration is in.
 */
async function addSubscriberLegacy(db: SupabaseClient, email: string, source: string, cities: string[]): Promise<AddResult> {
  const { data: existing } = await db.from("subscribers").select("id, unsubscribed_at").eq("email", email).maybeSingle();
  if (existing?.unsubscribed_at) {
    await db.from("subscribers").update({ unsubscribed_at: null, consent: true }).eq("id", existing.id);
    return "resubscribed";
  }
  if (existing) return "confirmed";
  const legacySource = ["home_popup", "home_band", "blog"].includes(source) ? source : "home_band";
  const { error } = await db.from("subscribers").insert({ email, cities, source: legacySource, consent: true });
  if (error && error.code !== "23505") throw error;
  return error ? "confirmed" : "new";
}

export async function sendConfirmation(email: string) {
  const r = await sendMail({
    to: [{ email }],
    subject: "Please confirm your subscription to Kanpur Ki Kahaani",
    html: layout({
      campaign: "confirm",
      preheader: "One click to start getting our stories and daily updates.",
      heading: "Confirm your subscription",
      body:
        p("Thanks for joining Kanpur Ki Kahaani! Please confirm your email address to start receiving our new blog posts and daily updates from Kanpur and nearby cities.") +
        button("Yes, subscribe me", confirmUrl(email)) +
        p(`If you didn't sign up, just ignore this email and you won't hear from us. <a href="${utm("/privacy", "confirm")}" style="color:#8e2b1e">Privacy notice</a>`),
      unsubscribeUrl: unsubscribeUrl(email),
    }),
    unsubscribeUrl: unsubscribeUrl(email),
    tags: ["confirm"],
  });
  return r.ok;
}
