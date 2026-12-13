"use client";

import Link from "next/link";
import { ArrowUpRight, Minus, Send, X } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { KioMascot } from "./KioMascot";
import { useI18n } from "@/i18n/LanguageProvider";
import { loadContent, tx, useContentVersion } from "@/i18n/content";
import { withLang } from "@/i18n/url";
import { track } from "@/lib/analytics";
import type { ChatChip, ChatContext, ChatLink, L as Localised } from "@/lib/chatbot";

/** The bot (matcher + 240 KB knowledge file) is loaded after the page, not in the first bundle. */
type Bot = typeof import("@/lib/chatbot");
let botPromise: Promise<Bot> | null = null;
const loadBot = () => (botPromise ??= import("@/lib/chatbot"));
import { cn } from "@/lib/utils";

interface Msg {
  id: string;
  from: "bot" | "user";
  /** user text, or the bot's reply in all four languages (so switching language re-renders it) */
  text: string | Localised;
  /** English-only text from site data: shown through the content dictionary */
  translate?: boolean;
  link?: ChatLink;
  chips?: ChatChip[];
  at: string;
}
interface Saved {
  messages: Msg[];
  open: boolean;
  ctx?: ChatContext;
}

const KEY = "kkk-chat-v2";
const POPPED = "kkk-chat-popped";
const AUTO_OPEN_MS = 3000;

const read = (): Saved | null => {
  try {
    const v = sessionStorage.getItem(KEY);
    return v ? (JSON.parse(v) as Saved) : null;
  } catch {
    return null;
  }
};
const write = (s: Saved) => {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // storage blocked: the chat still works for this page
  }
};
const uid = () => Math.random().toString(36).slice(2, 10);
const welcome = async (): Promise<Msg> => {
  const w = (await loadBot()).welcome();
  return { id: uid(), from: "bot", text: w.text, chips: w.chips, at: new Date().toISOString() };
};

/**
 * Floating chat (bottom-right on every page). Conversation lives in sessionStorage, so it survives
 * moving between pages and full page loads, and starts fresh on a reload or in a new tab/visit.
 * Opens itself once per session, 3 s after the first page loads.
 */
export function ChatWidget() {
  const { t, lang, setLang } = useI18n();
  useContentVersion();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [open, setOpen] = useState(false);
  const [typing, setTyping] = useState(false);
  const [input, setInput] = useState("");
  const [ready, setReady] = useState(false);
  const [ctx, setCtx] = useState<ChatContext>({});
  const ctxRef = useRef<ChatContext>({});
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (lang !== "en") void loadContent(lang);
  }, [lang]);

  // Restore (or reset on reload), then auto-open once per session.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    const t0 = setTimeout(() => {
      if (nav?.type === "reload") {
        try {
          sessionStorage.removeItem(KEY);
        } catch {
          /* ignore */
        }
      }
      const saved = nav?.type === "reload" ? null : read();
      if (saved?.messages.length) {
        setMessages(saved.messages);
        setOpen(saved.open);
        if (saved.ctx) setCtx(saved.ctx);
      }
      setReady(true);
      let popped = false;
      try {
        // older e2e tests set this so the popup never covers what they click
        popped = sessionStorage.getItem(POPPED) === "1" || localStorage.getItem("kkk-test-no-chat-popup") === "1";
        sessionStorage.setItem(POPPED, "1");
      } catch {
        popped = true;
      }
      if (!popped && !saved?.messages.length) {
        timer = setTimeout(() => {
          void welcome().then((w) => {
            setMessages((m) => (m.length ? m : [w]));
            setOpen(true);
            track("chatbot_open", { auto: true });
          });
        }, AUTO_OPEN_MS);
      }
    }, 0);
    return () => {
      clearTimeout(t0);
      if (timer) clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    ctxRef.current = ctx;
  }, [ctx]);

  useEffect(() => {
    if (ready) write({ messages, open, ctx });
  }, [messages, open, ready, ctx]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, typing, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const send = useCallback((text: string) => {
    const q = text.trim();
    if (!q) return;
    setMessages((m) => [...m, { id: uid(), from: "user", text: q, at: new Date().toISOString() }]);
    setInput("");
    setTyping(true);
    void loadBot().then(({ reply }) => {
      const r = reply(q, ctxRef.current);
      ctxRef.current = { city: r.city ?? ctxRef.current.city, pending: r.pending };
      setCtx(ctxRef.current);
      track("chatbot_question", { match: r.match, city: r.city ?? ctxRef.current.city ?? "", question_length: q.length });
      setTimeout(() => {
        setTyping(false);
        setMessages((m) => [...m, { id: uid(), from: "bot", text: r.text, translate: r.translate, link: r.link, chips: r.chips, at: new Date().toISOString() }]);
      }, 650 + Math.min(900, r.text.en.length * 8));
    });
  }, []);

  const toggle = () => {
    if (open) return setOpen(false);
    track("chatbot_open", { auto: false });
    if (messages.length) return setOpen(true);
    void welcome().then((w) => {
      setMessages((m) => (m.length ? m : [w]));
      setOpen(true);
    });
  };
  const endChat = () => {
    setOpen(false);
    setMessages([]);
    setCtx({});
  };
  /** pick the visitor's language; English-only site text goes through the content dictionary */
  const L = (v: string | Localised, translate = false) => {
    if (typeof v === "string") return tx(lang, v);
    return translate ? tx(lang, v.en) : (v[lang] ?? v.en);
  };
  const time = (iso: string) => new Date(iso).toLocaleTimeString(lang === "en" ? "en-IN" : lang === "ur" ? "ur-IN" : "hi-IN", { hour: "numeric", minute: "2-digit" });

  return (
    <div data-chat>
      {open && (
        <section
          id={panelId}
          role="dialog"
          aria-modal="false"
          aria-label={t("chat.title")}
          data-chat-panel
          className="chat-pop fixed inset-x-0 bottom-0 top-[108px] z-[65] flex flex-col overflow-hidden border-t border-border bg-bg shadow-[0_24px_60px_-20px_rgba(40,20,10,0.55)] sm:inset-x-auto sm:bottom-24 sm:end-5 sm:top-auto sm:h-[min(600px,calc(100vh-150px))] sm:w-[380px] sm:rounded-3xl sm:border"
        >
          <header className="flex items-center gap-3 bg-dark px-4 py-3 text-cream">
            <span className="kio-avatar relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cream">
              <KioMascot size={34} variant="head" title={t("chat.mascotAlt")} />
              <span aria-hidden className="absolute -bottom-0.5 -end-0.5 h-3 w-3 rounded-full border-2 border-dark bg-[#3bb36b]" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-[17px] font-bold leading-tight text-white" data-chat-title>{t("chat.title")}</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label={t("chat.minimise")} className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent" data-chat-minimise>
              <Minus size={18} aria-hidden />
            </button>
            <button type="button" onClick={endChat} aria-label={t("chat.close")} className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent" data-chat-close>
              <X size={18} aria-hidden />
            </button>
          </header>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-3 py-4" aria-live="polite" data-chat-log>
            {messages.map((m) => (
              <div key={m.id} className={cn("flex flex-col", m.from === "user" ? "items-end" : "items-start")} data-chat-msg={m.from}>
                <div className={cn("flex max-w-full items-end gap-1.5", m.from === "user" && "justify-end")}>
                {m.from === "bot" && (
                  <span className="mb-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border bg-cream" data-kio-avatar>
                    <KioMascot size={24} variant="head" />
                  </span>
                )}
                <div className={cn("max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[14.5px] leading-snug", m.from === "user" ? "rounded-ee-md bg-primary text-white" : "rounded-es-md border border-border bg-surface text-ink")}>
                  {m.from === "bot" ? <span data-no-translate>{L(m.text, m.translate)}</span> : <span data-no-translate>{m.text as string}</span>}
                  {m.link && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <ChatLinkButton
                        link={m.link}
                        label={L(m.link.label, m.translate)}
                        lang={lang}
                        onClick={() => {
                          track("chatbot_link_click", { link_url: m.link!.href });
                          if (m.link!.setLang) setLang(m.link!.setLang);
                        }}
                      />
                    </div>
                  )}
                </div>
                </div>
                <span className={cn("mt-0.5 px-1 text-[10.5px] text-muted", m.from === "bot" && "ms-8")}>{time(m.at)}</span>
                {m.chips && m.chips.length > 0 && m.id === messages[messages.length - 1]?.id && (
                  <div className="mt-1.5 ms-8 flex flex-wrap gap-1.5" data-chat-chips>
                    {m.chips.map((c) => (
                      <button key={c.query} type="button" onClick={() => send(c.query)} data-no-translate className="min-h-9 rounded-full border border-primary/40 bg-surface px-3 text-[13px] font-medium text-primary transition hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral">
                        {L(c.label)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {typing && (
              <div className="flex items-center gap-1 rounded-2xl rounded-es-md border border-border bg-surface px-3.5 py-3 text-muted" style={{ width: "fit-content" }} data-chat-typing aria-label={t("chat.typing")}>
                <span className="chat-dot" />
                <span className="chat-dot [animation-delay:.15s]" />
                <span className="chat-dot [animation-delay:.3s]" />
              </div>
            )}
          </div>

          <form
            className="flex items-center gap-2 border-t border-border bg-surface p-3"
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
          >
            <label htmlFor="chat-input" className="sr-only">
              {t("chat.placeholder")}
            </label>
            <input
              ref={inputRef}
              id="chat-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t("chat.placeholder")}
              autoComplete="off"
              maxLength={300}
              className="h-11 min-w-0 flex-1 rounded-full border border-border bg-bg px-4 text-[15px] text-ink placeholder:text-muted/70 focus:border-primary focus:outline-none"
              data-chat-input
            />
            <button type="submit" aria-label={t("chat.send")} disabled={!input.trim()} className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-white hover:bg-primary-hover disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral focus-visible:ring-offset-2">
              <Send size={18} aria-hidden />
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? t("chat.minimise") : t("chat.open")}
        data-chat-button
        className={cn(
          "kio-launcher fixed bottom-5 end-4 z-[66] inline-flex h-16 w-16 items-center justify-center rounded-full border-2 border-primary shadow-[0_12px_30px_-8px_rgba(142,43,30,0.7)] transition hover:scale-105 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-coral/60 sm:end-5",
          open ? "bg-primary text-white hover:bg-primary-hover max-sm:hidden" : "bg-cream",
        )}
      >
        {open ? <X size={24} aria-hidden /> : <KioMascot size={50} />}
        {!open && messages.length > 0 && <span aria-hidden className="absolute end-0.5 top-0.5 h-3.5 w-3.5 rounded-full border-2 border-cream bg-primary" />}
      </button>
    </div>
  );
}

function ChatLinkButton({ link, label, lang, onClick }: { link: ChatLink; label: string; lang: ReturnType<typeof useI18n>["lang"]; onClick: () => void }) {
  const cls = "inline-flex min-h-9 items-center gap-1 rounded-full bg-primary px-3 text-[13px] font-semibold text-white hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral focus-visible:ring-offset-1";
  if (link.setLang) {
    // "show the site in Hindi": switch language in place (and keep it in the URL)
    return (
      <button type="button" onClick={onClick} className={cls} data-chat-link={link.href} data-no-translate>
        🌐 {label}
      </button>
    );
  }
  if (/^https?:\/\//.test(link.href)) {
    return (
      <a href={link.href} target="_blank" rel="noopener noreferrer" onClick={onClick} className={cls} data-chat-link={link.href}>
        {label} <ArrowUpRight size={14} aria-hidden />
      </a>
    );
  }
  return (
    <Link href={withLang(link.href, lang)} onClick={onClick} className={cls} data-chat-link={link.href} data-no-translate>
      👉 {label}
    </Link>
  );
}
