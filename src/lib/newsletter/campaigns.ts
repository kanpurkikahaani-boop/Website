import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { absoluteUrl } from "@/data/site";
import { sendMail } from "@/lib/email/brevo";
import { button, esc, layout, p, utm } from "@/lib/email/templates";
import { unsubscribeUrl } from "./unsubscribe";

/**
 * Newsletters, sent through Brevo to the ONE list (confirmed rows in Supabase `subscribers`):
 *  - "New blog" email: once per post, when it goes live (publish button or scheduled time).
 *  - Daily digest: 8:00 AM IST, only when there are new Daily Updates since the last digest.
 * Tests go to NEWSLETTER_TEST_EMAILS (comma-separated) or ADMIN_EMAIL, never to subscribers.
 */
export interface BlogForEmail {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  cover_url: string | null;
  cover_alt: string | null;
}
export interface UpdateItem {
  id: string;
  title: string;
  summary: string;
  category: string;
  city: string | null;
  link: string | null;
  published_at: string;
}
export interface SendReport {
  sent: number;
  failed: number;
  skipped?: string;
}

const CITY = { kanpur: "Kanpur", lucknow: "Lucknow", agra: "Agra", prayagraj: "Prayagraj", varanasi: "Varanasi", ayodhya: "Ayodhya" } as Record<string, string>;
const CATEGORY = { news: "News", event: "Event", festival: "Festival", "travel-alert": "Travel alert" } as Record<string, string>;

export function testRecipients() {
  return (process.env.NEWSLETTER_TEST_EMAILS || process.env.ADMIN_EMAIL || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export async function subscriberEmails(db: SupabaseClient) {
  const { data, error } = await db.from("subscribers").select("email").not("confirmed_at", "is", null).is("unsubscribed_at", null);
  if (error) throw error;
  return (data ?? []).map((r) => r.email as string);
}

async function sendEach(emails: string[], build: (email: string) => { subject: string; html: string; tags: string[] }): Promise<SendReport> {
  let sent = 0;
  let failed = 0;
  for (const email of emails) {
    const m = build(email);
    const r = await sendMail({ to: [{ email }], subject: m.subject, html: m.html, unsubscribeUrl: unsubscribeUrl(email), tags: m.tags });
    if (r.ok) sent++;
    else if (r.skipped) return { sent, failed, skipped: "BREVO_API_KEY is not set" };
    else failed++;
  }
  return { sent, failed };
}

// ───────────── new blog ─────────────
export function blogEmail(post: BlogForEmail, email: string, test = false) {
  const campaign = `blog-${post.slug}`;
  const read = utm(`/blogs/${post.slug}`, campaign, "button");
  const cover = post.cover_url ? (post.cover_url.startsWith("http") ? post.cover_url : absoluteUrl(post.cover_url)) : null;
  return {
    subject: `${test ? "[TEST] " : ""}New on Kanpur Ki Kahaani: ${post.title}`,
    tags: ["blog", test ? "test" : "live"],
    html: layout({
      campaign,
      preheader: post.excerpt.slice(0, 120),
      heading: post.title,
      body:
        (cover ? `<a href="${esc(utm(`/blogs/${post.slug}`, campaign, "cover"))}"><img src="${esc(cover)}" alt="${esc(post.cover_alt ?? "")}" width="548" style="display:block;width:100%;max-width:548px;height:auto;border-radius:14px;margin:0 0 18px;border:0"></a>` : "") +
        p(esc(post.excerpt)) +
        button("Read the full blog", read) +
        p(`More stories on <a href="${esc(utm("/blogs", campaign, "more"))}" style="color:#8e2b1e">our blog</a>.`),
      unsubscribeUrl: unsubscribeUrl(email),
      note: "You're receiving this because you subscribed on kanpurkikahaani.site.",
    }),
  };
}

export async function sendBlogEmail(db: SupabaseClient, post: BlogForEmail, opts: { test?: boolean } = {}): Promise<SendReport> {
  const emails = opts.test ? testRecipients() : await subscriberEmails(db);
  if (!emails.length) return { sent: 0, failed: 0, skipped: opts.test ? "No test address: set NEWSLETTER_TEST_EMAILS" : "No confirmed subscribers yet" };
  const report = await sendEach(emails, (e) => blogEmail(post, e, opts.test));
  if (!opts.test) await db.from("newsletter_sends").upsert({ kind: "blog", ref: post.slug, subject: post.title, recipients: report.sent, failed: report.failed }, { onConflict: "kind,ref" });
  return report;
}

/** Emails every post that has gone live in the last 3 days and hasn't been emailed (each post once). */
export async function sendDueBlogEmails(db: SupabaseClient) {
  const now = new Date();
  const { data } = await db
    .from("posts")
    .select("id, slug, title, excerpt, cover_url, cover_alt")
    .eq("status", "published")
    .is("emailed_at", null)
    .lte("published_at", now.toISOString())
    .gte("published_at", new Date(now.getTime() - 3 * 86400000).toISOString());
  const done: { slug: string; report: SendReport }[] = [];
  for (const post of (data ?? []) as BlogForEmail[]) {
    // claim the post first, so two triggers can never both send it
    const { data: claimed } = await db.from("posts").update({ emailed_at: now.toISOString() }).eq("id", post.id).is("emailed_at", null).select("id");
    if (!claimed?.length) continue;
    const report = await sendBlogEmail(db, post);
    if (report.skipped === "BREVO_API_KEY is not set") await db.from("posts").update({ emailed_at: null }).eq("id", post.id); // retry once email is set up
    done.push({ slug: post.slug, report });
  }
  return done;
}

// ───────────── daily digest ─────────────
export const istDate = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

export async function digestItems(db: SupabaseClient, now = new Date()) {
  const { data: last } = await db.from("newsletter_sends").select("created_at").eq("kind", "digest").order("created_at", { ascending: false }).limit(1).maybeSingle();
  const since = last?.created_at ?? new Date(now.getTime() - 24 * 3600 * 1000).toISOString();
  const { data, error } = await db.from("updates").select("id, title, summary, category, city, link, published_at").gt("published_at", since).lte("published_at", now.toISOString()).order("published_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as UpdateItem[];
}

/** Where an update in the digest links to: its own link, if it has one (the Daily Updates page was removed in v18). */
export function updateHref(u: UpdateItem) {
  return u.link || null;
}

export function digestEmail(items: UpdateItem[], date: string, email: string, test = false) {
  const campaign = `digest-${date}`;
  const nice = new Date(`${date}T12:00:00+05:30`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
  const rows = items
    .map((u) => {
      const target = updateHref(u);
      const href = target ? utm(target, campaign, u.id.slice(0, 8)) : null;
      const tag = [CATEGORY[u.category] ?? u.category, u.city ? CITY[u.city] : null].filter(Boolean).join(" · ");
      return `<tr><td style="padding:14px 0;border-bottom:1px solid #efe4da"><p style="margin:0 0 4px;font-size:11px;font-weight:bold;letter-spacing:.12em;text-transform:uppercase;color:#855a14">${esc(tag)}</p>${href ? `<a href="${esc(href)}" style="font-family:Georgia,serif;font-size:18px;font-weight:bold;color:#2a1e1a;text-decoration:none">${esc(u.title)}</a>` : `<span style="font-family:Georgia,serif;font-size:18px;font-weight:bold;color:#2a1e1a">${esc(u.title)}</span>`}<p style="margin:4px 0 6px">${esc(u.summary)}</p>${href ? `<a href="${esc(href)}" style="color:#8e2b1e;font-weight:bold;font-size:14px">Read more →</a>` : ""}</td></tr>`;
    })
    .join("");
  return {
    subject: `${test ? "[TEST] " : ""}Kanpur Ki Kahaani daily: ${items[0].title}${items.length > 1 ? ` + ${items.length - 1} more` : ""}`,
    tags: ["digest", test ? "test" : "live"],
    html: layout({
      campaign,
      preheader: items.map((u) => u.title).join(" · ").slice(0, 140),
      heading: `Your daily update · ${nice}`,
      body: `<table role="presentation" width="100%" cellspacing="0" cellpadding="0">${rows}</table>` + button("See upcoming events", utm("/events", campaign, "all")),
      unsubscribeUrl: unsubscribeUrl(email),
      note: "You're receiving this because you subscribed to daily updates on kanpurkikahaani.site.",
    }),
  };
}

/** The 8 AM job. No new updates → no email. Each day's digest is sent once (newsletter_sends). */
export async function sendDailyDigest(db: SupabaseClient, opts: { test?: boolean; now?: Date } = {}): Promise<SendReport & { items: number }> {
  const now = opts.now ?? new Date();
  const items = await digestItems(db, now);
  if (!items.length) return { sent: 0, failed: 0, items: 0, skipped: "No new updates today" };
  const date = istDate(now);
  if (opts.test) {
    const emails = testRecipients();
    if (!emails.length) return { sent: 0, failed: 0, items: items.length, skipped: "No test address: set NEWSLETTER_TEST_EMAILS" };
    return { ...(await sendEach(emails, (e) => digestEmail(items, date, e, true))), items: items.length };
  }
  const { error: claim } = await db.from("newsletter_sends").insert({ kind: "digest", ref: date, subject: items[0].title });
  if (claim) return { sent: 0, failed: 0, items: items.length, skipped: "Today's digest was already sent" };
  const emails = await subscriberEmails(db);
  const report = await sendEach(emails, (e) => digestEmail(items, date, e));
  if (report.skipped) await db.from("newsletter_sends").delete().eq("kind", "digest").eq("ref", date); // try again once email works
  else await db.from("newsletter_sends").update({ recipients: report.sent, failed: report.failed }).eq("kind", "digest").eq("ref", date);
  return { ...report, items: items.length };
}
