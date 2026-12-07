"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { sendBlogEmail, sendDailyDigest, type BlogForEmail } from "@/lib/newsletter/campaigns";
import { createServiceClient } from "@/lib/supabase/admin";
import { createSessionClient } from "@/lib/supabase/server";

export type NewsletterResult = { ok: true; message: string } | { ok: false; error: string };

const updateSchema = z.object({
  title: z.string().trim().min(3, "Title is too short").max(140),
  summary: z.string().trim().min(3, "Summary is too short").max(600),
  category: z.enum(["news", "event", "festival", "travel-alert"]),
  city: z.enum(["", "kanpur", "lucknow", "agra", "prayagraj", "varanasi", "ayodhya"]),
  link: z
    .string()
    .trim()
    .max(500)
    .refine((v) => !v || v.startsWith("/") || /^https:\/\//.test(v), "Link must start with / (a page on our site) or https://"),
  publishedAt: z.string().optional(),
});

/** Add a Daily Update (RLS: admins only). It appears on /updates and in the next 8 AM digest. */
export async function addUpdate(form: FormData): Promise<NewsletterResult> {
  await requireAdmin();
  const parsed = updateSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const u = parsed.data;
  const db = await createSessionClient();
  if (!db) return { ok: false, error: "Supabase is not configured" };
  const { error } = await db.from("updates").insert({
    title: u.title,
    summary: u.summary,
    category: u.category,
    city: u.city || null,
    link: u.link || null,
    published_at: u.publishedAt ? new Date(u.publishedAt).toISOString() : new Date().toISOString(),
  });
  if (error) return { ok: false, error: error.message };
  revalidatePath("/updates");
  revalidatePath("/updates/rss.xml");
  revalidatePath("/admin/newsletter");
  return { ok: true, message: "Update added." };
}

export async function deleteUpdate(id: string): Promise<NewsletterResult> {
  await requireAdmin();
  const db = await createSessionClient();
  const { error } = await db!.from("updates").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/updates");
  revalidatePath("/admin/newsletter");
  return { ok: true, message: "Deleted." };
}

/** Test sends go only to NEWSLETTER_TEST_EMAILS (or ADMIN_EMAIL). */
export async function sendTest(kind: "blog" | "digest", postId?: string): Promise<NewsletterResult> {
  await requireAdmin();
  const svc = createServiceClient();
  if (!svc) return { ok: false, error: "Supabase service key is not set" };
  if (kind === "digest") {
    const r = await sendDailyDigest(svc, { test: true });
    return r.skipped && !r.sent ? { ok: false, error: r.skipped } : { ok: true, message: `Test digest (${r.items} updates) sent to ${r.sent} test address(es).` };
  }
  const q = svc.from("posts").select("id, slug, title, excerpt, cover_url, cover_alt").eq("status", "published").order("published_at", { ascending: false }).limit(1);
  const { data } = postId ? await svc.from("posts").select("id, slug, title, excerpt, cover_url, cover_alt").eq("id", postId).limit(1) : await q;
  const post = data?.[0] as BlogForEmail | undefined;
  if (!post) return { ok: false, error: "No published blog to test with" };
  const r = await sendBlogEmail(svc, post, { test: true });
  return r.skipped && !r.sent ? { ok: false, error: r.skipped } : { ok: true, message: `Test email for “${post.title}” sent to ${r.sent} test address(es).` };
}
