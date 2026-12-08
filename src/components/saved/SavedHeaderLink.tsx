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
        // display comes from the caller for the top bar (`hidden xl:inline-flex`), else the two would clash
        "relative items-center justify-center rounded-full",
        variant === "nav" ? "inline-flex h-11 w-11 text-ink hover:bg-primary-soft" : "h-8 w-8 text-cream transition-colors hover:text-accent",
        className,
      )}
      aria-label={n ? t("saved.headerCount", { n }) : t("saved.title")}
      title={t("saved.title")}
      data-saved-link
    >
      <Heart size={variant === "nav" ? 21 : 18} fill={n ? "currentColor" : "none"} className={n ? (variant === "nav" ? "text-primary" : "text-accent") : undefined} aria-hidden />
      {/* Top bar: icon only, like the social icons beside it (the name is in the label and tooltip) */}
      {variant === "bar" && n > 0 && (
        <span className="absolute -end-1 -top-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold leading-none text-white" data-saved-count aria-hidden>
          {n > 99 ? "99+" : n}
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
