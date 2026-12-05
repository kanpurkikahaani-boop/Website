"use client";

import type { Editor } from "@tiptap/core";
import { NodeSelection } from "@tiptap/pm/state";
import { BubbleMenu } from "@tiptap/react/menus";
import { Bold, Check, Heading2, Heading3, Italic, Link2, Link2Off, List, Quote, Underline, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useEditorState } from "@tiptap/react";
import { cn } from "@/lib/utils";

/** "example.com" → "https://example.com"; keeps /paths, #anchors, mailto: and http(s) links. */
export function normaliseHref(raw: string) {
  const v = raw.trim();
  if (!v) return "";
  if (/^(https?:\/\/|mailto:|\/|#)/i.test(v)) return v;
  if (/^[\w-]+(\.[\w-]+)+([/?#].*)?$/.test(v)) return `https://${v}`;
  return v;
}

/**
 * Floating formatting toolbar (Medium/Notion style) above the selected text, using Tiptap's
 * BubbleMenu (Floating UI: flips below when there's no room above, follows scrolling).
 * Buttons use mousedown + preventDefault so the selection and editor focus are never lost.
 * Hides when the selection collapses, on click outside (editor blur) and on Escape.
 * Ctrl/Cmd+K opens the link field (or the full link panel when nothing is selected).
 */
export function BubbleToolbar({ editor, onOpenLinkPanel }: { editor: Editor; onOpenLinkPanel: () => void }) {
  const [linkMode, setLinkMode] = useState(false);
  const [href, setHref] = useState("");
  const linkModeRef = useRef(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [dismissed, setDismissed] = useState<string | null>(null);
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      range: `${e.state.selection.from}:${e.state.selection.to}`,
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      link: e.isActive("link"),
      linkHref: (e.getAttributes("link").href as string | undefined) ?? "",
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      quote: e.isActive("blockquote"),
      bullet: e.isActive("bulletList"),
    }),
  });

  const openLink = () => {
    setHref(s.linkHref);
    linkModeRef.current = true;
    setLinkMode(true);
    requestAnimationFrame(() => inputRef.current?.focus());
  };
  const closeLink = (refocus = true) => {
    linkModeRef.current = false;
    setLinkMode(false);
    if (refocus) editor.commands.focus();
  };
  const applyLink = () => {
    const url = normaliseHref(href);
    const chain = editor.chain().focus().extendMarkRange("link");
    if (url) chain.setLink({ href: url }).run();
    else chain.unsetLink().run();
    closeLink(false);
  };

  // Any new selection brings the toolbar back after Escape.
  useEffect(() => {
    const onSel = () => {
      const { from, to } = editor.state.selection;
      setDismissed((d) => (d && d !== `${from}:${to}` ? null : d));
    };
    const onDown = () => setDismissed(null);
    editor.on("selectionUpdate", onSel);
    (editor.view.dom as HTMLElement).addEventListener("mousedown", onDown);
    return () => {
      editor.off("selectionUpdate", onSel);
      (editor.view.dom as HTMLElement).removeEventListener("mousedown", onDown);
    };
  }, [editor]);

  // Keyboard: Escape hides the toolbar for this selection; Ctrl/Cmd+K adds a link.
  useEffect(() => {
    const dom = editor.view.dom as HTMLElement;
    const onKey = (e: KeyboardEvent) => {
      const { from, to, empty } = editor.state.selection;
      if (e.key === "Escape" && !empty) setDismissed(`${from}:${to}`);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (empty) onOpenLinkPanel();
        else {
          setDismissed(null);
          openLink();
        }
      }
    };
    dom.addEventListener("keydown", onKey);
    return () => dom.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, onOpenLinkPanel, s.linkHref]);

  const keep = (e: React.SyntheticEvent) => e.preventDefault(); // don't steal focus / lose the selection
  const c = () => editor.chain().focus();


  return (
    <BubbleMenu
      editor={editor}
      ref={menuRef}
      pluginKey="kkk-bubble"
      updateDelay={0}
      options={{ placement: "top", offset: 8, flip: true, shift: { padding: 8 } }}
      shouldShow={({ editor: e, state, from, to }) => {
        if (linkModeRef.current) return true;
        if (!e.isEditable || state.selection.empty || state.selection instanceof NodeSelection) return false;
        const focused = e.view.hasFocus() || !!menuRef.current?.contains(document.activeElement);
        return focused && state.doc.textBetween(from, to, " ").trim().length > 0;
      }}
      className="z-40"
    >
      <div role="toolbar" aria-label="Format selection" data-bubble-toolbar="" hidden={!linkMode && dismissed === s.range} className="flex items-center gap-0.5 rounded-xl bg-dark p-1 shadow-[0_12px_30px_-10px_rgba(0,0,0,0.5)]">
        {linkMode ? (
          <form
            className="flex items-center gap-1"
            onSubmit={(e) => {
              e.preventDefault();
              applyLink();
            }}
          >
            <label htmlFor="bubble-link" className="sr-only">
              Link URL
            </label>
            <input
              ref={inputRef}
              id="bubble-link"
              type="text"
              inputMode="url"
              value={href}
              onChange={(e) => setHref(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  closeLink();
                }
              }}
              placeholder="Paste a link and press Enter"
              className="h-9 w-[min(60vw,260px)] rounded-lg border-0 bg-white px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
              data-bubble-input
            />
            <button type="submit" aria-label="Apply link" className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-cream hover:bg-white/15">
              <Check size={16} aria-hidden />
            </button>
            <button type="button" aria-label="Cancel" onMouseDown={keep} onClick={() => closeLink()} className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-cream hover:bg-white/15">
              <X size={16} aria-hidden />
            </button>
          </form>
        ) : (
          <>
            <ToolButton label="Bold" Icon={Bold} active={s.bold} run={() => c().toggleBold().run()} shortcut="Ctrl/⌘+B" />
            <ToolButton label="Italic" Icon={Italic} active={s.italic} run={() => c().toggleItalic().run()} shortcut="Ctrl/⌘+I" />
            <ToolButton label="Underline" Icon={Underline} active={s.underline} run={() => c().toggleUnderline().run()} shortcut="Ctrl/⌘+U" />
            <ToolButton label="Link" Icon={Link2} active={s.link} run={openLink} shortcut="Ctrl/⌘+K" />
            {s.link && <ToolButton label="Remove link" Icon={Link2Off} active={false} run={() => c().extendMarkRange("link").unsetLink().run()} />}
            <span aria-hidden className="mx-0.5 h-5 w-px bg-white/20" />
            <ToolButton label="Heading 2" Icon={Heading2} active={s.h2} run={() => c().toggleHeading({ level: 2 }).run()} />
            <ToolButton label="Heading 3" Icon={Heading3} active={s.h3} run={() => c().toggleHeading({ level: 3 }).run()} />
            <ToolButton label="Quote" Icon={Quote} active={s.quote} run={() => c().toggleBlockquote().run()} />
            <ToolButton label="Bullet list" Icon={List} active={s.bullet} run={() => c().toggleBulletList().run()} />
          </>
        )}
      </div>
    </BubbleMenu>
  );
}

function ToolButton({ label, Icon, active, run, shortcut }: { label: string; Icon: typeof Bold; active: boolean; run: () => void; shortcut?: string }) {
  const keep = (e: React.SyntheticEvent) => e.preventDefault();
  return (
    <button
      type="button"
      title={shortcut ? `${label} (${shortcut})` : label}
      aria-label={label}
      aria-pressed={active}
      data-bubble={label.toLowerCase().replace(/\W+/g, "-")}
      onMouseDown={keep}
      onPointerDown={keep}
      onClick={run}
      className={cn("inline-flex h-9 w-9 items-center justify-center rounded-lg transition", active ? "bg-accent text-dark" : "text-cream hover:bg-white/15")}
    >
      <Icon size={16} aria-hidden />
    </button>
  );
}
