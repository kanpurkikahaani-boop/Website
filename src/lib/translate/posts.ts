import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { textKey } from "@/i18n/hash";
import { renderPostContent } from "@/lib/content/render";
import { TARGETS, translate, translateConfigured, type Target } from "./google";

/**
 * Blog translations: when a post is published (or from admin → Translations), its body HTML is
 * translated with formatting kept, and every other text on the post page goes into a dictionary.
 * Saved in post_translations; hand-edited versions (edited = true) are never overwritten.
 */
type Row = Record<string, unknown>;

/** Every short text on the post page besides the body: title, standfirst, boxes, glossary… */
export function postStrings(p: Row): string[] {
  const out = new Set<string>();
  const add = (v: unknown) => {
    if (typeof v === "string" && /\p{L}/u.test(v) && !/^https?:\/\//.test(v)) out.add(v.trim());
    else if (Array.isArray(v)) v.forEach(add);
    else if (v && typeof v === "object") Object.entries(v as Row).forEach(([k, x]) => !/url|href|slug|image|src|id$|query/i.test(k) && add(x));
  };
  for (const k of ["title", "title_emphasis", "standfirst", "excerpt", "pull_quote", "cover_alt", "cover_caption", "seo_title", "seo_description"]) add(p[k]);
  for (const k of ["key_facts", "plan_visit", "glossary", "further_reading", "tags"]) add(p[k]);
  return [...out].filter(Boolean);
}

export function postHtml(p: Row) {
  const doc = p.content_json as { content?: unknown[] } | null;
  if (doc && Array.isArray(doc.content)) {
    try {
      return renderPostContent(doc as never).html;
    } catch {
      /* fall back to stored HTML */
    }
  }
  return String(p.content_html ?? "");
}

export const sourceHash = (html: string, strings: string[]) => createHash("sha256").update(html).update(JSON.stringify(strings)).digest("hex").slice(0, 24);

/** h2/h3 text in order → pairs, so the table of contents (built from English headings) translates too. */
function headingPairs(en: string, tr: string) {
  const grab = (h: string) => [...h.matchAll(/<h([23])[^>]*>([\s\S]*?)<\/h\1>/g)].map((m) => m[2].replace(/<[^>]+>/g, "").trim());
  const a = grab(en);
  const b = grab(tr);
  return a.length === b.length ? a.map((x, i) => [x, b[i]] as const) : [];
}

const unescapeAttr = (s: string) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const escapeAttr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export async function translatePost(db: SupabaseClient, postId: string, opts: { force?: boolean; langs?: Target[] } = {}) {
  if (!translateConfigured()) return { skipped: "GOOGLE_TRANSLATE_API_KEY is not set" };
  const { data: post } = await db.from("posts").select("*").eq("id", postId).maybeSingle();
  if (!post) return { skipped: "post not found" };
  const html = postHtml(post);
  const strings = postStrings(post);
  const hash = sourceHash(html, strings);
  const { data: existing } = await db.from("post_translations").select("lang, source_hash, edited").eq("post_id", postId);
  const done: string[] = [];
  for (const lang of opts.langs ?? TARGETS) {
    const cur = existing?.find((e) => e.lang === lang);
    if (cur && !opts.force && (cur.edited || cur.source_hash === hash)) continue;
    let [trHtml] = await translate([html], lang, "html");
    // Google leaves attributes alone: image alt text is translated with the other strings
    const alts = [...new Set([...html.matchAll(/\salt="([^"]+)"/g)].map((m) => m[1]))];
    const all = [...strings, ...alts.map(unescapeAttr)];
    const trAll = all.length ? await translate(all, lang, "text") : [];
    const trStrings = trAll.slice(0, strings.length);
    const altMap = new Map(alts.map((a, i) => [a, trAll[strings.length + i]]));
    trHtml = trHtml.replace(/\salt="([^"]+)"/g, (m, a: string) => (altMap.get(a) ? ` alt="${escapeAttr(altMap.get(a)!)}"` : m));
    const dict: Record<string, string> = {};
    strings.forEach((s, i) => (dict[textKey(s)] = trStrings[i]));
    for (const [a, b] of headingPairs(html, trHtml)) dict[textKey(a)] = b;
    const byKey = (s: unknown) => (typeof s === "string" && s ? dict[textKey(s)] ?? null : null);
    const { error } = await db.from("post_translations").upsert({
      post_id: postId,
      lang,
      title: byKey(post.title) ?? String(post.title),
      standfirst: byKey(post.standfirst),
      excerpt: byKey(post.excerpt),
      html: trHtml,
      dict,
      source_hash: hash,
      edited: false,
      updated_at: new Date().toISOString(),
    });
    if (error) throw error;
    // Titles and excerpts also appear on blog lists and the home page: share them site-wide.
    const shared = [post.title, post.excerpt, post.standfirst].filter((s): s is string => typeof s === "string" && !!s);
    const { data: handEdited } = await db.from("content_translations").select("key").eq("lang", lang).eq("edited", true).in("key", shared.map((s) => textKey(s)));
    const keep = new Set((handEdited ?? []).map((r) => r.key));
    await db.from("content_translations").upsert(
      shared.filter((s) => !keep.has(textKey(s))).map((s) => ({ lang, key: textKey(s), source: s, text: dict[textKey(s)], edited: false, updated_at: new Date().toISOString() })).filter((r) => r.text),
      { onConflict: "lang,key", ignoreDuplicates: false },
    );
    done.push(lang);
  }
  return { translated: done };
}

/** Posts that went live in the last 3 days (e.g. scheduled ones): make sure they're translated. */
export async function translateNewPosts(db: SupabaseClient) {
  if (!translateConfigured()) return [];
  const { data } = await db.from("posts").select("id, slug").eq("status", "published").lte("published_at", new Date().toISOString()).gte("published_at", new Date(Date.now() - 3 * 86400000).toISOString());
  const out: string[] = [];
  for (const p of data ?? []) {
    try {
      const r = await translatePost(db, p.id);
      if ("translated" in r && r.translated?.length) out.push(p.slug);
    } catch (e) {
      console.error("[translate]", p.slug, e);
    }
  }
  return out;
}

/** Published translations of one post, for the blog page. */
/** Which languages a published post has a saved translation for (the page loads one on demand). */
export async function getPostTranslationLangs(db: SupabaseClient, postId: string) {
  const { data } = await db.from("post_translations").select("lang").eq("post_id", postId);
  return (data ?? []).map((r) => r.lang as Target);
}

/** One saved translation of a published post (RLS: published posts only). */
export async function getPostTranslationPublic(db: SupabaseClient, postId: string, lang: Target) {
  const { data } = await db.from("post_translations").select("lang, title, standfirst, excerpt, html, dict").eq("post_id", postId).eq("lang", lang).maybeSingle();
  return data as { lang: Target; title: string; standfirst: string | null; excerpt: string | null; html: string; dict: Record<string, string> } | null;
}
