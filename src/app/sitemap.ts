import type { MetadataRoute } from "next";
import { allNavHrefs } from "@/data/nav";
import { getAllAuthors, getAllPublished, isSamplePost } from "@/lib/posts";
import { GENRE_SLUGS, NEWS_CITIES } from "@/lib/news/taxonomy";
import { absoluteUrl } from "@/data/site";

/**
 * Served at /sitemap.xml. Built from the same data as the navigation and the
 * dynamic routes (cities, blog), so every listed URL is a real, indexable page.
 */
// Re-generated hourly so newly published stories appear without a redeploy.
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const pages = [...new Set([...allNavHrefs, "/privacy", "/credits", "/faq", "/press", "/guides/distances-from-kanpur", "/blogs/travel-experiences"])].map((href) => ({
    url: absoluteUrl(href),
    lastModified: now,
    changeFrequency: (["/events", "/news", "/weather"].includes(href) ? "daily" : "weekly") as "daily" | "weekly",
    priority: href === "/" ? 1 : href.startsWith("/cities") || href === "/tourism" ? 0.9 : href === "/privacy" || href === "/credits" ? 0.2 : 0.7,
  }));
  const posts = await getAllPublished();
  // Placeholder (sample) posts are noindex, so they are left out.
  const blog = posts.filter((p) => !isSamplePost(p)).map((p) => ({
    url: absoluteUrl(`/blogs/${p.slug}`),
    lastModified: new Date(p.updatedAt || p.publishedAt),
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));
  const news = NEWS_CITIES.flatMap((c) => [`/news/${c}`, ...GENRE_SLUGS.map((g) => `/news/${c}/${g}`)]).map((href) => ({
    url: absoluteUrl(href),
    lastModified: now,
    changeFrequency: "daily" as const,
    priority: href.split("/").length === 3 ? 0.6 : 0.4,
  }));
  const authors = (await getAllAuthors()).map((a) => ({
    url: absoluteUrl(`/blogs/author/${a.slug}`),
    lastModified: now,
    changeFrequency: "monthly" as const,
    priority: 0.4,
  }));
  return [...pages, ...blog, ...authors, ...news];
}
