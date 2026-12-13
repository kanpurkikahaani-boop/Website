import type { NextConfig } from "next";

type RemotePattern = NonNullable<NonNullable<NextConfig["images"]>["remotePatterns"]>[number];

/** Images uploaded through the admin live in Supabase Storage: allow *.supabase.co and the configured project URL. */
function storagePatterns(): RemotePattern[] {
  const patterns: RemotePattern[] = [
    { protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/**" },
    // Unsplash photos must be hotlinked (API guidelines); every other source is stored locally.
    { protocol: "https", hostname: "images.unsplash.com" },
  ];
  try {
    const u = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || "");
    if (!u.hostname.endsWith(".supabase.co")) {
      patterns.push({ protocol: u.protocol.replace(":", "") as "http" | "https", hostname: u.hostname, port: u.port, pathname: "/storage/v1/object/public/**" });
    }
  } catch {
    /* not configured */
  }
  return patterns;
}

const nextConfig: NextConfig = {
  // Every page is statically prerendered at build time, so the classic
  // (non-Cache-Components) model keeps things simple for static hosting.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    // AVIF where the browser supports it, else WebP; the original JPG/PNG is the fallback.
    formats: ["image/avif", "image/webp"],
    // Photos are stored at most 1600 px wide (heroes) — no 2048/3840 variants needed.
    deviceSizes: [640, 750, 828, 1080, 1200, 1600, 1920],
    // v19: 50 instead of the default 75 — about 40% fewer image bytes for no visible difference
    // at the sizes we serve. Every <Image> uses it (an unlisted quality is coerced to the nearest).
    qualities: [50],
    // Optimised images are cached for a week (a replaced photo gets a new file name anyway).
    minimumCacheTTL: 604800,
    // Blog cover and inline images uploaded through the admin editor
    remotePatterns: storagePatterns(),
  },
  async headers() {
    // Photos, logo and badges in /public: cache for a week, revalidate in the background after that.
    const week = [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }];
    return [
      { source: "/images/:path*", headers: week },
      { source: "/brand/:path*", headers: week },
      { source: "/badges/:path*", headers: week },
    ];
  },
  async redirects() {
    return [
      // v18: Discover & Stay has no Overview page any more; it opens on its first subtab.
      { source: "/discover-stay", destination: "/discover-stay/accommodation", permanent: true },
      { source: "/discover-stay/overview", destination: "/discover-stay/accommodation", permanent: true },
      // v18: the Daily Updates page (Live tab) was removed; old links land on Upcoming Events.
      { source: "/updates", destination: "/events", permanent: true },
      { source: "/updates/rss.xml", destination: "/rss.xml", permanent: true },
      { source: "/blog", destination: "/blogs", permanent: true },
      { source: "/blog/rss.xml", destination: "/blogs/rss.xml", permanent: true },
      { source: "/blog/:slug*", destination: "/blogs", permanent: true },
      // "Stay & Live" was renamed "Discover & Stay" (v12): old URLs keep working.
      { source: "/accommodation", destination: "/discover-stay/accommodation", permanent: true },
      { source: "/campus", destination: "/discover-stay/campus", permanent: true },
      { source: "/stay-and-live", destination: "/discover-stay/accommodation", permanent: true },
      { source: "/stay-live", destination: "/discover-stay/accommodation", permanent: true },
      { source: "/metro", destination: "/discover-stay/metro-lines", permanent: true },
      // Old production domain → canonical custom domain (308, path and query preserved).
      // /api/* is excluded so Vercel Cron, which may call the deployment domain, keeps working.
      // Preview deployments use different *.vercel.app hosts and are unaffected.
      {
        source: "/:path((?!api/).*)",
        has: [{ type: "host", value: "kanpur-ki-kahaani.vercel.app" }],
        destination: "https://kanpurkikahaani.site/:path",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
