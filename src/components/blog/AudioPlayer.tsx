"use client";

import { Pause, Play, SkipBack, SkipForward, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n/LanguageProvider";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";

/**
 * "Listen to this blog": reads the post aloud with the browser's own voice (Web Speech API, free)
 * in the visitor's language — Bhojpuri uses a Hindi voice — highlighting and following the
 * paragraph being read. If the post has an MP3 (audio_url), that plays instead.
 * Stops when the visitor leaves the page.
 */
const SPEEDS = [0.75, 1, 1.25, 1.5] as const;
const WPM = 150;
const VOICE_LANG: Record<string, string[]> = { en: ["en-IN", "en-GB", "en-US", "en"], hi: ["hi-IN", "hi"], bho: ["bho", "hi-IN", "hi"], ur: ["ur-IN", "ur-PK", "ur"] };
const FOLLOW_KEY = "kkk-audio-follow";

interface Seg {
  el: HTMLElement;
  text: string;
  chars: number;
}

function segments(): Seg[] {
  const els = document.querySelectorAll<HTMLElement>("[data-blog-title], [data-blog-body] :is(p, h2, h3, h4, li, blockquote, figcaption)");
  const out: Seg[] = [];
  for (const el of els) {
    if (el.closest("li") && el.tagName === "P") continue; // list item paragraphs: read the li once
    const text = (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim();
    if (text.length > 1) out.push({ el, text, chars: text.length });
  }
  return out;
}

function pickVoice(lang: string) {
  const voices = typeof speechSynthesis !== "undefined" ? speechSynthesis.getVoices() : [];
  for (const want of VOICE_LANG[lang] ?? ["en"]) {
    const exact = voices.filter((v) => v.lang.toLowerCase() === want.toLowerCase());
    const prefix = voices.filter((v) => v.lang.toLowerCase().startsWith(want.toLowerCase()));
    const list = exact.length ? exact : prefix;
    // prefer natural/online voices when the browser offers them
    const best = list.find((v) => /natural|neural|google|online/i.test(v.name)) ?? list[0];
    if (best) return best;
  }
  return null;
}

export function AudioPlayer({ audioUrl, wordCount }: { audioUrl?: string | null; wordCount: number }) {
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState<number>(1);
  const [index, setIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [follow, setFollow] = useState(() => {
    try {
      return typeof window === "undefined" || localStorage.getItem(FOLLOW_KEY) !== "0";
    } catch {
      return true;
    }
  });
  const [notice, setNotice] = useState<string | null>(null);
  const segs = useRef<Seg[]>([]);
  const audioRef = useRef<HTMLAudioElement>(null);
  const run = useRef(0); // bumps on every stop, so stale "onend" events are ignored
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;
  const minutes = Math.max(1, Math.round(wordCount / WPM));
  const mp3 = !!audioUrl && lang === "en";

  const clearHighlight = () => document.querySelectorAll(".kkk-reading").forEach((e) => e.classList.remove("kkk-reading"));
  const stopSpeech = useCallback(() => {
    run.current++;
    if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
    clearHighlight();
  }, []);

  const next = useRef<(i: number, r: number) => void>(() => {});
  const speakFrom = useCallback(
    (i: number, r = rate) => {
      stopSpeech();
      const my = run.current;
      const list = segs.current;
      if (i >= list.length) {
        setPlaying(false);
        setIndex(0);
        setProgress(1);
        return;
      }
      const voice = pickVoice(lang);
      if (!voice && lang === "ur") setNotice(t("audio.noUrduVoice"));
      else if (lang === "bho") setNotice(t("audio.bhojpuriHindi"));
      else setNotice(null);
      const seg = list[i];
      const u = new SpeechSynthesisUtterance(seg.text);
      u.rate = r;
      u.lang = voice?.lang ?? (lang === "en" ? "en-IN" : lang === "ur" ? "ur-IN" : "hi-IN");
      if (voice) u.voice = voice;
      u.onstart = () => {
        if (my !== run.current) return;
        clearHighlight();
        seg.el.classList.add("kkk-reading");
        if (follow) seg.el.scrollIntoView({ behavior: "smooth", block: "center" });
      };
      u.onend = () => {
        if (my !== run.current) return;
        const done = list.slice(0, i + 1).reduce((a, s) => a + s.chars, 0);
        setProgress(done / list.reduce((a, s) => a + s.chars, 0));
        setIndex(i + 1);
        next.current(i + 1, r);
      };
      u.onerror = (e) => {
        if (my !== run.current || e.error === "interrupted" || e.error === "canceled") return;
        setPlaying(false);
        setNotice(t("audio.error"));
      };
      setIndex(i);
      setPlaying(true);
      speechSynthesis.speak(u);
    },
    [rate, lang, follow, stopSpeech, t],
  );
  useEffect(() => {
    next.current = speakFrom;
  }, [speakFrom]);

  // stop when leaving the page (and on language change: the text changes)
  useEffect(() => {
    const stop = () => stopSpeech();
    window.addEventListener("pagehide", stop);
    return () => {
      window.removeEventListener("pagehide", stop);
      stopSpeech();
    };
  }, [stopSpeech]);
  useEffect(() => {
    stopSpeech();
    audioRef.current?.pause();
    const id = setTimeout(() => {
      setPlaying(false);
      setIndex(0);
      setProgress(0);
    }, 0);
    return () => clearTimeout(id);
  }, [lang, stopSpeech]);

  useEffect(() => {
    document.documentElement.toggleAttribute("data-audio-open", open);
    return () => document.documentElement.removeAttribute("data-audio-open");
  }, [open]);

  const start = () => {
    setOpen(true);
    track("blog_audio_play", { language: lang, mp3 });
    if (mp3) {
      void audioRef.current?.play();
      return;
    }
    if (!supported) {
      setNotice(t("audio.unsupported"));
      return;
    }
    segs.current = segments();
    // voices load asynchronously in some browsers
    if (!speechSynthesis.getVoices().length) speechSynthesis.addEventListener("voiceschanged", () => speakFrom(index), { once: true });
    speakFrom(index);
  };
  const toggle = () => {
    if (mp3) {
      const a = audioRef.current!;
      if (a.paused) void a.play();
      else a.pause();
      return;
    }
    if (playing) {
      // pause = stop and remember the paragraph (works on every mobile browser)
      stopSpeech();
      setPlaying(false);
    } else {
      if (!segs.current.length) segs.current = segments();
      speakFrom(index);
    }
  };
  const skip = (dir: -1 | 1) => {
    if (mp3) {
      const a = audioRef.current!;
      a.currentTime = Math.max(0, Math.min(a.duration || 0, a.currentTime + dir * 15));
      return;
    }
    if (!segs.current.length) segs.current = segments();
    const to = Math.max(0, Math.min(segs.current.length - 1, index + dir));
    if (playing) speakFrom(to);
    else setIndex(to);
  };
  const changeRate = (r: number) => {
    setRate(r);
    if (mp3 && audioRef.current) audioRef.current.playbackRate = r;
    else if (playing) speakFrom(index, r);
  };
  const seek = (fraction: number) => {
    if (mp3) {
      const a = audioRef.current!;
      if (a.duration) a.currentTime = a.duration * fraction;
      return;
    }
    if (!segs.current.length) segs.current = segments();
    const total = segs.current.reduce((a, s) => a + s.chars, 0);
    let acc = 0;
    let i = 0;
    while (i < segs.current.length - 1 && acc + segs.current[i].chars < fraction * total) acc += segs.current[i++].chars;
    setProgress(acc / total);
    if (playing) speakFrom(i);
    else setIndex(i);
  };
  const close = () => {
    stopSpeech();
    audioRef.current?.pause();
    setPlaying(false);
    setOpen(false);
  };
  const left = Math.max(1, Math.round(minutes * (1 - progress) / rate));

  return (
    <>
      <button
        type="button"
        onClick={open ? toggle : start}
        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-primary/40 bg-surface px-4 text-sm font-semibold text-primary transition hover:border-primary hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral"
        data-listen
      >
        <span aria-hidden>🎧</span> {t("audio.listen")} <span className="font-normal text-muted">· {t("audio.minutes", { n: minutes })}</span>
      </button>
      {audioUrl && (
        <audio
          ref={audioRef}
          src={audioUrl}
          preload="none"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onTimeUpdate={(e) => setProgress(e.currentTarget.duration ? e.currentTarget.currentTime / e.currentTarget.duration : 0)}
          onEnded={() => setPlaying(false)}
          hidden
        />
      )}
      {open && (
        <div role="region" aria-label={t("audio.player")} className="fixed inset-x-0 bottom-0 z-[64] border-t border-border bg-bg/95 px-3 py-2.5 shadow-[0_-12px_30px_-18px_rgba(40,20,10,0.4)] backdrop-blur" data-audio-player>
          <div className="mx-auto flex max-w-[960px] flex-wrap items-center gap-x-3 gap-y-2">
            <button type="button" onClick={() => skip(-1)} aria-label={mp3 ? t("audio.back15") : t("audio.prevPara")} className="inline-flex h-10 w-10 items-center justify-center rounded-full text-ink hover:bg-primary-soft" data-audio-back>
              <SkipBack size={18} aria-hidden />
            </button>
            <button type="button" onClick={toggle} aria-label={playing ? t("audio.pause") : t("audio.play")} className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-primary text-white hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral focus-visible:ring-offset-2" data-audio-toggle data-state={playing ? "playing" : "paused"}>
              {playing ? <Pause size={20} aria-hidden /> : <Play size={20} aria-hidden />}
            </button>
            <button type="button" onClick={() => skip(1)} aria-label={mp3 ? t("audio.fwd15") : t("audio.nextPara")} className="inline-flex h-10 w-10 items-center justify-center rounded-full text-ink hover:bg-primary-soft" data-audio-fwd>
              <SkipForward size={18} aria-hidden />
            </button>
            <div className="order-last flex min-w-0 basis-full items-center gap-2 sm:order-none sm:basis-auto sm:flex-1">
              <input
                type="range"
                min={0}
                max={1000}
                value={Math.round(progress * 1000)}
                onChange={(e) => seek(Number(e.target.value) / 1000)}
                aria-label={t("audio.progress")}
                className="h-1.5 min-w-0 flex-1 accent-[var(--primary)]"
                data-audio-progress
              />
              <span className="shrink-0 text-xs text-muted" data-audio-left>
                {t("audio.left", { n: left })}
              </span>
            </div>
            <label className="flex items-center gap-1 text-xs font-semibold text-ink">
              <span className="sr-only">{t("audio.speed")}</span>
              <select value={rate} onChange={(e) => changeRate(Number(e.target.value))} className="h-9 rounded-full border border-border bg-surface px-2 text-sm" data-audio-speed>
                {SPEEDS.map((s) => (
                  <option key={s} value={s}>
                    {s}×
                  </option>
                ))}
              </select>
            </label>
            {!mp3 && (
              <label className="flex items-center gap-1.5 text-xs text-ink">
                <input
                  type="checkbox"
                  checked={follow}
                  onChange={(e) => {
                    setFollow(e.target.checked);
                    try {
                      localStorage.setItem(FOLLOW_KEY, e.target.checked ? "1" : "0");
                    } catch {
                      /* ignore */
                    }
                  }}
                  className="h-4 w-4 accent-[var(--primary)]"
                  data-audio-follow
                />
                {t("audio.follow")}
              </label>
            )}
            <button type="button" onClick={close} aria-label={t("audio.close")} className={cn("ms-auto inline-flex h-10 w-10 items-center justify-center rounded-full text-ink hover:bg-primary-soft")} data-audio-close>
              <X size={18} aria-hidden />
            </button>
          </div>
          {notice && (
            <p className="mx-auto mt-1 max-w-[960px] text-xs text-primary" role="status" data-audio-notice>
              {notice}
            </p>
          )}
        </div>
      )}
    </>
  );
}
