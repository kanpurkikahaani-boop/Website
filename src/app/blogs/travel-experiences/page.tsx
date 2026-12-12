import type { Metadata } from "next";
import { PageHero } from "@/components/sections/PageHero";
import { Section } from "@/components/ui/Section";
import { ImageCard } from "@/components/ui/ImageCard";
import { BlogSubtabs } from "@/components/blog/BlogSubtabs";
import { T } from "@/i18n/T";
import { cityName } from "@/lib/city-names";
import { getPublishedPosts, isSamplePost, POSTS_PER_PAGE, TRAVEL_CATEGORY } from "@/lib/posts";
import { buildMetadata } from "@/lib/seo";
import { formatDate } from "@/lib/utils";

export const revalidate = 300;

export const metadata: Metadata = buildMetadata({
  title: "Travel Experiences – Trips Around Kanpur | Kanpur Ki Kahaani",
  description:
    "First-hand travel experiences from Kanpur and its neighbouring cities: day trips, rail journeys, riverside mornings and weekend getaways.",
  path: "/blogs/travel-experiences",
  ogImage: "/og/blogs",
});

/** Blogs → Travel Experiences: posts with category "travel-experiences" (added and edited by the team in /admin). */
export default async function TravelExperiencesPage() {
  // The section is small: show every post on one page (up to 6 pages' worth) instead of paginating.
  const first = await getPublishedPosts({ category: TRAVEL_CATEGORY });
  const more = Math.min(5, Math.ceil(first.total / POSTS_PER_PAGE) - 1);
  const rest = await Promise.all(Array.from({ length: Math.max(0, more) }, (_, i) => getPublishedPosts({ category: TRAVEL_CATEGORY, page: i + 2 })));
  const posts = [first, ...rest].flatMap((r) => r.posts);
  const hasSamples = posts.some(isSamplePost);

  return (
    <>
      <PageHero
        tKey="pages.travel"
        eyebrow="Stories"
        title="Travel Experiences"
        subtitle="First-hand trips, journeys and day-outs around Kanpur and its neighbouring cities."
        crumbs={[{ name: "Blogs", href: "/blogs", tKey: "nav.blogs" }, { name: "Travel Experiences", tKey: "nav.travelExperiences" }]}
      />
      <BlogSubtabs />
      <Section labelledBy="travel-list-title">
        <h2 id="travel-list-title" className="sr-only">
          <T k="pages.travel.title" fallback="Travel Experiences" />
        </h2>
        <div className="mb-6 flex">
          {/* Visible to everyone; /admin asks for the team sign-in, then opens the editor with the category set. */}
          <a href="/admin/blogs/new?category=travel-experiences" rel="nofollow" data-travel-team-add className="ms-auto inline-flex min-h-11 items-center gap-2 rounded-full border border-primary px-5 text-sm font-semibold text-primary hover:bg-primary-soft">
            <T k="blog.teamAdd" fallback="Team member? Sign in to add your travel experience" /> →
          </a>
        </div>
        {posts.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border p-10 text-center" data-travel-empty>
            <T k="blog.travelEmpty" fallback="No travel experiences yet. The first ones are on their way." />
          </p>
        ) : (
          <>
            {hasSamples && (
              <p className="mb-6 rounded-2xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-ink" data-sample-note>
                <T k="blog.sampleNote" fallback="Posts marked “Sample post” are placeholders that show the layout." />
              </p>
            )}
            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" data-travel-grid>
              {posts.map((p) => (
                <li key={p.slug}>
                  <ImageCard
                    image={p.coverUrl ?? "/images/kanpur/blog-cover.jpg"}
                    alt={p.coverAlt ?? p.title}
                    imageLabel={p.title}
                    eyebrow={
                      isSamplePost(p) ? (
                        <span data-sample-badge>
                          <T k="blog.sample" fallback="Sample post" />
                          {p.city ? ` · ${cityName(p.city)}` : ""}
                        </span>
                      ) : (
                        cityName(p.city) || "Travel"
                      )
                    }
                    title={p.title}
                    description={p.excerpt}
                    chips={[<T key="by" k="blog.by" vars={{ name: p.authorName }} fallback={`By ${p.authorName}`} />, formatDate(p.publishedAt.slice(0, 10)), `${p.readingMinutes} min read`]}
                    views={p.views}
                  viewsSlug={p.slug}
                    href={`/blogs/${p.slug}`}
                    save={{ type: "blog", id: p.slug, title: p.title, city: p.city ?? "", href: `/blogs/${p.slug}`, image: p.coverUrl ?? undefined }}
                  />
                </li>
              ))}
            </ul>
          </>
        )}
      </Section>
    </>
  );
}
