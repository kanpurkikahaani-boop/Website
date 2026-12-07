"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { textKey } from "@/i18n/hash";
import { createServiceClient } from "@/lib/supabase/admin";
import { translateConfigured, type Target } from "@/lib/translate/google";
import { translatePost } from "@/lib/translate/posts";
import { sanitizeBlogHtml } from "@/lib/content/sanitize";

export interface PostTranslationView {
  lang: Target;
  title: string;
  standfirst: string | null;
  excerpt: string | null;
  html: string;
  edited: boolean;
  updated_at: string;
}

export async function getPostTranslations(postId: string): Promise<PostTranslationView[]> {
  await requireAdmin();
  const db = createServiceClient()!;
  const { data } = await db.from("post_translations").select("lang, title, standfirst, excerpt, html, edited, updated_at").eq("post_id", postId);
  return (data ?? []) as PostTranslationView[];
}

/** Save a hand-corrected translation: marked edited, so re-publishing never overwrites it. */
export async function savePostTranslation(postId: string, lang: Target, v: { title: string; standfirst: string; excerpt: string; html: string }) {
  await requireAdmin();
  const db = createServiceClient()!;
  const { data: post } = await db.from("posts").select("slug, title, standfirst, excerpt").eq("id", postId).maybeSingle();
  if (!post) return { ok: false as const, error: "Post not found" };
  const { data: cur } = await db.from("post_translations").select("dict, source_hash").eq("post_id", postId).eq("lang", lang).maybeSingle();
  const dict = { ...((cur?.dict as Record<string, string>) ?? {}) };
  if (post.title && v.title) dict[textKey(post.title)] = v.title;
  if (post.standfirst && v.standfirst) dict[textKey(post.standfirst)] = v.standfirst;
  if (post.excerpt && v.excerpt) dict[textKey(post.excerpt)] = v.excerpt;
  const { error } = await db.from("post_translations").upsert({
    post_id: postId,
    lang,
    title: v.title.trim(),
    standfirst: v.standfirst.trim() || null,
    excerpt: v.excerpt.trim() || null,
    html: sanitizeBlogHtml(v.html),
    dict,
    source_hash: cur?.source_hash ?? "manual",
    edited: true,
    updated_at: new Date().toISOString(),
  });
  if (error) return { ok: false as const, error: error.message };
  // blog lists and the home page show the title and excerpt too
  const shared = [
    [post.title, v.title],
    [post.excerpt, v.excerpt],
    [post.standfirst, v.standfirst],
  ].filter(([en, tr]) => en && tr?.trim()) as [string, string][];
  if (shared.length) await db.from("content_translations").upsert(shared.map(([en, tr]) => ({ lang, key: textKey(en), source: en, text: tr.trim(), edited: true, updated_at: new Date().toISOString() })), { onConflict: "lang,key" });
  revalidatePath(`/blogs/${post.slug}`);
  revalidatePath(`/i18n/content-${lang}.json`);
  return { ok: true as const };
}

/** Throw away the corrected version and machine-translate again from the current English. */
export async function retranslatePost(postId: string, lang: Target) {
  await requireAdmin();
  if (!translateConfigured()) return { ok: false as const, error: "GOOGLE_TRANSLATE_API_KEY is not set" };
  const db = createServiceClient()!;
  try {
    await translatePost(db, postId, { force: true, langs: [lang] });
  } catch (e) {
    return { ok: false as const, error: String(e instanceof Error ? e.message : e) };
  }
  const { data } = await db.from("posts").select("slug").eq("id", postId).maybeSingle();
  if (data) revalidatePath(`/blogs/${data.slug}`);
  return { ok: true as const };
}
