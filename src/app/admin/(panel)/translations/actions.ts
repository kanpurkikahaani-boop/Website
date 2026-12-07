"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import sourceList from "@/i18n/source/strings.json";
import { textKey } from "@/i18n/hash";
import { createServiceClient } from "@/lib/supabase/admin";
import { TARGETS, translate, translateConfigured, type Target } from "@/lib/translate/google";
import { translatePost } from "@/lib/translate/posts";

export type TranslateProgress = { ok: true; remaining: Record<string, number>; translated: number } | { ok: false; error: string };

const sourceStrings = () => sourceList as string[];

async function existingKeys(lang: Target) {
  const db = createServiceClient()!;
  const keys = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const { data } = await db.from("content_translations").select("key").eq("lang", lang).range(from, from + 999);
    if (!data?.length) break;
    data.forEach((r) => keys.add(r.key));
    if (data.length < 1000) break;
  }
  return keys;
}

/** Translate the next batch of untranslated site text (called repeatedly by the admin page until done). */
export async function translateMissing(batch = 400): Promise<TranslateProgress> {
  await requireAdmin();
  if (!translateConfigured()) return { ok: false, error: "GOOGLE_TRANSLATE_API_KEY is not set in Vercel → Settings → Environment Variables." };
  const db = createServiceClient();
  if (!db) return { ok: false, error: "SUPABASE_SERVICE_ROLE_KEY is not set" };
  const all = sourceStrings();
  const remaining: Record<string, number> = {};
  let translated = 0;
  try {
    for (const lang of TARGETS) {
      const have = await existingKeys(lang);
      const missing = all.filter((s) => !have.has(textKey(s)));
      const todo = translated < batch ? missing.slice(0, batch - translated) : [];
      if (todo.length) {
        const out = await translate(todo, lang, "text");
        const rows = todo.map((s, i) => ({ lang, key: textKey(s), source: s, text: out[i], edited: false, updated_at: new Date().toISOString() }));
        const { error } = await db.from("content_translations").upsert(rows, { onConflict: "lang,key", ignoreDuplicates: true });
        if (error) return { ok: false, error: error.message };
        translated += todo.length;
        revalidatePath(`/i18n/content-${lang}.json`);
      }
      remaining[lang] = missing.length - todo.length;
    }
  } catch (e) {
    return { ok: false, error: String(e instanceof Error ? e.message : e) };
  }
  return { ok: true, remaining, translated };
}

/** Translate published blogs that are new or changed (a few per call; the page repeats until done). */
export async function translateBlogs(): Promise<{ ok: true; done: string[]; remaining: number } | { ok: false; error: string }> {
  await requireAdmin();
  if (!translateConfigured()) return { ok: false, error: "GOOGLE_TRANSLATE_API_KEY is not set." };
  const db = createServiceClient()!;
  const { data: posts } = await db.from("posts").select("id, slug").eq("status", "published");
  const done: string[] = [];
  let remaining = 0;
  for (const p of posts ?? []) {
    if (done.length >= 3) {
      remaining++;
      continue;
    }
    try {
      const r = await translatePost(db, p.id);
      if ("translated" in r && r.translated?.length) {
        done.push(p.slug);
        revalidatePath(`/blogs/${p.slug}`);
      }
    } catch (e) {
      return { ok: false, error: `${p.slug}: ${String(e instanceof Error ? e.message : e)}` };
    }
  }
  return { ok: true, done, remaining };
}

export async function searchTranslations(q: string, lang: Target) {
  await requireAdmin();
  const db = createServiceClient()!;
  const { data } = await db.from("content_translations").select("key, source, text, edited").eq("lang", lang).ilike("source", `%${q.replace(/[%_]/g, "")}%`).order("source").limit(40);
  return data ?? [];
}

/** Correct a translation by hand: kept forever (never overwritten by machine translation). */
export async function saveTranslation(lang: Target, source: string, text: string) {
  await requireAdmin();
  const db = createServiceClient()!;
  const { error } = await db.from("content_translations").upsert({ lang, key: textKey(source), source, text: text.trim(), edited: true, updated_at: new Date().toISOString() }, { onConflict: "lang,key" });
  revalidatePath(`/i18n/content-${lang}.json`);
  return error ? { ok: false as const, error: error.message } : { ok: true as const };
}
