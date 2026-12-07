"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import { useEffect, useState, useTransition } from "react";
import { blogExtensions } from "@/lib/content/extensions";
import { getPostTranslations, retranslatePost, savePostTranslation, type PostTranslationView } from "@/app/admin/(panel)/blogs/translation-actions";

type Lang = "hi" | "bho" | "ur";
const LANGS: { code: Lang; label: string; dir: "ltr" | "rtl" }[] = [
  { code: "hi", label: "हिन्दी (Hindi)", dir: "ltr" },
  { code: "bho", label: "भोजपुरी (Bhojpuri)", dir: "ltr" },
  { code: "ur", label: "اردو (Urdu)", dir: "rtl" },
];

/** Blog editor sidebar: the Hindi, Bhojpuri and Urdu versions of this post — check, correct or re-translate. */
export function TranslationsPanel({ postId }: { postId?: string }) {
  const [list, setList] = useState<PostTranslationView[] | null>(null);
  const [open, setOpen] = useState<Lang | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const reload = () => postId && getPostTranslations(postId).then(setList);
  useEffect(() => {
    if (postId) void getPostTranslations(postId).then(setList);
  }, [postId]);
  if (!postId) return <p className="text-sm">Save the post first.</p>;
  if (!list) return <p className="text-sm">Loading…</p>;
  return (
    <div className="space-y-2" data-translations-panel>
      <p className="text-xs text-muted">Made automatically when the post is published. Corrections you save here are kept when you update the English.</p>
      {LANGS.map((l) => {
        const t = list.find((x) => x.lang === l.code);
        return (
          <div key={l.code} className="rounded-xl border border-border bg-white p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-ink">{l.label}</span>
              <span className="text-xs text-muted" data-tr-status={l.code}>
                {t ? (t.edited ? "Corrected by hand" : "Machine-translated") : "Not translated yet"}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {t && (
                <button type="button" onClick={() => setOpen(open === l.code ? null : l.code)} className="rounded-full border border-border px-3 py-1 text-xs font-semibold text-primary" data-tr-edit={l.code}>
                  {open === l.code ? "Close" : "Edit"}
                </button>
              )}
              <button
                type="button"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const r = await retranslatePost(postId, l.code);
                    setMsg(r.ok ? `${l.label}: translated again from English.` : r.error);
                    await reload();
                  })
                }
                className="rounded-full border border-border px-3 py-1 text-xs font-semibold text-ink disabled:opacity-50"
              >
                {t ? "Re-translate from English" : "Translate now"}
              </button>
            </div>
            {open === l.code && t && (
              <TranslationForm
                key={t.updated_at}
                t={t}
                dir={l.dir}
                onSave={async (v) => {
                  const r = await savePostTranslation(postId, l.code, v);
                  setMsg(r.ok ? `${l.label} saved.` : r.error);
                  await reload();
                }}
              />
            )}
          </div>
        );
      })}
      {msg && (
        <p role="status" className="text-xs" data-tr-msg>
          {msg}
        </p>
      )}
    </div>
  );
}

function TranslationForm({ t, dir, onSave }: { t: PostTranslationView; dir: "ltr" | "rtl"; onSave: (v: { title: string; standfirst: string; excerpt: string; html: string }) => Promise<void> }) {
  const [title, setTitle] = useState(t.title);
  const [standfirst, setStandfirst] = useState(t.standfirst ?? "");
  const [excerpt, setExcerpt] = useState(t.excerpt ?? "");
  const [saving, setSaving] = useState(false);
  const editor = useEditor({ extensions: blogExtensions, content: t.html, immediatelyRender: false, editorProps: { attributes: { class: "prose-kkk min-h-[200px] rounded-lg border border-border p-3 focus:outline-none", dir, lang: t.lang } } });
  const field = "mt-1 w-full rounded-lg border border-border p-2 text-sm";
  return (
    <div className="mt-3 space-y-2" lang={t.lang} dir={dir} data-tr-form={t.lang}>
      <label className="block text-xs font-semibold" dir="ltr">
        Title
        <input value={title} onChange={(e) => setTitle(e.target.value)} className={field} dir={dir} data-tr-title />
      </label>
      <label className="block text-xs font-semibold" dir="ltr">
        Standfirst
        <textarea value={standfirst} onChange={(e) => setStandfirst(e.target.value)} rows={2} className={field} dir={dir} />
      </label>
      <label className="block text-xs font-semibold" dir="ltr">
        Excerpt
        <textarea value={excerpt} onChange={(e) => setExcerpt(e.target.value)} rows={2} className={field} dir={dir} />
      </label>
      <p className="text-xs font-semibold" dir="ltr">
        Story
      </p>
      <EditorContent editor={editor} />
      <button
        type="button"
        disabled={saving}
        onClick={async () => {
          setSaving(true);
          await onSave({ title, standfirst, excerpt, html: editor?.getHTML() ?? t.html });
          setSaving(false);
        }}
        className="rounded-full bg-primary px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
        data-tr-save
      >
        {saving ? "Saving…" : "Save correction"}
      </button>
    </div>
  );
}
