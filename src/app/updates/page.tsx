import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Rss } from "lucide-react";
import { PageHero } from "@/components/sections/PageHero";
import { Section } from "@/components/ui/Section";
import { NewsletterMini } from "@/components/contact/NewsletterMini";
import { T } from "@/i18n/T";
import { buildMetadata } from "@/lib/seo";
import { getUpdates } from "@/lib/updates";
import { updateHref } from "@/lib/newsletter/campaigns";

export const revalidate = 300;
export const metadata: Metadata = buildMetadata({
  title: "Daily Updates – News, Events & Travel Alerts | Kanpur Ki Kahaani",
  description: "Daily news, events, festivals and travel alerts for Kanpur, Lucknow, Agra, Prayagraj, Varanasi and Ayodhya, also sent by email at 8 AM.",
  path: "/updates",
});

const CATS: Record<string, string> = { news: "News", event: "Event", festival: "Festival", "travel-alert": "Travel alert" };

export default async function UpdatesPage() {
  const items = await getUpdates();
  const byDay = new Map<string, typeof items>();
  for (const u of items) {
    const d = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(u.published_at));
    byDay.set(d, [...(byDay.get(d) ?? []), u]);
  }
  return (
    <>
      <PageHero tKey="pages.updates" eyebrow="Live" title="Daily Updates" subtitle="News, events, festivals and travel alerts for Kanpur, Lucknow, Agra, Prayagraj, Varanasi and Ayodhya." crumbs={[{ name: "Daily Updates", tKey: "nav.updates" }]} />
      <Section labelledBy="updates-title">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div>
            <h2 id="updates-title" className="sr-only">
              <T k="nav.updates" fallback="Daily Updates" />
            </h2>
            {items.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-border p-8 text-center" data-updates-empty>
                No updates yet. Check back tomorrow morning.
              </p>
            ) : (
              [...byDay.entries()].map(([day, list]) => (
                <section key={day} className="mb-8" aria-label={day}>
                  <h3 className="mb-3 text-sm font-bold uppercase tracking-[0.14em] text-accent-ink">{new Date(`${day}T12:00:00+05:30`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</h3>
                  <ul className="space-y-3">
                    {list.map((u) => {
                      const href = updateHref(u);
                      const external = href.startsWith("http");
                      return (
                        <li key={u.id} id={`update-${u.id}`} className="scroll-mt-32 rounded-2xl border border-border bg-surface p-5" data-update={u.id}>
                          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
                            {CATS[u.category] ?? u.category}
                            {u.city ? ` · ${u.city[0].toUpperCase()}${u.city.slice(1)}` : ""}
                          </p>
                          <h4 className="mt-1 text-lg font-semibold text-ink">{u.title}</h4>
                          <p className="mt-1 text-sm">{u.summary}</p>
                          {u.link &&
                            (external ? (
                              <a href={href} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
                                Read more <ArrowUpRight size={14} aria-hidden />
                              </a>
                            ) : (
                              <Link href={href} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
                                Read more →
                              </Link>
                            ))}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))
            )}
          </div>
          <aside className="space-y-5">
            <div className="rounded-3xl border border-border bg-surface p-6">
              <NewsletterMini tone="light" source="footer" />
            </div>
            <a href="/updates/rss.xml" className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline">
              <Rss size={16} aria-hidden /> RSS feed
            </a>
          </aside>
        </div>
      </Section>
    </>
  );
}
