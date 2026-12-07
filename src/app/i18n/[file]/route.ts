import hiOverrides from "@/i18n/overrides/hi.json";
import bhoOverrides from "@/i18n/overrides/bho.json";
import urOverrides from "@/i18n/overrides/ur.json";
import { textKey } from "@/i18n/hash";
import { createPublicClient } from "@/lib/supabase/public";

/**
 * GET /i18n/content-hi.json (and -bho, -ur): the site-text dictionary for one language,
 * { textKey(english): translation }. Machine translations live in Supabase (content_translations,
 * filled from Admin → Translations); src/i18n/overrides/<lang>.json corrections win.
 */
export const revalidate = 300;
export function generateStaticParams() {
  return ["hi", "bho", "ur"].map((l) => ({ file: `content-${l}.json` }));
}

export async function GET(_req: Request, ctx: RouteContext<"/i18n/[file]">) {
  const { file } = await ctx.params;
  const lang = file.match(/^content-(hi|bho|ur)\.json$/)?.[1];
  if (!lang) return new Response("Not found", { status: 404 });
  const dict: Record<string, string> = {};
  const db = createPublicClient();
  if (db) {
    for (let from = 0; ; from += 1000) {
      const { data, error } = await db.from("content_translations").select("key, text").eq("lang", lang).range(from, from + 999);
      if (error || !data?.length) break;
      for (const r of data) dict[r.key] = r.text;
      if (data.length < 1000) break;
    }
  }
  const overrides = ({ hi: hiOverrides, bho: bhoOverrides, ur: urOverrides } as Record<string, Record<string, string>>)[lang];
  for (const [en, tr] of Object.entries(overrides)) if (en !== "_comment") dict[textKey(en)] = tr;
  return new Response(JSON.stringify(dict), { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=300, s-maxage=300, stale-while-revalidate=86400" } });
}
