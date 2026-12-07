/**
 * Blog body images are stored as uploaded (Supabase Storage). When a post is shown, each one is
 * served through the Next.js image optimiser instead: AVIF/WebP for browsers that take them,
 * a srcset of widths so phones get a phone-sized file, async decoding and lazy loading.
 * The original URL stays the fallback (`src` points at a mid-size optimised copy).
 * Only images on Supabase Storage are rewritten (those are allowed in next.config remotePatterns).
 */
const WIDTHS = [640, 828, 1080, 1200, 1600]; // must be in next.config images.deviceSizes
const SIZES = "(min-width: 820px) 760px, 100vw"; // the article column

const optimised = (url: string, w: number) => `/_next/image?url=${encodeURIComponent(url)}&w=${w}&q=75`;
const attr = (tag: string, name: string) => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];

export function responsiveImages(html: string) {
  return html.replace(/<img\b[^>]*>/g, (tag) => {
    const src = attr(tag, "src")?.replace(/&amp;/g, "&");
    if (!src || !/^https:\/\/[^/]+\.supabase\.co\/storage\/v1\/object\/public\//.test(src) || /\ssrcset=/.test(tag)) return tag;
    const natural = Number(attr(tag, "width")) || 0;
    const widths = natural ? WIDTHS.filter((w) => w <= natural).concat(natural < 640 ? [640] : []) : WIDTHS;
    const srcset = [...new Set(widths)].map((w) => `${optimised(src, w)} ${w}w`).join(", ");
    const mid = widths.includes(1080) ? 1080 : widths[widths.length - 1];
    let out = tag.replace(/\ssrc="[^"]*"/, ` src="${optimised(src, mid).replace(/&/g, "&amp;")}" srcset="${srcset.replace(/&/g, "&amp;")}" sizes="${SIZES}"`);
    if (!/\sloading=/.test(out)) out = out.replace(/<img/, '<img loading="lazy"');
    if (!/\sdecoding=/.test(out)) out = out.replace(/<img/, '<img decoding="async"');
    return out;
  });
}
