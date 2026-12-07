/**
 * Reviews & ratings — types, the form schema and the spam/bad-word checks. Safe on both server and
 * client (the form checks the same rules before sending; the server checks again).
 */
import { z } from "zod";

export const REVIEW_TYPES = ["place", "food", "stay"] as const;
export type ReviewType = (typeof REVIEW_TYPES)[number];
export const REVIEW_SORTS = ["newest", "highest", "lowest"] as const;
export type ReviewSort = (typeof REVIEW_SORTS)[number];
/** Reviews shown per "page" (then "Load more"). */
export const REVIEWS_PER_PAGE = 5;
export const BODY_MIN = 20;
export const BODY_MAX = 1000;

export interface PublicReview {
  id: string;
  name: string;
  rating: number;
  title: string | null;
  body: string;
  visited_month: string | null;
  lang: "en" | "hi" | "bho" | "ur";
  helpful: number;
  created_at: string;
}

export interface ReviewStats {
  count: number;
  average: number;
  /** How many 5★, 4★ … 1★ reviews (index 0 = 5 stars). */
  breakdown: [number, number, number, number, number];
}
export const EMPTY_STATS: ReviewStats = { count: 0, average: 0, breakdown: [0, 0, 0, 0, 0] };
/** "place:taj-mahal" — key of the stats map. */
export const statsKey = (type: ReviewType, id: string) => `${type}:${id}`;

/* ── Moderation helpers ──────────────────────────────────────────────────────────────────── */

/**
 * Words that get a review sent back for rewording (English, Hindi/Urdu in Latin, Devanagari and
 * Urdu script). Kept short on purpose: anything subtler is caught by the team, because every
 * review waits for approval anyway. Matching is on whole words, case-insensitive.
 */
const BAD_WORDS = [
  "fuck", "fucking", "fucker", "motherfucker", "shit", "bullshit", "bitch", "bastard", "asshole", "cunt", "slut", "whore", "retard",
  "chutiya", "chutiye", "chutia", "madarchod", "behenchod", "bhenchod", "bhosdike", "bhosdi", "gandu", "randi", "harami", "haramzada", "kamina", "lund", "lauda", "jhaat", "bsdk",
  "चूतिया", "मादरचोद", "बहनचोद", "भोसड़ी", "भोसडीके", "गांडू", "रंडी", "हरामी", "हरामज़ादा", "कमीना", "लौड़ा",
  "حرامی", "کمینہ", "رنڈی", "چوتیا", "مادرچود", "بہنچود",
];
const BAD_RE = new RegExp(`(^|[^\\p{L}\\p{M}\\p{N}])(${BAD_WORDS.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})(?=$|[^\\p{L}\\p{M}\\p{N}])`, "iu");
export const hasBadWords = (s: string) => BAD_RE.test(s.normalize("NFC"));
/** Links and contact details are the usual signs of spam in reviews. */
const LINK_RE = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|in|net|org|xyz|io|co|biz|info|ru|top)\b)/i;
export const hasLink = (s: string) => LINK_RE.test(s);

/* ── Form schema (field errors are translation keys under reviews.errors.*) ────────────────── */

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
export const reviewInputSchema = z
  .object({
    type: z.enum(REVIEW_TYPES),
    id: z.string().regex(/^[a-z0-9-]{1,80}$/),
    name: z.string().trim().min(2, "name").max(60, "name"),
    email: z.string().trim().toLowerCase().max(254, "email").pipe(z.email("email")),
    rating: z.number().int().min(1, "rating").max(5, "rating"),
    title: z.string().trim().max(100, "title").optional().default(""),
    body: z.string().trim().min(BODY_MIN, "bodyShort").max(BODY_MAX, "bodyLong"),
    visited: z
      .string()
      .trim()
      .optional()
      .default("")
      .refine((v) => !v || MONTH.test(v), "visited"),
    lang: z.enum(["en", "hi", "bho", "ur"]).default("en"),
    newsletter: z.boolean().optional().default(false),
    /** Honeypot: a field people never see. */
    website: z.string().max(0).optional().default(""),
  })
  .superRefine((v, ctx) => {
    for (const f of ["name", "title", "body"] as const) {
      if (hasBadWords(v[f])) ctx.addIssue({ code: "custom", path: [f], message: "badWords" });
      else if (f !== "name" && hasLink(v[f])) ctx.addIssue({ code: "custom", path: [f], message: "links" });
    }
    if (v.visited) {
      const now = new Date();
      const current = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
      if (v.visited > current) ctx.addIssue({ code: "custom", path: ["visited"], message: "visited" });
    }
  });
export type ReviewInput = z.input<typeof reviewInputSchema>;

export type ReviewSubmitResult =
  | { status: "pending" }
  | { status: "duplicate" }
  | { status: "error"; message: string; fields?: Record<string, string> };

/** Field errors → { field: translation key }. */
export function fieldErrors(issues: { path: PropertyKey[]; message: string }[]) {
  const out: Record<string, string> = {};
  for (const i of issues) out[String(i.path[0])] ??= /^[a-zA-Z]+$/.test(i.message) ? i.message : "invalid";
  return out;
}
