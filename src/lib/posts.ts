import "server-only";
import type { JSONContent } from "@tiptap/core";
import { renderPostContent } from "@/lib/content/render";
import { createPublicClient } from "@/lib/supabase/public";
import { imageExists } from "@/lib/assets";
import { indexedPhoto } from "@/lib/photo-index";

export type CitySlug = "kanpur" | "lucknow" | "agra" | "prayagraj" | "varanasi" | "ayodhya";

export interface Author {
  id: string;
  slug: string;
  name: string;
  bio: string;
  avatarUrl: string | null;
  website: string | null;
  instagram: string | null;
  /** Byline title, e.g. "Reddit & Medium Lead, Kanpur Ki Kahaani" (column added in 0009). */
  title: string | null;
}

export interface KeyFact {
  label: string;
  value: string;
}
export interface ReadingItem {
  title: string;
  url: string;
  publisher: string;
}
export interface GlossaryItem {
  term: string;
  definition: string;
  url: string;
  source: string;
  /** Optional Google "Map" / "Photos" search text (v9 Google links) — for place terms. */
  mapsQuery?: string;
  imagesQuery?: string;
}
export interface PlanItem {
  group: string;
  label: string;
  url: string;
  mapsQuery?: string;
  imagesQuery?: string;
}

export interface PostSummary {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  coverUrl: string | null;
  coverAlt: string | null;
  city: CitySlug | null;
  tags: string[];
  publishedAt: string;
  readingMinutes: number;
  category: string | null;
  authorName: string;
  authorSlug: string | null;
  /** Real view count (post_view_counts), or null when counts can't be read (migration 0010 not run). */
  views: number | null;
}

/** Blogs → Travel Experiences subtab (v18): posts with this category live there, not in the main list. */
export const TRAVEL_CATEGORY = "travel-experiences";
/** Placeholder posts carry this tag: shown in the layout, but kept out of RSS, the sitemap and search engines. */
export const SAMPLE_TAG = "sample";
export const isSamplePost = (p: Pick<PostSummary, "tags">) => p.tags.includes(SAMPLE_TAG);
export const isTravelPost = (p: Pick<PostSummary, "category">) => p.category === TRAVEL_CATEGORY;

export interface Post extends PostSummary {
  html: string;
  seoTitle: string | null;
  seoDescription: string | null;
  /** Byline: the linked author when set, else the legacy text column. */
  author: string;
  authorInfo: Author | null;
  updatedAt: string;
  standfirst: string | null;
  titleEmphasis: string | null;
  pullQuote: string | null;
  coverCaption: string | null;
  coverCredit: string | null;
  /** Optional MP3 for the audiobook player (posts.audio_url). */
  audioUrl: string | null;
  coverFocal: string | null;
  keyFacts: KeyFact[];
  furtherReading: ReadingItem[];
  glossary: GlossaryItem[];
  planVisit: PlanItem[];
}

// `authors(*)`: works both before and after migration 0009 adds `title`.
const AUTHOR_COLS = "authors(*)";
const SUMMARY_COLS = `id, slug, title, excerpt, cover_url, cover_alt, city, tags, published_at, reading_minutes, category, author, ${AUTHOR_COLS}`;
/** Columns that only exist once a migration has run: reads fall back without them until then. */
const NEW_COLS = /, (audio_url|cover_focal)/g;
export const FULL_COLS = `${SUMMARY_COLS}, content_html, seo_title, seo_description, updated_at, standfirst, title_emphasis, pull_quote, cover_caption, cover_credit, audio_url, key_facts, further_reading, glossary, plan_visit`;

/**
 * Site photos saved in the DB by their old path (e.g. /images/team/x.jpg) keep working after v19
 * re-encoded the files to AVIF: use the manifest entry, else the .avif sibling that exists.
 */
function localPhoto(url: string | null): string | null {
  if (!url || !url.startsWith("/images/") || imageExists(url)) return url;
  const indexed = indexedPhoto(url)?.src;
  if (indexed) return indexed;
  const avif = url.replace(/\.(jpe?g|png|webp)$/i, ".avif");
  return imageExists(avif) ? avif : url;
}

function toAuthor(a: unknown): Author | null {
  const r = (Array.isArray(a) ? a[0] : a) as Row | null | undefined;
  if (!r) return null;
  return {
    id: String(r.id),
    slug: String(r.slug),
    name: String(r.name),
    bio: String(r.bio ?? ""),
    avatarUrl: localPhoto((r.avatar_url as string) ?? null),
    website: (r.website as string) ?? null,
    instagram: (r.instagram as string) ?? null,
    title: (r.title as string) ?? null,
  };
}

const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

export type Row = Record<string, unknown>;

function toSummary(r: Row): PostSummary {
  return {
    id: String(r.id),
    slug: String(r.slug),
    title: String(r.title),
    excerpt: String(r.excerpt ?? ""),
    coverUrl: (r.cover_url as string) ?? null,
    coverAlt: (r.cover_alt as string) ?? null,
    city: (r.city as CitySlug) ?? null,
    tags: (r.tags as string[]) ?? [],
    publishedAt: String(r.published_at),
    readingMinutes: Number(r.reading_minutes ?? 1),
    category: (r.category as string) ?? null,
    authorName: toAuthor(r.authors)?.name ?? String(r.author ?? "Kanpur Ki Kahaani"),
    authorSlug: toAuthor(r.authors)?.slug ?? null,
    views: null,
  };
}

/** Adds the real view counts to a list of posts (one query). Leaves null if the table isn't there. */
export async function withViews<T extends PostSummary>(posts: T[]): Promise<T[]> {
  const db = createPublicClient();
  if (!db || posts.length === 0) return posts;
  const { data, error } = await db.from("post_view_counts").select("post_id, views").in("post_id", posts.map((p) => p.id));
  if (error) return posts;
  const byId = new Map((data ?? []).map((r) => [String(r.post_id), Number(r.views)]));
  return posts.map((p) => ({ ...p, views: byId.get(p.id) ?? 0 }));
}

/**
 * The body HTML to show. When the row includes `content_json`, it is rendered fresh with the
 * current renderer (so rendering fixes reach older posts without re-saving); otherwise the
 * stored, already-sanitized `content_html` is used.
 */
function bodyHtml(r: Row): string {
  const doc = r.content_json as JSONContent | null | undefined;
  if (doc && typeof doc === "object" && Array.isArray(doc.content)) {
    try {
      return renderPostContent(doc).html;
    } catch (e) {
      console.error("[posts] re-render failed, using stored HTML:", e instanceof Error ? e.message : e);
    }
  }
  return String(r.content_html ?? "");
}

export function toPost(r: Row): Post {
  return {
    ...toSummary(r),
    html: bodyHtml(r),
    seoTitle: (r.seo_title as string) ?? null,
    seoDescription: (r.seo_description as string) ?? null,
    author: toAuthor(r.authors)?.name ?? String(r.author ?? "Kanpur Ki Kahaani"),
    authorInfo: toAuthor(r.authors),
    updatedAt: String(r.updated_at ?? r.published_at),
    standfirst: (r.standfirst as string) ?? null,
    titleEmphasis: (r.title_emphasis as string) ?? null,
    pullQuote: (r.pull_quote as string) ?? null,
    coverCaption: (r.cover_caption as string) ?? null,
    coverCredit: (r.cover_credit as string) ?? null,
    audioUrl: (r.audio_url as string) ?? null,
    coverFocal: (r.cover_focal as string) ?? null,
    keyFacts: arr<KeyFact>(r.key_facts),
    furtherReading: arr<ReadingItem>(r.further_reading),
    glossary: arr<GlossaryItem>(r.glossary),
    planVisit: arr<PlanItem>(r.plan_visit),
  };
}

export const POSTS_PER_PAGE = 9;

export interface PostQuery {
  city?: string;
  tag?: string;
  category?: string;
  author?: string;
  q?: string;
  page?: number;
  /** Leave out one category (the main Blogs list leaves out Travel Experiences). */
  excludeCategory?: string;
}

/** Published posts, newest first, with optional filters. RLS hides drafts and future posts. */
export async function getPublishedPosts({ city, tag, category, author, q, page = 1, excludeCategory }: PostQuery = {}) {
  const db = createPublicClient();
  const from = (page - 1) * POSTS_PER_PAGE;
  // Posts only ever come from the admin-written `posts` table.
  if (!db) return { posts: [] as PostSummary[], total: 0 };
  let query = db
    .from("posts")
    .select(SUMMARY_COLS, { count: "exact" })
    .order("published_at", { ascending: false })
    .range(from, from + POSTS_PER_PAGE - 1);
  if (city) query = query.eq("city", city);
  if (tag) query = query.contains("tags", [tag]);
  if (category) query = query.eq("category", category);
  if (author) {
    const a = await getAuthor(author);
    if (!a) return { posts: [], total: 0 };
    query = query.eq("author_id", a.id);
  }
  const safe = q ? q.replace(/[%_,()]/g, " ").trim() : "";
  const search = safe ? `or(title.ilike.%${safe}%,excerpt.ilike.%${safe}%)` : "";
  // `category <> x` alone would also drop posts with no category (SQL NULL), hence the explicit null check.
  const exclude = excludeCategory ? `or(category.is.null,category.neq.${excludeCategory})` : "";
  if (search && exclude) query = query.or(`and(${exclude},${search})`);
  else if (search || exclude) query = query.or((search || exclude).replace(/^or\((.*)\)$/, "$1"));
  const { data, count, error } = await query;
  if (error) {
    console.error("[posts] list failed:", error.message);
    return { posts: [], total: 0 };
  }
  return { posts: await withViews((data ?? []).map(toSummary)), total: count ?? 0 };
}

/** Newest stories for the home page (Travel Experiences have their own subtab). */
export async function getLatestPosts(n = 3) {
  const { posts } = await getPublishedPosts({ excludeCategory: TRAVEL_CATEGORY });
  return posts.slice(0, n);
}

export async function getPostBySlug(slug: string): Promise<Post | null> {
  const db = createPublicClient();
  if (!db) return null;
  let { data, error } = await db.from("posts").select(`${FULL_COLS}, cover_focal, content_json`).eq("slug", slug).maybeSingle();
  // Before migrations 0008 / 0014 run, cover_focal / audio_url don't exist yet: read the post without them.
  if (error?.code === "42703") ({ data, error } = await db.from("posts").select(`${FULL_COLS.replace(NEW_COLS, "")}, content_json`).eq("slug", slug).maybeSingle());
  if (error) console.error("[posts] get failed:", error.message);
  return data ? toPost(data as unknown as Row) : null;
}

/** An old slug that now redirects (301) to a post's current slug, if any. */
export async function getRedirectSlug(oldSlug: string): Promise<string | null> {
  const db = createPublicClient();
  if (!db) return null;
  const { data } = await db.from("post_redirects").select("posts(slug)").eq("old_slug", oldSlug).maybeSingle();
  const target = (Array.isArray(data?.posts) ? data.posts[0] : data?.posts) as { slug?: string } | null | undefined;
  return target?.slug && target.slug !== oldSlug ? target.slug : null;
}

/** All published slugs + dates, for the sitemap, RSS and static generation. */
export async function getAllPublished(): Promise<Post[]> {
  const db = createPublicClient();
  if (!db) return [];
  const all = (cols: string) => db.from("posts").select(cols).order("published_at", { ascending: false }).limit(500);
  let { data, error } = await all(FULL_COLS);
  if (error?.code === "42703") ({ data, error } = await all(FULL_COLS.replace(NEW_COLS, "")));
  if (error) {
    console.error("[posts] all failed:", error.message);
    return [];
  }
  return ((data ?? []) as unknown as Row[]).map(toPost);
}

/** Same city or shared tag first, then newest. */
export async function getRelatedPosts(post: PostSummary, n = 3) {
  // Stay within the same subtab: stories suggest stories, Travel Experiences suggest Travel Experiences.
  const all = (await getAllPublished()).filter((p) => p.slug !== post.slug && isTravelPost(p) === isTravelPost(post));
  const score = (p: PostSummary) => (p.city && p.city === post.city ? 2 : 0) + p.tags.filter((t) => post.tags.includes(t)).length;
  return all.sort((a, b) => score(b) - score(a) || b.publishedAt.localeCompare(a.publishedAt)).slice(0, n);
}

/** Distinct tags across published posts (for filter pills). */
export async function getAllTags() {
  const all = await getAllPublished();
  return [...new Set(all.flatMap((p) => p.tags))].filter((t) => t !== SAMPLE_TAG).sort();
}

export async function getAuthor(slug: string): Promise<Author | null> {
  const db = createPublicClient();
  if (!db) return null;
  const { data } = await db.from("authors").select("*").eq("slug", slug).maybeSingle();
  return toAuthor(data);
}

export async function getAllAuthors(): Promise<Author[]> {
  const db = createPublicClient();
  if (!db) return [];
  const { data } = await db.from("authors").select("*").order("name");
  return (data ?? []).map((a) => toAuthor(a)!).filter(Boolean);
}

/** Previous (older) and next (newer) published posts around this one. */
export async function getAdjacentPosts(post: PostSummary) {
  const all = (await getAllPublished()).filter((p) => isTravelPost(p) === isTravelPost(post));
  const i = all.findIndex((p) => p.slug === post.slug);
  return { newer: i > 0 ? all[i - 1] : null, older: i >= 0 && i < all.length - 1 ? all[i + 1] : null };
}
