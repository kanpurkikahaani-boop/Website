"use client";

import Placeholder from "@tiptap/extension-placeholder";
import { EditorContent, ReactNodeViewRenderer, useEditor, useEditorState, type Editor } from "@tiptap/react";
import {
  Bold, Heading2, Heading3, History, ImagePlus, Italic, Link2, Link2Off, List, ListOrdered, Minus, Quote, Redo2, Settings2, Underline, Undo2, Video, X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState, useTransition } from "react";
import { createAuthor, isSlugAvailable, savePost } from "@/app/admin/(panel)/blogs/actions";
import { BLOG_CATEGORIES } from "@/lib/blog-categories";
import type { GlossaryItem, KeyFact, PlanItem, ReadingItem } from "@/lib/posts";
import { blogExtensions } from "@/lib/content/extensions";
import { FigureImage, type FigureAttrs } from "@/lib/content/figure";
import { imagesUrl, mapsUrl } from "@/lib/googleLinks";
import { BLOG_FONTS, BLOG_SIZES, normaliseFont } from "@/lib/content/fonts";
import { CITY_OPTIONS } from "@/lib/city-names";
import { slugifyTitle, slugRe } from "@/lib/posts-admin-schema";
import { uploadBlogImage } from "@/lib/upload-image";
import { cn } from "@/lib/utils";
import { cleanPastedHtml, DocxImportButton, FocalPicker, HistoryDrawer, LinkPanel, SeoPreview, TagInput, type SiteRoute } from "./EditorParts";
import { FigureView, type FigureOptions } from "./FigureView";
import { ImageCropDialog, type CropRequest, type CropResult } from "./ImageCropDialog";
import { LinkTools } from "./LinkTools";
import { SyndicatePanel } from "./SyndicationTools";
import { RowsEditor } from "./RowsEditor";
import { BubbleToolbar } from "./BubbleToolbar";
import { TranslationsPanel } from "./TranslationsPanel";

export interface EditorPost {
  id?: string;
  title: string;
  slug: string;
  excerpt: string;
  contentJson: Record<string, unknown> | null;
  coverUrl: string;
  coverAlt: string;
  coverFocal: string;
  city: string;
  tags: string[];
  seoTitle: string;
  seoDescription: string;
  status: "draft" | "published";
  publishedAt: string; // datetime-local value (IST) or ""
  authorId: string;
  category: string;
  standfirst: string;
  titleEmphasis: string;
  pullQuote: string;
  coverCaption: string;
  coverCredit: string;
  audioUrl: string;
  keyFacts: KeyFact[];
  furtherReading: ReadingItem[];
  glossary: GlossaryItem[];
  planVisit: PlanItem[];
}

export interface AuthorOption {
  id: string;
  name: string;
}


const RECROP_EVENT = "kkk:recrop-image";

/** The shared figure node plus the editor-only view (toolbar, resize, re-crop button). */
const FigureWithView = FigureImage.extend<FigureOptions>({
  addOptions: () => ({
    onRecrop: (pos: number, attrs: FigureAttrs) => window.dispatchEvent(new CustomEvent(RECROP_EVENT, { detail: { pos, attrs } })),
  }),
  addNodeView: () => ReactNodeViewRenderer(FigureView),
});

const clean = <T,>(rows: T[]) => rows.filter((r) => Object.values(r as Record<string, string>).some((v) => String(v ?? "").trim())) as T[];

const AUTOSAVE_MS = 20_000;
const HANDOFF_KEY = "kkk-editor-handoff";

/** datetime-local (interpreted as IST) → ISO string */
function istToIso(local: string) {
  return local ? new Date(`${local}:00+05:30`).toISOString() : "";
}
const istLabel = (local: string) =>
  new Date(`${local}:00+05:30`).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });

function ago(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  return m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`;
}

type Toast = { kind: "ok" | "error"; text: string } | null;

export function PostEditor({ initial, authors: initialAuthors, routes = [] }: { initial: EditorPost; authors: AuthorOption[]; routes?: SiteRoute[] }) {
  const [authors, setAuthors] = useState(initialAuthors);
  const [newAuthor, setNewAuthor] = useState("");
  const [post, setPost] = useState<EditorPost>(initial);
  const [slugTouched, setSlugTouched] = useState(Boolean(initial.id));
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [slugError, setSlugError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, startSave] = useTransition();
  // Buttons are disabled only for saves the author asked for, never for quiet autosaves: pressing
  // a button blurs the editor, which autosaves, and a button disabled between mouse-down and
  // mouse-up swallows the click. Saves run one after another (see `save`).
  const [manualSaving, setManualSaving] = useState(false);
  const queue = useRef<Promise<boolean>>(Promise.resolve(true));
  const [lastSaved, setLastSaved] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [toast, setToast] = useState<Toast>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const openLinkPanel = useCallback(() => setLinkOpen(true), []);
  // Image insert / re-crop (v10): the crop dialog's request, the new file (insert) or node position (re-crop).
  const [cropReq, setCropReq] = useState<CropRequest | null>(null);
  const cropTarget = useRef<{ file: File } | { pos: number; attrs: FigureAttrs } | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [backup, setBackup] = useState<{ title: string; json: Record<string, unknown>; at: number } | null>(null);
  const router = useRouter();
  const idRef = useRef(initial.id);
  // Bumped on every edit, so a save knows whether more was typed while it was in flight.
  const versionRef = useRef(0);
  const [postId, setPostId] = useState(initial.id);
  const backupKey = initial.id ? `kkk-post-backup-${initial.id}` : null;

  const editor = useEditor({
    extensions: [
      ...blogExtensions.filter((e) => e.name !== "figureImage"),
      FigureWithView,
      Placeholder.configure({ placeholder: "Start writing the story… (## for a heading, - for a list, > for a quote)" }),
    ],
    content: initial.contentJson ?? undefined,
    immediatelyRender: false,
    editorProps: {
      attributes: { class: "prose-kkk article-body min-h-[480px] px-6 py-5 focus:outline-none", "aria-label": "Post body" },
      transformPastedHTML: cleanPastedHtml,
    },
    onUpdate: () => {
      versionRef.current++;
      setDirty(true);
    },
  });

  const showToast = (t: Toast) => {
    setToast(t);
    if (t) setTimeout(() => setToast((cur) => (cur === t ? null : cur)), 4000);
  };

  const update = <K extends keyof EditorPost>(key: K, value: EditorPost[K]) => {
    setPost((p) => {
      const next = { ...p, [key]: value };
      if (key === "title" && !slugTouched) next.slug = slugifyTitle(String(value));
      return next;
    });
    versionRef.current++;
    setDirty(true);
  };

  const isFuture = Boolean(post.publishedAt) && Date.parse(istToIso(post.publishedAt)) > now && now > 0;
  const liveStatus = post.status === "draft" ? "Draft" : isFuture ? "Scheduled" : "Published";

  const saveNow = useCallback(
    (nextStatus?: "draft" | "published", opts: { quiet?: boolean; preview?: boolean; previewWindow?: Window | null } = {}) =>
      new Promise<boolean>((resolve) => {
        if (!editor) return resolve(false);
        const target = nextStatus ?? post.status;
        if (!slugRe.test(post.slug)) {
          setSlugError("Use lowercase letters, numbers and hyphens");
          setDrawerOpen(true);
          return resolve(false);
        }
        if (target === "published" && post.coverUrl && !post.coverAlt.trim()) {
          setError("Add alt text for the cover image before publishing.");
          setDrawerOpen(true);
          return resolve(false);
        }
        const version = versionRef.current;
        startSave(async () => {
          setError(null);
          const res = await savePost({
            id: idRef.current,
            title: post.title,
            slug: post.slug,
            excerpt: post.excerpt,
            // Plain JSON copy: ProseMirror attrs are null-prototype objects, which server actions
            // can't serialize (the server would receive opaque references instead of data).
            contentJson: JSON.parse(JSON.stringify(editor.getJSON())) as Record<string, unknown>,
            coverUrl: post.coverUrl,
            coverAlt: post.coverAlt,
            coverFocal: post.coverFocal || null,
            city: (post.city || null) as never,
            tags: post.tags,
            seoTitle: post.seoTitle,
            seoDescription: post.seoDescription,
            status: target,
            publishedAt: istToIso(post.publishedAt) || undefined,
            authorId: post.authorId || null,
            category: post.category,
            standfirst: post.standfirst,
            titleEmphasis: post.titleEmphasis,
            pullQuote: post.pullQuote,
            coverCaption: post.coverCaption,
            coverCredit: post.coverCredit,
            audioUrl: post.audioUrl,
            keyFacts: clean(post.keyFacts),
            furtherReading: clean(post.furtherReading),
            glossary: clean(post.glossary),
            planVisit: clean(post.planVisit),
          });
          if (!res.ok) {
            setError(res.error);
            if (!opts.quiet) showToast({ kind: "error", text: res.error });
            opts.previewWindow?.close();
            return resolve(false);
          }
          const typedMeanwhile = versionRef.current !== version;
          setDirty(typedMeanwhile); // edits made during the save stay "unsaved" and autosave next time
          setLastSaved(Date.now());
          setPost((p) => ({ ...p, status: target }));
          if (backupKey) localStorage.removeItem(backupKey);
          let toastText: Toast = null;
          if (!opts.quiet) {
            const future = post.publishedAt && Date.parse(istToIso(post.publishedAt)) > Date.now();
            toastText = {
              kind: "ok",
              text:
                target === "draft"
                  ? post.status === "published" ? "Unpublished — it's a draft again." : "Draft saved."
                  : future ? `Scheduled for ${istLabel(post.publishedAt)} IST.`
                  : post.status === "published" ? "Updated — the live post now shows your changes." : "Published — it's live on the site.",
            };
            showToast(toastText);
          }
          if (!idRef.current) {
            idRef.current = res.id;
            setPostId(res.id);
          }
          // A new post moves to its edit URL once a save lands with nothing typed meanwhile. The
          // move reloads the editor from the server, so lock the canvas first: no keystroke is lost.
          if (!initial.id && !typedMeanwhile && window.location.pathname.endsWith("/new")) {
            editor.setEditable(false);
            try {
              sessionStorage.setItem(HANDOFF_KEY, JSON.stringify({ id: res.id, savedAt: Date.now(), toast: toastText }));
            } catch {
              /* storage blocked: the edit page just shows "All changes saved" */
            }
            router.replace(`/admin/blogs/${res.id}/edit`);
          }
          if (opts.preview) {
            const url = `/admin/blogs/${res.id}/preview`;
            if (opts.previewWindow && !opts.previewWindow.closed) opts.previewWindow.location.href = url;
            else window.open(url, "_blank", "noopener");
          }
          resolve(true);
        });
      }),
    [editor, post, backupKey, initial.id, router],
  );

  /** Queue saves so an autosave and a button press never run at once (no duplicate new posts). */
  const save = useCallback(
    (nextStatus?: "draft" | "published", opts: { quiet?: boolean; preview?: boolean } = {}) => {
      // Open the preview tab now, while the click still counts as a user action (popup blockers),
      // and point it at the preview once the save lands.
      let previewWindow: Window | null = null;
      if (opts.preview) {
        previewWindow = window.open("about:blank", "_blank");
        if (previewWindow) previewWindow.opener = null;
      }
      if (!opts.quiet) setManualSaving(true);
      const run = () => saveNow(nextStatus, { ...opts, previewWindow });
      const p = queue.current.then(run, run);
      queue.current = p;
      if (!opts.quiet) void p.finally(() => setManualSaving(false));
      return p;
    },
    [saveNow],
  );

  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  // "Saved · 2s ago" ticker.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 2000);
    return () => clearInterval(t);
  }, []);

  // Autosave every 20 s (and on blur, below). Drafts save to the server. Live/scheduled posts are
  // backed up in this browser only — so half-finished edits never go live by themselves.
  const autosave = useCallback(() => {
    if (!dirty || !editor || post.title.trim().length < 3) return;
    if (post.status === "draft") void saveRef.current("draft", { quiet: true });
    else if (backupKey) {
      try {
        localStorage.setItem(backupKey, JSON.stringify({ title: post.title, json: editor.getJSON(), at: Date.now() }));
      } catch {
        /* storage full or blocked — nothing to do */
      }
    }
  }, [dirty, editor, post.status, post.title, backupKey]);
  useEffect(() => {
    const t = setInterval(autosave, AUTOSAVE_MS);
    return () => clearInterval(t);
  }, [autosave]);
  useEffect(() => {
    if (!editor) return;
    editor.on("blur", autosave);
    return () => {
      editor.off("blur", autosave);
    };
  }, [editor, autosave]);

  // Coming from /new: keep the "Saved · …" time and the confirmation message across the move.
  useEffect(() => {
    if (!initial.id) return;
    const t = setTimeout(() => {
      try {
        const raw = sessionStorage.getItem(HANDOFF_KEY);
        if (!raw) return;
        sessionStorage.removeItem(HANDOFF_KEY);
        const h = JSON.parse(raw) as { id: string; savedAt: number; toast: Toast };
        if (h.id !== initial.id) return;
        setLastSaved(h.savedAt);
        if (h.toast) showToast(h.toast);
      } catch {
        /* nothing to restore */
      }
    }, 0);
    return () => clearTimeout(t);
  }, [initial.id]);

  // Offer to restore a browser backup of unsaved edits to a live post.
  useEffect(() => {
    if (!backupKey) return;
    const t = setTimeout(() => {
      try {
        const raw = localStorage.getItem(backupKey);
        if (raw) setBackup(JSON.parse(raw));
      } catch {
        /* storage blocked — nothing to restore */
      }
    }, 0);
    return () => clearTimeout(t);
  }, [backupKey]);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  async function checkSlug() {
    if (!slugRe.test(post.slug)) return setSlugError("Use lowercase letters, numbers and hyphens");
    const free = await isSlugAvailable(post.slug, idRef.current);
    setSlugError(free ? null : "That slug is already used by another post.");
  }

  async function upload(file: File, original = false) {
    setUploading(true);
    setError(null);
    try {
      return await uploadBlogImage(file, "blog-images", idRef.current, { original });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
      return null;
    } finally {
      setUploading(false);
    }
  }

  // Re-crop: start from the uncropped original (older images only have their shown file).
  useEffect(() => {
    const onRecrop = (e: Event) => {
      const { pos, attrs } = (e as CustomEvent<{ pos: number; attrs: FigureAttrs }>).detail;
      cropTarget.current = { pos, attrs };
      const source = attrs.originalSrc || attrs.src;
      const ext = /\.(png|webp|jpe?g)(?:\?|$)/i.exec(source)?.[1].toLowerCase();
      setCropReq({ mode: "recrop", src: source, crop: attrs.originalSrc ? attrs.crop : null, type: ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg" });
    };
    window.addEventListener(RECROP_EVENT, onRecrop);
    return () => window.removeEventListener(RECROP_EVENT, onRecrop);
  }, []);

  function startInsert(file: File) {
    cropTarget.current = { file };
    setCropReq({ mode: "insert", src: URL.createObjectURL(file), type: file.type });
  }

  function closeCrop() {
    if (cropReq?.src.startsWith("blob:")) URL.revokeObjectURL(cropReq.src);
    cropTarget.current = null;
    setCropReq(null);
  }

  async function finishCrop(r: CropResult) {
    const target = cropTarget.current;
    if (!editor || !target) return;
    const ext = r.blob.type === "image/png" ? "png" : r.blob.type === "image/webp" ? "webp" : "jpg";
    // Re-crops keep the original's name: ".../aarti-1a2b3c4d.png" → "aarti".
    const base =
      "file" in target
        ? target.file.name.replace(/\.[^.]+$/, "")
        : (target.attrs.originalSrc || target.attrs.src).split("/").pop()!.replace(/\.[^.]+$/, "").replace(/(-cropped)?-[0-9a-f]{8}$/, "") || "image";
    const cropped = new File([r.blob], `${base}-cropped.${ext}`, { type: r.blob.type });
    if ("file" in target) {
      // Keep the uncropped original (for re-cropping later) and the cropped file readers see.
      const original = await upload(target.file, true);
      const src = original && (await upload(cropped));
      if (!original || !src) return;
      editor
        .chain()
        .focus()
        .insertContent({
          type: "figureImage",
          attrs: { src, alt: r.alt, width: 100, align: "center", originalSrc: original, crop: r.crop, naturalWidth: r.width, naturalHeight: r.height },
          content: r.caption ? [{ type: "text", text: r.caption }] : [],
        })
        .run();
    } else {
      const src = await upload(cropped);
      if (!src) return;
      const node = editor.state.doc.nodeAt(target.pos);
      if (node?.type.name !== "figureImage") return;
      editor
        .chain()
        .command(({ tr }) => {
          tr.setNodeMarkup(target.pos, undefined, { ...node.attrs, src, crop: r.crop, naturalWidth: r.width, naturalHeight: r.height, originalSrc: node.attrs.originalSrc || target.attrs.src });
          return true;
        })
        .run();
    }
    closeCrop();
  }

  const slugChangedAfterPublish = initial.status === "published" && initial.slug && post.slug !== initial.slug;
  const titleLen = (post.seoTitle || post.title).length;
  const descLen = post.seoDescription.length;
  const savedText = saving ? "Saving…" : dirty ? "Unsaved changes" : lastSaved && now ? `Saved · ${ago(now - lastSaved)}` : initial.id ? "All changes saved" : "Not saved yet";

  const publishLabel = post.status === "draft" ? (isFuture ? "Schedule" : "Publish") : isFuture ? "Update schedule" : "Update";

  const settings = (
    <div className="space-y-4">
      <Section title="Publish" open>
        <p className="text-sm">
          Status:{" "}
          <strong className={cn(liveStatus === "Published" ? "text-[#21603a]" : liveStatus === "Scheduled" ? "text-[#1d4a8f]" : "text-accent-ink")}>{liveStatus}</strong>
        </p>
        <p aria-live="polite" className={cn("mt-0.5 text-xs", dirty ? "text-primary" : "text-muted")}>{savedText}</p>
        {error && <p role="alert" className="mt-2 rounded-lg bg-primary-soft px-3 py-2 text-sm text-primary">{error}</p>}
        <Field label="Publish date & time (IST)" htmlFor="post-date" className="mt-3" hint={isFuture ? "A future time schedules the post — it goes live automatically." : "Leave empty to publish now."}>
          <input id="post-date" type="datetime-local" value={post.publishedAt} onChange={(e) => update("publishedAt", e.target.value)} className={inputCls} />
        </Field>
        <div className="mt-4 grid gap-2">
          <button type="button" disabled={manualSaving || post.title.trim().length < 3} onClick={() => save("published")} className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60">
            {publishLabel}
          </button>
          {post.status === "published" ? (
            <button type="button" disabled={manualSaving} onClick={() => save("draft")} className={secondaryBtn}>Unpublish (back to draft)</button>
          ) : (
            <button type="button" disabled={manualSaving || post.title.trim().length < 3} onClick={() => save("draft")} className={secondaryBtn}>Save draft</button>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button type="button" disabled={manualSaving || post.title.trim().length < 3} onClick={() => save(undefined, { preview: true })} className={secondaryBtn}>Preview ↗</button>
            <button type="button" onClick={() => setHistoryOpen(true)} className={cn(secondaryBtn, "inline-flex items-center justify-center gap-1.5")}>
              <History size={14} aria-hidden /> History
            </button>
          </div>
        </div>
      </Section>

      <Section title="Basics" open>
        <Field label="Author" htmlFor="post-author">
          <select id="post-author" value={post.authorId} onChange={(e) => update("authorId", e.target.value)} className={inputCls}>
            <option value="">Kanpur Ki Kahaani (no writer)</option>
            {authors.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          <div className="mt-2 flex gap-2">
            <input aria-label="New writer's name" value={newAuthor} onChange={(e) => setNewAuthor(e.target.value)} placeholder="Add a writer…" className={inputCls + " py-2"} />
            <button
              type="button"
              disabled={!newAuthor.trim()}
              onClick={async () => {
                const r = await createAuthor({ name: newAuthor });
                if (!r.ok) return setError(r.error);
                setAuthors((l) => [...l, { id: r.id, name: r.name }].sort((a, b) => a.name.localeCompare(b.name)));
                update("authorId", r.id);
                setNewAuthor("");
              }}
              className="shrink-0 rounded-full border border-border px-3 text-xs font-semibold text-ink hover:border-primary disabled:opacity-50"
            >
              Add author
            </button>
          </div>
        </Field>
        <Field label="Category" htmlFor="post-category">
          <select id="post-category" value={post.category} onChange={(e) => update("category", e.target.value)} className={inputCls}>
            <option value="">— none —</option>
            {BLOG_CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="City" htmlFor="post-city">
          <select id="post-city" value={post.city} onChange={(e) => update("city", e.target.value)} className={inputCls}>
            <option value="">— none —</option>
            {CITY_OPTIONS.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Tags" htmlFor="post-tags" hint="Press Enter or comma after each tag (max 10).">
          <TagInput id="post-tags" tags={post.tags} onChange={(t) => update("tags", t)} />
        </Field>
        <Field label="Excerpt" htmlFor="post-excerpt" hint={`${post.excerpt.length}/320 — shown on story cards`}>
          <textarea id="post-excerpt" rows={3} maxLength={320} value={post.excerpt} onChange={(e) => update("excerpt", e.target.value)} className={inputCls} />
        </Field>
      </Section>

      <Section title="URL" open>
        <Field label="Slug" htmlFor="post-slug" hint={`kanpurkikahaani.site/blogs/${post.slug || "…"}`} error={slugError}>
          <input
            id="post-slug"
            value={post.slug}
            onChange={(e) => {
              setSlugTouched(true);
              update("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"));
            }}
            onBlur={checkSlug}
            className={inputCls}
          />
        </Field>
        {slugChangedAfterPublish && (
          <p role="status" className="mt-2 rounded-lg bg-accent-soft px-3 py-2 text-xs text-ink">
            This post is already published. Changing the URL is fine — the old address <strong>/blogs/{initial.slug}</strong> will redirect here (301) automatically.
          </p>
        )}
      </Section>

      <Section title="Cover image" open={!post.coverUrl}>
        {post.coverUrl && <FocalPicker src={post.coverUrl} value={post.coverFocal} onChange={(v) => update("coverFocal", v)} />}
        <input
          id="post-cover"
          type="file"
          aria-label="Upload cover image"
          accept="image/jpeg,image/png,image/webp"
          disabled={uploading}
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            const url = await upload(f);
            if (url) {
              update("coverUrl", url);
              update("coverFocal", "");
            }
            e.target.value = "";
          }}
          className="mt-2 block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-primary-soft file:px-4 file:py-2 file:text-sm file:font-semibold file:text-primary"
        />
        <p className="mt-1 text-xs text-muted">JPG, PNG or WebP. Resized to 2400 px in your browser; 5 MB max.</p>
        <Field label="Alt text (required)" htmlFor="post-cover-alt" hint="Describe what the photo shows" error={post.coverUrl && !post.coverAlt.trim() ? "Needed before publishing" : null}>
          <input id="post-cover-alt" value={post.coverAlt} onChange={(e) => update("coverAlt", e.target.value)} className={inputCls} />
        </Field>
        <Field label="Caption" htmlFor="post-cover-caption" hint="Say “Representative image” unless the photo really is from the place.">
          <input id="post-cover-caption" value={post.coverCaption} onChange={(e) => update("coverCaption", e.target.value)} className={inputCls} />
        </Field>
        <Field label="Credit" htmlFor="post-cover-credit" hint="e.g. Photo: Name, CC BY-SA 4.0, via Wikimedia Commons">
          <input id="post-cover-credit" value={post.coverCredit} onChange={(e) => update("coverCredit", e.target.value)} className={inputCls} />
        </Field>
      </Section>

      <Section title="Audio">
        <Field label="Audio file (MP3)" htmlFor="post-audio" hint="Optional. An https link to a recorded MP3 (e.g. uploaded to Supabase Storage). Readers then hear it instead of the browser voice (English only).">
          <input id="post-audio" value={post.audioUrl} onChange={(e) => update("audioUrl", e.target.value)} placeholder="https://…/story.mp3" className={inputCls} />
        </Field>
      </Section>

      <Section title="Translations">
        <TranslationsPanel postId={postId} />
      </Section>

      <Section title="Syndicate">
        <SyndicatePanel postId={postId} live={initial.status === "published" && post.status === "published" && !isFuture} />
      </Section>

      <Section title="SEO">
        <Field
          label="SEO title"
          htmlFor="post-seo-title"
          hint={<span className={cn(titleLen > 60 && "text-primary")}>{post.seoTitle.length}/60 ideal{!post.seoTitle && " — uses the title when empty"}</span>}
        >
          <input id="post-seo-title" maxLength={100} value={post.seoTitle} onChange={(e) => update("seoTitle", e.target.value)} className={inputCls} />
        </Field>
        <Field
          label="Meta description"
          htmlFor="post-seo-desc"
          hint={<span className={cn(descLen > 160 ? "text-primary" : descLen >= 150 ? "text-[#21603a]" : "")}>{descLen}/160 — aim for 150–160</span>}
        >
          <textarea id="post-seo-desc" rows={3} maxLength={170} value={post.seoDescription} onChange={(e) => update("seoDescription", e.target.value)} className={inputCls} />
        </Field>
        <SeoPreview title={post.seoTitle || post.title} description={post.seoDescription || post.excerpt} slug={post.slug} />
      </Section>

      <Section title="Links">
        <LinkTools
          editor={editor}
          boxes={{
            planVisit: clean(post.planVisit).length,
            glossary: clean(post.glossary).length,
            furtherReading: clean(post.furtherReading).length,
            tags: post.tags.length,
            headings: (editor?.getJSON().content ?? []).filter((n) => n.type === "heading" && n.attrs?.level === 2).length,
            hasAuthor: Boolean(post.authorId),
          }}
        />
      </Section>

      <Section title="Article extras">
        <Field label="Title emphasis" htmlFor="post-emph" hint="A phrase from the title shown in gold italics, e.g. “Everyone Must Experience”.">
          <input id="post-emph" value={post.titleEmphasis} onChange={(e) => update("titleEmphasis", e.target.value)} className={inputCls} />
        </Field>
        <Field label="Pull quote" htmlFor="post-pull" hint="Quote one of the author's own sentences; shown after the introduction.">
          <textarea id="post-pull" rows={3} maxLength={400} value={post.pullQuote} onChange={(e) => update("pullQuote", e.target.value)} className={inputCls} />
        </Field>
        <RowsEditor<KeyFact & Record<string, string>>
          title="At a glance (key facts)"
          rows={post.keyFacts as (KeyFact & Record<string, string>)[]}
          empty={{ label: "", value: "" }}
          fields={[{ key: "label", label: "Label (e.g. When)", wide: true }, { key: "value", label: "Value", wide: true }]}
          onChange={(rows) => update("keyFacts", rows)}
        />
        <RowsEditor<PlanItem & Record<string, string>>
          title="Plan your visit"
          hint="https:// or an internal /path."
          rows={post.planVisit as (PlanItem & Record<string, string>)[]}
          empty={{ group: "", label: "", url: "", mapsQuery: "", imagesQuery: "" }}
          fields={[
            { key: "group", label: "Group (e.g. Getting here)", wide: true },
            { key: "label", label: "Link text", wide: true },
            { key: "url", label: "URL", wide: true },
            { key: "mapsQuery", label: "Google Maps search text (places only, e.g. Bara Devi Temple, Kanpur)", wide: true },
            { key: "imagesQuery", label: "Google Images search text (optional)", wide: true },
          ]}
          rowExtra={(r) => <GoogleTestLinks maps={r.mapsQuery} images={r.imagesQuery} label={r.label} />}
          onChange={(rows) => update("planVisit", rows)}
        />
        <RowsEditor<GlossaryItem & Record<string, string>>
          title="Glossary"
          rows={post.glossary as (GlossaryItem & Record<string, string>)[]}
          empty={{ term: "", definition: "", url: "", source: "", mapsQuery: "", imagesQuery: "" }}
          fields={[
            { key: "term", label: "Term", wide: true },
            { key: "definition", label: "Definition", wide: true },
            { key: "url", label: "Learn-more URL", wide: true },
            { key: "source", label: "Source name", wide: true },
            { key: "mapsQuery", label: "Google Maps search text (if the term is a place)", wide: true },
            { key: "imagesQuery", label: "Google Images search text (optional)", wide: true },
          ]}
          rowExtra={(r) => <GoogleTestLinks maps={r.mapsQuery} images={r.imagesQuery} label={r.term} />}
          onChange={(rows) => update("glossary", rows)}
        />
        <RowsEditor<ReadingItem & Record<string, string>>
          title="Further reading & sources"
          rows={post.furtherReading as (ReadingItem & Record<string, string>)[]}
          empty={{ title: "", url: "", publisher: "" }}
          fields={[{ key: "title", label: "Title", wide: true }, { key: "url", label: "URL", wide: true }, { key: "publisher", label: "Publisher", wide: true }]}
          onChange={(rows) => update("furtherReading", rows)}
        />
      </Section>
    </div>
  );

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
      {/* ── Writing canvas ── */}
      <div className="min-w-0" onBlurCapture={(e) => e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement ? autosave() : undefined}>
        {backup && (
          <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-accent-soft px-4 py-3 text-sm">
            <span>This browser kept unsaved edits from {new Date(backup.at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", timeStyle: "short", dateStyle: "medium" })}.</span>
            <span className="flex gap-2">
              <button
                type="button"
                className="rounded-full bg-primary px-3 py-1 text-xs font-semibold text-white"
                onClick={() => {
                  editor?.commands.setContent(backup.json, { emitUpdate: true });
                  update("title", backup.title);
                  setBackup(null);
                }}
              >
                Restore them
              </button>
              <button type="button" className="rounded-full border border-border px-3 py-1 text-xs font-semibold" onClick={() => { if (backupKey) localStorage.removeItem(backupKey); setBackup(null); }}>
                Discard
              </button>
            </span>
          </div>
        )}
        <div className="rounded-2xl border border-border bg-white">
          <div className="px-6 pt-6">
            <label htmlFor="post-title" className="sr-only">Title</label>
            <textarea
              id="post-title"
              rows={2}
              value={post.title}
              onChange={(e) => update("title", e.target.value.replace(/\n/g, " "))}
              placeholder="Title"
              className="w-full resize-none border-0 bg-transparent font-display text-[34px] font-bold leading-tight text-ink placeholder:text-muted/60 focus:outline-none md:text-[42px]"
            />
            <label htmlFor="post-standfirst" className="sr-only">Standfirst</label>
            <textarea
              id="post-standfirst"
              rows={2}
              maxLength={320}
              value={post.standfirst}
              onChange={(e) => update("standfirst", e.target.value)}
              placeholder="Standfirst — one or two sentences under the title (optional)"
              className="mt-1 w-full resize-none border-0 bg-transparent text-[19px] leading-relaxed text-muted placeholder:text-muted/60 focus:outline-none"
            />
          </div>
          {/* Stays visible under the site's sticky header (36px top bar + 72px navbar) while scrolling a long post. */}
          <div className="sticky top-[108px] z-30 border-y border-border bg-bg" data-editor-toolbar>
            <Toolbar editor={editor} onImage={startInsert} uploading={uploading} onLink={() => setLinkOpen((o) => !o)} linkOpen={linkOpen} />
            {linkOpen && editor && <LinkPanel editor={editor} routes={routes} onClose={() => setLinkOpen(false)} />}
          </div>
          <EditorContent editor={editor} />
          {editor && <BubbleToolbar editor={editor} onOpenLinkPanel={openLinkPanel} />}
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <DocxImportButton editor={editor} onError={(m) => showToast({ kind: "error", text: m })} onImported={() => showToast({ kind: "ok", text: "Word document imported. Check headings and links, then save." })} />
          <p className="text-xs text-muted">Tip: paste from Word or Google Docs — headings, bold, italics and links are kept; fonts and colours are dropped.</p>
        </div>
      </div>

      {/* ── Settings: sidebar on desktop, drawer on mobile ── */}
      <aside
        aria-label="Post settings"
        className={cn(
          "lg:block",
          drawerOpen ? "fixed inset-0 z-[70] overflow-y-auto bg-bg-alt p-4 pb-24" : "hidden",
        )}
      >
        <div className="mb-3 flex items-center justify-between lg:hidden">
          <h2 className="text-lg font-bold text-primary">Post settings</h2>
          <button type="button" onClick={() => setDrawerOpen(false)} aria-label="Close settings" className="rounded-full p-2 hover:bg-primary-soft"><X size={18} aria-hidden /></button>
        </div>
        {settings}
      </aside>
      <button
        type="button"
        onClick={() => setDrawerOpen(true)}
        className="fixed bottom-5 right-5 z-[60] inline-flex items-center gap-2 rounded-full bg-dark px-5 py-3 text-sm font-semibold text-cream shadow-lg lg:hidden"
      >
        <Settings2 size={16} aria-hidden /> Settings · {liveStatus}
      </button>

      <ImageCropDialog request={cropReq} busy={uploading} onCancel={closeCrop} onDone={finishCrop} />
      <HistoryDrawer
        postId={postId}
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        onRestored={(title, content) => {
          editor?.commands.setContent(content as Record<string, unknown>, { emitUpdate: false });
          setPost((p) => ({ ...p, title }));
          setDirty(false);
          setLastSaved(Date.now());
          showToast({ kind: "ok", text: "Older version restored." });
        }}
      />
      {toast && (
        <div role={toast.kind === "error" ? "alert" : "status"} className={cn("fixed bottom-20 left-1/2 z-[90] -translate-x-1/2 rounded-full px-5 py-3 text-sm font-semibold shadow-lg lg:bottom-6", toast.kind === "ok" ? "bg-dark text-cream" : "bg-primary text-white")}>
          {toast.text}
        </div>
      )}
    </div>
  );
}

/** "Test link ↗" for the Google search texts on blog place rows (v9). */
function GoogleTestLinks({ maps, images, label }: { maps?: string; images?: string; label?: string }) {
  if (!maps?.trim() && !images?.trim()) return <p className="text-[11px] text-muted">Leave the Google fields empty unless this row is a place; places we already list get links automatically.</p>;
  const img = images?.trim() || (maps?.trim() ? `${label ?? ""}`.trim() : "");
  return (
    <p className="flex flex-wrap gap-3 text-xs font-semibold">
      {maps?.trim() && <a href={mapsUrl(maps.trim())} target="_blank" rel="noopener noreferrer nofollow" className="text-primary underline">Test Maps link ↗</a>}
      {img && <a href={imagesUrl(img)} target="_blank" rel="noopener noreferrer nofollow" className="text-primary underline">Test Photos link ↗</a>}
    </p>
  );
}

const inputCls = "w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-ink focus:border-primary focus:outline-none";
const secondaryBtn = "rounded-full border border-border bg-white px-4 py-2.5 text-sm font-semibold text-ink hover:border-primary disabled:opacity-60";

function Section({ title, open = false, children }: { title: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details open={open} className="group rounded-2xl border border-border bg-surface">
      <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-3.5 text-xs font-bold uppercase tracking-[0.14em] text-accent-ink">
        {title}
        <span aria-hidden className="transition-transform group-open:rotate-180">▾</span>
      </summary>
      <div className="space-y-4 px-5 pb-5">{children}</div>
    </details>
  );
}

function Field({ label, htmlFor, hint, error, className, children }: { label: string; htmlFor: string; hint?: React.ReactNode; error?: string | null; className?: string; children: React.ReactNode }) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-bold uppercase tracking-[0.12em] text-ink/80">{label}</label>
      {children}
      {error ? <p role="alert" className="mt-1 text-xs text-primary">{error}</p> : hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

/** Font + size dropdowns (v10). Sizes include the heading levels, which change the block type. */
function TypeControls({ editor }: { editor: Editor }) {
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const ts = e.getAttributes("textStyle") as { fontFamily?: string; fontSize?: string };
      const level = ([2, 3, 4] as const).find((l) => e.isActive("heading", { level: l }));
      return { font: normaliseFont(ts.fontFamily), size: level ? `h${level}` : (ts.fontSize ?? "") };
    },
  });
  const fontKnown = BLOG_FONTS.some((f) => normaliseFont(f.value) === state.font);
  const select = "h-9 rounded-lg border border-border bg-white px-2 text-sm text-ink focus:border-primary focus:outline-none";
  return (
    <>
      <label className="sr-only" htmlFor="tb-font">Font</label>
      <select
        id="tb-font"
        title="Font"
        value={fontKnown ? state.font : ""}
        onChange={(e) => {
          const f = BLOG_FONTS.find((x) => normaliseFont(x.value) === e.target.value);
          const c = editor.chain().focus();
          (f?.value ? c.setFontFamily(f.value) : c.unsetFontFamily()).run();
        }}
        className={cn(select, "w-[150px]")}
      >
        {BLOG_FONTS.map((f) => (
          <option key={f.label} value={normaliseFont(f.value)} style={f.value && !f.value.startsWith("var(") ? { fontFamily: f.value } : undefined}>
            {f.label}
          </option>
        ))}
      </select>
      <label className="sr-only" htmlFor="tb-size">Text size</label>
      <select
        id="tb-size"
        title="Text size"
        value={state.size}
        onChange={(e) => {
          const v = e.target.value;
          const c = editor.chain().focus();
          if (v.startsWith("h")) c.setHeading({ level: Number(v.slice(1)) as 2 | 3 | 4 }).unsetFontSize().run();
          else (v ? c.setParagraph().setFontSize(v) : c.setParagraph().unsetFontSize()).run();
        }}
        className={cn(select, "w-[118px]")}
      >
        {BLOG_SIZES.map((s) => <option key={s.label} value={s.value}>{s.label}</option>)}
        <option value="h2">Heading 2</option>
        <option value="h3">Heading 3</option>
        <option value="h4">Heading 4</option>
      </select>
      <span aria-hidden className="mx-1 h-6 w-px self-center bg-border" />
    </>
  );
}

function Toolbar({ editor, onImage, uploading, onLink, linkOpen }: { editor: Editor | null; onImage: (f: File) => void; uploading: boolean; onLink: () => void; linkOpen: boolean }) {
  const fileId = useId();
  if (!editor) return <div className="h-11" />;
  const c = () => editor.chain().focus();
  const items: { label: string; icon: typeof Bold; run: () => void; active?: boolean; disabled?: boolean }[] = [
    { label: "Heading 2", icon: Heading2, run: () => c().toggleHeading({ level: 2 }).run(), active: editor.isActive("heading", { level: 2 }) },
    { label: "Heading 3", icon: Heading3, run: () => c().toggleHeading({ level: 3 }).run(), active: editor.isActive("heading", { level: 3 }) },
    { label: "Bold", icon: Bold, run: () => c().toggleBold().run(), active: editor.isActive("bold") },
    { label: "Italic", icon: Italic, run: () => c().toggleItalic().run(), active: editor.isActive("italic") },
    { label: "Underline", icon: Underline, run: () => c().toggleUnderline().run(), active: editor.isActive("underline") },
    { label: "Bullet list", icon: List, run: () => c().toggleBulletList().run(), active: editor.isActive("bulletList") },
    { label: "Numbered list", icon: ListOrdered, run: () => c().toggleOrderedList().run(), active: editor.isActive("orderedList") },
    { label: "Quote", icon: Quote, run: () => c().toggleBlockquote().run(), active: editor.isActive("blockquote") },
    { label: "Add or edit link", icon: Link2, run: onLink, active: linkOpen || editor.isActive("link") },
    { label: "Remove link", icon: Link2Off, run: () => c().extendMarkRange("link").unsetLink().run(), disabled: !editor.isActive("link") },
    { label: uploading ? "Uploading…" : "Image", icon: ImagePlus, run: () => document.getElementById(fileId)?.click(), disabled: uploading },
    {
      label: "YouTube video",
      icon: Video,
      run: () => {
        const url = window.prompt("YouTube video URL");
        if (url && /^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//.test(url.trim())) editor.commands.setYoutubeVideo({ src: url.trim() });
        else if (url) window.alert("Please paste a youtube.com or youtu.be link.");
      },
    },
    { label: "Divider", icon: Minus, run: () => c().setHorizontalRule().run() },
    { label: "Undo", icon: Undo2, run: () => c().undo().run(), disabled: !editor.can().undo() },
    { label: "Redo", icon: Redo2, run: () => c().redo().run(), disabled: !editor.can().redo() },
  ];
  return (
    <div role="toolbar" aria-label="Formatting" className="flex flex-wrap items-center gap-0.5 p-1.5">
      <TypeControls editor={editor} />
      {items.map((it) => (
        <button
          key={it.label}
          type="button"
          title={it.label}
          aria-label={it.label}
          aria-pressed={it.active ?? undefined}
          disabled={it.disabled}
          onClick={it.run}
          className={cn("inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink hover:bg-primary-soft disabled:opacity-40", it.active && "bg-primary text-white hover:bg-primary")}
        >
          <it.icon size={17} aria-hidden />
        </button>
      ))}
      <input
        id={fileId}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) onImage(f);
        }}
      />
    </div>
  );
}
