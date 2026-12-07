"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { reviewTarget } from "@/lib/reviews/items";
import type { ReviewType } from "@/lib/reviews/shared";
import { createSessionClient } from "@/lib/supabase/server";

export type ReviewActionResult = { ok: true } | { ok: false; error: string };
const UUID = /^[0-9a-f-]{36}$/;

/** Approve / reject a review. requireAdmin() here + RLS (admins only) in the database. */
export async function moderateReview(id: string, status: "approved" | "rejected" | "pending"): Promise<ReviewActionResult> {
  await requireAdmin();
  if (!UUID.test(id)) return { ok: false, error: "Invalid review" };
  const db = await createSessionClient();
  if (!db) return { ok: false, error: "Supabase is not configured" };
  const { data, error } = await db.from("reviews").update({ status, moderated_at: new Date().toISOString() }).eq("id", id).select("item_type, item_id").single();
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin/reviews");
  // the item's page carries the star rating in its markup: refresh it now rather than within the hour
  const target = reviewTarget(data.item_type as ReviewType, data.item_id);
  if (target) revalidatePath(target.href.split(/[?#]/)[0]);
  return { ok: true };
}

export async function deleteReview(id: string): Promise<ReviewActionResult> {
  await requireAdmin();
  if (!UUID.test(id)) return { ok: false, error: "Invalid review" };
  const db = await createSessionClient();
  if (!db) return { ok: false, error: "Supabase is not configured" };
  const { data, error } = await db.from("reviews").delete().eq("id", id).select("item_type, item_id").single();
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin/reviews");
  const target = reviewTarget(data.item_type as ReviewType, data.item_id);
  if (target) revalidatePath(target.href.split(/[?#]/)[0]);
  return { ok: true };
}
