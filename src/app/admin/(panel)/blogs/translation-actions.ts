"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { textKey } from "@/i18n/hash";
import { createServiceClient } from "@/lib/supabase/admin";
import { translateConfigured, type Target } from "@/lib/translate/google";
import { translatePost } from "@/lib/translate/posts";
import { sanitizeBlogHtml } from "@/lib/content/sanitize";
import { isExternalHref } from "@/lib/content/enrich";
import { renderPostContent } from "@/lib/content/render-core";
import type { JSONContent } from "@tiptap/core";

const SR_ONLY = /<span class="sr-only">([\s\S]*?)<\/span>/g;

/**
 * The editor can't hold the page-only extras of a rendered blog, so they come off before editing
 * and go back on when saving: heading anchors (same ids as the English, so the contents box and
 * shared #links work) and the hidden "(opens in new tab)" note on outside links, in this language.
 */
const DAY_BADGE = /<span class="day-badge">([^<]*)<\/span>\s*/g;
function forEditor(html: string) {
  // the gold "Day 1" badge becomes plain "Day 1 — …" text while editing
  return (
    html
      .replace(SR_ONLY, "")
      .replace(DAY_BADGE, "$1 — ")
      // published figures lose the editor's data-* markers (sanitizer); put them back so images keep
      // their caption, width and alignment in the editor (saving drops them again)
      .replace(/<figure class="(kkk-figure[^"]*)"([^>]*)>/g, (_m, cls: string, rest: string) => {
        const align = /align-(left|right|center)/.exec(cls)?.[1] ?? "center";
        const width = /width:\s*(\d+)%/.exec(rest)?.[1] ?? "100";
        return `<figure class="${cls}"${rest} data-kkk-image="" data-width="${width}" data-align="${align}">`;
      })
  );
}
function restoreExtras(html: string, englishHtml: string, label: string) {
  const english = [...englishHtml.matchAll(/<h2 id="([^"]+)">([\s\S]*?)<\/h2>/g)].map((m) => ({ id: m[1], badge: m[2].includes("day-badge") }));
  let k = 0;
  let out = html.replace(/<h2(\s[^>]*)?>([\s\S]*?)<\/h2>/g, (m, attrs: string | undefined, inner: string) => {
    const en = english[k++];
    if (!en) return m;
    const id = /\sid="([^"]+)"/.exec(attrs ?? "")?.[1] ?? en.id;
    const day = en.badge && !inner.includes("day-badge") ? /^([^<—–]{1,40}?)\s*[—–]\s*/.exec(inner) : null;
    return `<h2 id="${id}">${day ? `<span class="day-badge">${day[1]}</span> ${inner.slice(day[0].length)}` : inner}</h2>`;
  });
  out = out.replace(/<a([^>]*?)href="([^"]+)"([^>]*)>([\s\S]*?)<\/a>/g, (m, a: string, href: string, b: string, text: string) =>
    (isExternalHref(href) || /target="_blank"/.test(a + b)) && !text.includes("sr-only") ? `<a${a}href="${href}"${b}>${text}<span class="sr-only">${label}</span></a>` : m,
  );
  return out;
}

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
  return ((data ?? []) as PostTranslationView[]).map((t) => ({ ...t, html: forEditor(t.html) }));
}

/** Save a hand-corrected translation: marked edited, so re-publishing never overwrites it. */
export async function savePostTranslation(postId: string, lang: Target, v: { title: string; standfirst: string; excerpt: string; html: string }) {
  await requireAdmin();
  const db = createServiceClient()!;
  const { data: post } = await db.from("posts").select("slug, title, standfirst, excerpt, content_json").eq("id", postId).maybeSingle();
  if (!post) return { ok: false as const, error: "Post not found" };
  const { data: cur } = await db.from("post_translations").select("dict, source_hash, html").eq("post_id", postId).eq("lang", lang).maybeSingle();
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
    html: sanitizeBlogHtml(
      restoreExtras(v.html, post.content_json ? renderPostContent(post.content_json as JSONContent).html : "", [...((cur?.html as string) ?? "").matchAll(SR_ONLY)][0]?.[1] ?? " (opens in new tab)"),
    ),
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
