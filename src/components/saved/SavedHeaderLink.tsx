"use client";

import { Heart } from "lucide-react";
import Link from "next/link";
import { useI18n } from "@/i18n/LanguageProvider";
import { useSaved } from "@/lib/saved";
import { cn } from "@/lib/utils";

/** Header ♡ with the number of saved items → /saved. */
export function SavedHeaderLink({ className, variant = "nav" }: { className?: string; variant?: "nav" | "bar" }) {
  const { t } = useI18n();
  const n = useSaved().length;
  return (
    <Link
      href="/saved"
      className={cn(
        "relative inline-flex items-center justify-center rounded-full",
        variant === "nav" ? "h-11 w-11 text-ink hover:bg-primary-soft" : "h-9 gap-1.5 px-2 text-[13px] font-semibold text-cream/90 hover:text-accent",
        className,
      )}
      aria-label={n ? t("saved.headerCount", { n }) : t("saved.title")}
      title={t("saved.title")}
      data-saved-link
    >
      <Heart size={variant === "nav" ? 21 : 16} fill={n ? "currentColor" : "none"} className={n ? (variant === "nav" ? "text-primary" : "text-accent") : undefined} aria-hidden />
      {variant === "bar" && (
        <span aria-hidden>
          {t("saved.title")}
          {n > 0 && <span className="ms-1.5 rounded-full bg-primary px-1.5 py-px text-[11px] text-white" data-saved-count>{n > 99 ? "99+" : n}</span>}
        </span>
      )}
      {variant === "nav" && n > 0 && (
        <span className="absolute end-1 top-1 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1 text-[10.5px] font-bold leading-none text-white" data-saved-count aria-hidden>
          {n > 99 ? "99+" : n}
        </span>
      )}
    </Link>
  );
}
