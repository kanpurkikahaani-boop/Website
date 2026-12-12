import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { tagLabel } from "@/components/blog/ArticleSections";
import { ArticleView } from "@/components/blog/ArticleView";
import { createPublicClient } from "@/lib/supabase/public";
import { getPostTranslationLangs } from "@/lib/translate/posts";
import { absoluteUrl } from "@/data/site";
import { categoryName } from "@/lib/blog-categories";
import { getAdjacentPosts, getAllPublished, getPostBySlug, getRedirectSlug, getRelatedPosts, isSamplePost } from "@/lib/posts";
import { buildMetadata } from "@/lib/seo";

// ISR: prebuilt at deploy, refreshed on publish via revalidatePath, and every 5 minutes at most.
export const revalidate = 300;

export async function generateStaticParams() {
  return (await getAllPublished()).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/blogs/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) return { title: "Story not found", robots: { index: false } };
  const meta = buildMetadata({
    title: post.seoTitle || `${post.title} | Kanpur Ki Kahaani`,
    description: post.seoDescription || post.excerpt,
    path: `/blogs/${post.slug}`,
    // The post's own cover photo when it has one (shared links show the real picture), else the
    // generated title card.
    ogImage: post.coverUrl?.startsWith("https://") ? post.coverUrl : `/blogs/${post.slug}/opengraph-image`,
    ogImageSize: post.coverUrl?.startsWith("https://") ? null : undefined,
    ogImageAlt: post.coverUrl ? (post.coverAlt ?? post.title) : undefined,
    type: "article",
    publishedTime: post.publishedAt,
  });
  return {
    ...meta,
    authors: [{ name: post.author, url: post.authorInfo ? absoluteUrl(`/blogs/author/${post.authorInfo.slug}`) : undefined }],
    keywords: post.tags.map(tagLabel),
    openGraph: {
      ...meta.openGraph,
      type: "article",
      publishedTime: post.publishedAt,
      modifiedTime: post.updatedAt,
      authors: [post.authorInfo ? absoluteUrl(`/blogs/author/${post.authorInfo.slug}`) : post.author],
      section: categoryName(post.category) || undefined,
      tags: post.tags.map(tagLabel),
    },
    // Placeholder posts show the layout only: keep them out of search results.
    ...(isSamplePost(post) ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function BlogPostPage({ params }: PageProps<"/blogs/[slug]">) {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) {
    // Renamed posts: the old URL answers with a permanent redirect to the current one.
    const moved = await getRedirectSlug(slug);
    if (moved) permanentRedirect(`/blogs/${moved}`);
    notFound();
  }
  const db = createPublicClient();
  const [related, adjacent, translatedLangs] = await Promise.all([getRelatedPosts(post, 3), getAdjacentPosts(post), db ? getPostTranslationLangs(db, post.id) : []]);
  return <ArticleView post={post} related={related} adjacent={adjacent} translatedLangs={translatedLangs} />;
}
