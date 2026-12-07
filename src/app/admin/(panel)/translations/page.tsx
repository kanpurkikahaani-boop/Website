import sourceList from "@/i18n/source/strings.json";
import { createSessionClient } from "@/lib/supabase/server";
import { translateConfigured } from "@/lib/translate/google";
import { TranslateAllButton, TranslationEditor } from "./TranslationTools";

export const metadata = { title: "Translations" };

export default async function TranslationsPage() {
  const total = (sourceList as string[]).length;
  const db = (await createSessionClient())!;
  const counts = await Promise.all(
    (["hi", "bho", "ur"] as const).map(async (l) => (await db.from("content_translations").select("key", { count: "exact", head: true }).eq("lang", l)).count ?? 0),
  );
  const { count: posts } = await db.from("posts").select("id", { count: "exact", head: true }).eq("status", "published");
  const { count: postTr } = await db.from("post_translations").select("post_id", { count: "exact", head: true });
  const card = "rounded-2xl border border-border bg-surface p-5";
  return (
    <>
      <p className="eyebrow">Admin</p>
      <h1 className="mt-1 text-[32px] font-bold text-primary">Translations</h1>
      <p className="mt-1 max-w-2xl text-sm">
        Hindi, Bhojpuri and Urdu versions of all site text and every blog, made with Google Cloud Translation and saved (visitors never trigger paid calls). New blogs are translated automatically when published; you can correct any blog in its editor (Translations panel) and any other text below.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-4">
        <div className={card}>
          <p className="text-sm text-muted">Google Translation</p>
          <p className={`text-lg font-bold ${translateConfigured() ? "text-[#1f6b3a]" : "text-primary"}`} data-translate-status>{translateConfigured() ? "Connected" : "Not set up"}</p>
        </div>
        {(["हिन्दी", "भोजपुरी", "اردو"] as const).map((l, i) => (
          <div key={l} className={card}>
            <p className="text-sm text-muted">{l}</p>
            <p className="text-lg font-bold text-ink">
              {Math.min(counts[i], total)} / {total}
            </p>
          </div>
        ))}
      </div>
      <p className="mt-2 text-sm">Blogs: {postTr ?? 0} translated versions for {posts ?? 0} published posts (3 languages each).</p>
      <section className={`mt-6 ${card}`}>
        <h2 className="mb-2 text-xl font-bold text-primary">Translate</h2>
        <p className="mb-3 text-sm">Translates only what&apos;s new or changed. After changing site text in code, run <code>npm run i18n:collect</code> first so new sentences are included.</p>
        <TranslateAllButton />
      </section>
      <section className={`mt-6 ${card}`}>
        <h2 className="mb-2 text-xl font-bold text-primary">Correct a translation</h2>
        <TranslationEditor />
      </section>
    </>
  );
}
