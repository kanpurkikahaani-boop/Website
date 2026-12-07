import "server-only";

/**
 * Google Cloud Translation (v2, Basic). Needs GOOGLE_TRANSLATE_API_KEY (Vercel env, never in code).
 * Languages: hi (Hindi), bho (Bhojpuri), ur (Urdu). format "html" keeps tags (bold, links, headings…).
 */
export type Target = "hi" | "bho" | "ur";
export const TARGETS: Target[] = ["hi", "bho", "ur"];
export const translateConfigured = () => !!process.env.GOOGLE_TRANSLATE_API_KEY;

const decode = (s: string) => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

/**
 * `source` defaults to English (site content); pass null to let Google detect it (visitor reviews).
 * `target` may also be "en" for reviews written in another language.
 */
export async function translate(texts: string[], target: Target | "en", format: "text" | "html" = "text", source: string | null = "en"): Promise<string[]> {
  const key = process.env.GOOGLE_TRANSLATE_API_KEY;
  if (!key) throw new Error("GOOGLE_TRANSLATE_API_KEY is not set");
  const base = process.env.GOOGLE_TRANSLATE_URL || "https://translation.googleapis.com";
  const out: string[] = [];
  // v2 allows up to 128 strings and ~30k characters per request
  let batch: string[] = [];
  let chars = 0;
  const flush = async () => {
    if (!batch.length) return;
    const res = await fetch(`${base}/language/translate/v2`, {
      method: "POST",
      headers: { "X-Goog-Api-Key": key, "content-type": "application/json" },
      body: JSON.stringify({ q: batch, target, ...(source ? { source } : {}), format }),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`Google Translate ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const data = (await res.json()) as { data: { translations: { translatedText: string }[] } };
    out.push(...data.data.translations.map((t) => (format === "text" ? decode(t.translatedText) : t.translatedText)));
    batch = [];
    chars = 0;
  };
  for (const t of texts) {
    if (batch.length >= 100 || chars + t.length > 25000) await flush();
    batch.push(t);
    chars += t.length;
  }
  await flush();
  return out;
}
