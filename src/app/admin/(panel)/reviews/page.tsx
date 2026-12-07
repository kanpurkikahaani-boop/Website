import Link from "next/link";
import { ReviewRowActions } from "@/components/admin/ReviewRowActions";
import { reviewTarget } from "@/lib/reviews/items";
import type { ReviewType } from "@/lib/reviews/shared";
import { createSessionClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata = { title: "Reviews" };
const PER_PAGE = 30;
const TABS = ["pending", "approved", "rejected"] as const;
type Tab = (typeof TABS)[number];

interface Row {
  id: string;
  item_type: ReviewType;
  item_id: string;
  name: string;
  email: string;
  rating: number;
  title: string | null;
  body: string;
  visited_month: string | null;
  lang: string;
  status: Tab;
  helpful: number;
  created_at: string;
}

/** Admin → Reviews: every new review waits here until someone approves it. */
export default async function ReviewsAdminPage({ searchParams }: PageProps<"/admin/reviews">) {
  const sp = await searchParams;
  const tab: Tab = TABS.includes(sp.status as Tab) ? (sp.status as Tab) : "pending";
  const page = Math.max(1, Number(sp.page) || 1);
  const db = await createSessionClient();
  const { data, count, error } = await db!
    .from("reviews")
    .select("id, item_type, item_id, name, email, rating, title, body, visited_month, lang, status, helpful, created_at", { count: "exact" })
    .eq("status", tab)
    .order("created_at", { ascending: tab === "pending" })
    .range((page - 1) * PER_PAGE, page * PER_PAGE - 1);
  const counts = Object.fromEntries(
    await Promise.all(TABS.map(async (s) => [s, (await db!.from("reviews").select("id", { count: "exact", head: true }).eq("status", s)).count ?? 0] as const)),
  ) as Record<Tab, number>;
  const pages = Math.max(1, Math.ceil((count ?? 0) / PER_PAGE));
  const rows = (data ?? []) as Row[];

  return (
    <>
      <p className="eyebrow">Admin</p>
      <h1 className="mt-1 text-[32px] font-bold text-primary">Reviews</h1>
      <p className="max-w-2xl text-sm">
        New reviews stay hidden until you approve them. Approve honest first-hand reviews; reject spam, ads, personal attacks or reviews of the wrong place. The
        reviewer&apos;s email is only for checking — it is never shown on the site.
      </p>
      <nav aria-label="Review status" className="mt-6 flex flex-wrap gap-2">
        {TABS.map((s) => (
          <Link key={s} href={`?status=${s}`} aria-current={s === tab ? "page" : undefined} className={cn("rounded-full px-4 py-1.5 text-sm font-semibold capitalize", s === tab ? "bg-primary text-white" : "border border-border bg-white text-ink hover:border-primary")} data-tab={s}>
            {s} ({counts[s]})
          </Link>
        ))}
      </nav>
      {error && <p role="alert" className="mt-6 text-primary">Couldn&apos;t load reviews: {error.message} (has migration 0015_reviews.sql been run?)</p>}
      <ul className="mt-6 space-y-4">
        {rows.map((r) => {
          const target = reviewTarget(r.item_type, r.item_id);
          return (
            <li key={r.id} className="rounded-2xl border border-border bg-surface p-5" data-admin-review={r.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-accent-ink">
                    {r.item_type} · {target ? <a href={target.href} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">{target.name} ↗</a> : r.item_id}
                  </p>
                  <p className="mt-1 font-semibold text-ink">
                    <span className="text-accent" aria-label={`${r.rating} out of 5`}>{"★".repeat(r.rating)}<span className="text-border">{"★".repeat(5 - r.rating)}</span></span> {r.title}
                  </p>
                  <p className="text-xs text-muted">
                    {r.name} · {r.email} · {new Date(r.created_at).toLocaleString("en-IN")} · language: {r.lang}
                    {r.visited_month ? ` · visited ${r.visited_month}` : ""}
                    {r.status === "approved" ? ` · 👍 ${r.helpful}` : ""}
                  </p>
                </div>
                <ReviewRowActions id={r.id} name={r.name} status={r.status} />
              </div>
              <p dir="auto" className="mt-3 whitespace-pre-line text-sm">{r.body}</p>
            </li>
          );
        })}
        {!rows.length && !error && <li className="rounded-2xl border border-dashed border-border p-8 text-center text-sm">No {tab} reviews.</li>}
      </ul>
      {pages > 1 && (
        <nav aria-label="Pagination" className="mt-6 flex gap-2 text-sm">
          {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
            <Link key={n} href={`?status=${tab}&page=${n}`} aria-current={n === page ? "page" : undefined} className={n === page ? "rounded-full bg-primary px-3 py-1 text-white" : "rounded-full border border-border px-3 py-1"}>
              {n}
            </Link>
          ))}
        </nav>
      )}
    </>
  );
}
