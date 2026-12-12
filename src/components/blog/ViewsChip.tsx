"use client";

import { Eye } from "lucide-react";
import { useI18n } from "@/i18n/LanguageProvider";

const fmt = new Intl.NumberFormat("en-IN");

/** "37 views" in the visitor's language (v18: shared by the story page and every blog card). */
export function useViewsLabel() {
  const { t } = useI18n();
  return (n: number) => (n === 1 ? t("blog.viewsOne") : t("blog.views", { n: fmt.format(n) }));
}

/** Eye icon + "N views" for blog cards; the number comes from the server with the list. */
export function ViewsChipText({ n }: { n: number }) {
  const label = useViewsLabel();
  return (
    <span className="inline-flex items-center gap-1" data-views-chip>
      <Eye size={13} aria-hidden />
      {label(n)}
    </span>
  );
}
