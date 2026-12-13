/**
 * Google Analytics 4 settings: the one place the Measurement ID lives.
 *
 * - The ID comes from NEXT_PUBLIC_GA_ID when set (e.g. in Vercel), else the site's own GA4 stream.
 *   A Measurement ID is public (it is in every page's HTML), so it is fine to keep in code.
 * - GA loads only on the live site's domain, never on localhost, `next dev` or Vercel preview URLs.
 *   NEXT_PUBLIC_GA_ENABLED=1 forces it on (local testing), =0 forces it off.
 * - Private pages (admin, sign-in, draft previews) never load GA or send page views.
 */
import { CANONICAL_SITE_URL } from "@/data/site";

export const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_ID?.trim() || "G-9ETCEQM9X7";

const GA_FORCE = process.env.NEXT_PUBLIC_GA_ENABLED?.trim();
const LIVE_HOST = new URL(CANONICAL_SITE_URL).hostname;

/** True on the live site (kanpurkikahaani.site or www.), or when forced on. */
export function gaAllowedHost(hostname: string): boolean {
  if (GA_FORCE === "0") return false;
  if (GA_FORCE === "1") return true;
  return hostname === LIVE_HOST || hostname === `www.${LIVE_HOST}`;
}

/** Admin, sign-in and draft-preview pages: no GA there. */
export function gaPrivatePath(pathname: string, search = ""): boolean {
  return /^\/(admin|auth|preview)(\/|$)/.test(pathname) || /[?&]preview=/.test(search);
}

/** Query params that carry one-time tokens (unsubscribe/confirm links); kept out of GA. */
const SECRET_PARAMS = ["token", "code", "preview"];

/** The page URL as sent to GA: everything (lang, city, utm_*, …) except token-like params. */
export function gaPageLocation(href: string): string {
  try {
    const u = new URL(href);
    for (const p of SECRET_PARAMS) u.searchParams.delete(p);
    return u.toString();
  } catch {
    return href;
  }
}
