"use client";

import { Heart } from "lucide-react";
import { useI18n } from "@/i18n/LanguageProvider";
import { announceSaved, sameItem, toggleSaved, useSaved, type SavedItem } from "@/lib/saved";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";

/**
 * ♡ Save — adds the item to "My Saved" (this device only) and shows a toast.
 * `overlay`: round button on a card photo. `pill`: "♡ Save" button with text.
 */
export function SaveButton({ item, variant = "overlay", className }: { item: Omit<SavedItem, "savedAt">; variant?: "overlay" | "pill"; className?: string }) {
  const { t } = useI18n();
  const saved = useSaved().some((x) => sameItem(x, item));
  const label = saved ? t("saved.removeLabel", { name: item.title }) : t("saved.saveLabel", { name: item.title });
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={variant === "overlay" ? label : undefined}
      title={label}
      data-save-button={`${item.type}:${item.id}`}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        const added = toggleSaved(item);
        if (added) track("save_item", { item_type: item.type, city: item.city, item_id: item.id });
        announceSaved(added, item.title);
      }}
      className={cn(
        "relative z-20 inline-flex items-center justify-center gap-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral focus-visible:ring-offset-2",
        variant === "overlay"
          ? "h-10 w-10 rounded-full bg-surface/95 text-primary shadow-md backdrop-blur hover:scale-105"
          : "min-h-10 rounded-full border border-primary/40 bg-surface px-4 text-[13px] font-semibold text-primary hover:border-primary hover:bg-primary-soft",
        className,
      )}
    >
      <Heart size={variant === "overlay" ? 19 : 16} fill={saved ? "currentColor" : "none"} aria-hidden />
      {variant === "pill" && <span>{saved ? t("saved.saved") : t("saved.save")}</span>}
    </button>
  );
}
