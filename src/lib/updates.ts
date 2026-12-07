import "server-only";
import { createPublicClient } from "@/lib/supabase/public";
import type { UpdateItem } from "@/lib/newsletter/campaigns";

/** Published Daily Updates, newest first (public read via RLS). */
export async function getUpdates(limit = 60): Promise<UpdateItem[]> {
  const db = createPublicClient();
  if (!db) return [];
  const { data } = await db.from("updates").select("id, title, summary, category, city, link, published_at").lte("published_at", new Date().toISOString()).order("published_at", { ascending: false }).limit(limit);
  return (data ?? []) as UpdateItem[];
}
