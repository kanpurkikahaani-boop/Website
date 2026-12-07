import { absoluteUrl, site } from "@/data/site";
import { getUpdates } from "@/lib/updates";
import { updateHref } from "@/lib/newsletter/campaigns";

export const revalidate = 300;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** RSS of Daily Updates (also usable by an email tool's RSS-to-email automation). */
export async function GET() {
  const items = await getUpdates(50);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>${esc(site.name)} — Daily Updates</title><link>${absoluteUrl("/updates")}</link>
<atom:link href="${absoluteUrl("/updates/rss.xml")}" rel="self" type="application/rss+xml"/>
<description>News, events, festivals and travel alerts for Kanpur, Lucknow, Agra, Prayagraj, Varanasi and Ayodhya.</description><language>en-IN</language>
${items
  .map((u) => {
    const link = updateHref(u).startsWith("http") ? updateHref(u) : absoluteUrl(updateHref(u));
    return `<item><title>${esc(u.title)}</title><link>${esc(link)}</link><guid isPermaLink="false">update-${u.id}</guid><pubDate>${new Date(u.published_at).toUTCString()}</pubDate><category>${esc(u.category)}</category><description>${esc(u.summary)}</description></item>`;
  })
  .join("\n")}
</channel></rss>`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
