"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Heart } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useI18n } from "@/i18n/LanguageProvider";
import { SAVED_TOAST_EVENT } from "@/lib/saved";

/** The one toast every ♡ Save button uses ("Saved to My Saved · View"). Mounted in the root layout. */
export function SavedToast() {
  const { t } = useI18n();
  const [msg, setMsg] = useState<{ saved: boolean; title: string; n: number } | null>(null);
  useEffect(() => {
    const on = (e: Event) => setMsg((m) => ({ ...(e as CustomEvent<{ saved: boolean; title: string }>).detail, n: (m?.n ?? 0) + 1 }));
    window.addEventListener(SAVED_TOAST_EVENT, on);
    return () => window.removeEventListener(SAVED_TOAST_EVENT, on);
  }, []);
  useEffect(() => {
    if (!msg) return;
    const id = setTimeout(() => setMsg(null), 4000);
    return () => clearTimeout(id);
  }, [msg]);
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex justify-center px-4 md:bottom-8">
      <AnimatePresence>
        {msg && (
          <motion.div
            key={msg.n}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            className="pointer-events-auto flex items-center gap-3 rounded-full bg-dark py-2.5 ps-5 pe-2.5 text-sm text-cream shadow-lg"
            data-saved-toast
          >
            <Heart size={17} className="shrink-0 text-accent" fill={msg.saved ? "currentColor" : "none"} aria-hidden />
            <span>{msg.saved ? t("saved.toastSaved", { name: msg.title }) : t("saved.toastRemoved", { name: msg.title })}</span>
            <Link href="/saved" className="rounded-full bg-cream/15 px-3 py-1.5 text-[13px] font-semibold text-accent hover:bg-cream/25">
              {t("saved.view")}
            </Link>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
