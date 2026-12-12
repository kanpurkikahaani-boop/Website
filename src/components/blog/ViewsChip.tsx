"use client";

import { Eye } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import { useI18n } from "@/i18n/LanguageProvider";
import { TagChip } from "@/components/ui/TagChip";
import { getViewState, refreshCardViews, serverViewState, subscribeViews } from "@/lib/view-store";

const fmt = new Intl.NumberFormat("en-IN");

/** "37 views" in the visitor's language (v18: shared by the story page and every blog card). */
export function useViewsLabel() {
  const { t } = useI18n();
  return (n: number) => (n === 1 ? t("blog.viewsOne") : t("blog.views", { n: fmt.format(n) }));
}

/**
 * Eye icon + "N views" for blog cards. `n` comes with the (cached) page; with `slug` the card then
 * fetches the live total, so the number is current even when the list page is a few minutes old.
 */
export function ViewsChipText({ n, slug, prefix }: { n: number | null; slug?: string; prefix?: string }) {
  const label = useViewsLabel();
  const live = useSyncExternalStore(subscribeViews, () => (slug ? getViewState(slug) : null), () => (slug ? serverViewState() : null));
  useEffect(() => {
    if (slug) refreshCardViews(slug);
  }, [slug]);
  const count = live?.status === "ok" ? live.views : n;
  if (count == null) return null;
  return (
    <>
      {prefix}
      <span className="inline-flex items-center gap-1" data-views-chip>
        <Eye size={13} aria-hidden />
        {label(count)}
      </span>
    </>
  );
}

/** The views chip as a list item for card chip rows; renders nothing until a number is known. */
export function CardViewsItem({ n, slug }: { n: number | null; slug?: string }) {
  const live = useSyncExternalStore(subscribeViews, () => (slug ? getViewState(slug) : null), () => (slug ? serverViewState() : null));
  if ((live?.status === "ok" ? live.views : n) == null) {
    // Still mount the chip text so it can start the live fetch.
    return <li hidden><ViewsChipText n={n} slug={slug} /></li>;
  }
  return (
    <li>
      <TagChip>
        <ViewsChipText n={n} slug={slug} />
      </TagChip>
    </li>
  );
}

