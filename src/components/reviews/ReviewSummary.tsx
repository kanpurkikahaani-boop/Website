"use client";

import { lazy, Suspense, useState } from "react";
import { MessageSquareText } from "lucide-react";
import { useI18n } from "@/i18n/LanguageProvider";
import type { ReviewType } from "@/lib/reviews/shared";
import { cn } from "@/lib/utils";
import { Stars } from "./Stars";
import { useReviewStats } from "./useReviewStats";

// The dialog (list, sort, form) only downloads when someone opens it.
const ReviewsDialog = lazy(() => import("./ReviewsDialog"));

/** Card line: ★★★★☆ 4.3 (12) · Reviews — opens the reviews dialog. */
export function ReviewSummary({ type, id, name, sample, className }: { type: ReviewType; id: string; name: string; sample?: boolean; className?: string }) {
  const { t, locale } = useI18n();
  const stats = useReviewStats(type, id);
  const [open, setOpen] = useState(false);
  const avg = stats?.count ? stats.average.toLocaleString(locale, { maximumFractionDigits: 1, minimumFractionDigits: 1 }) : "";
  return (
    <div className={cn("relative z-10 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]", className)} data-review-summary={`${type}:${id}`}>
      {stats && stats.count > 0 && (
        <span className="inline-flex items-center gap-1.5" data-review-stars>
          <Stars value={stats.average} />
          <span className="font-semibold text-ink">{avg}</span>
          <span className="sr-only">{t("reviews.outOf5", { avg })}</span>
          <span className="text-muted">({t("reviews.count", { n: stats.count })})</span>
        </span>
      )}
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-8 items-center gap-1 rounded-full font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral"
        aria-haspopup="dialog"
        data-review-open
      >
        <MessageSquareText size={14} aria-hidden />
        {stats && stats.count > 0 ? t("reviews.read") : sample ? t("reviews.title") : t("reviews.beFirst")}
        <span className="sr-only">: {name}</span>
      </button>
      {open && (
        <Suspense fallback={null}>
          <ReviewsDialog type={type} id={id} name={name} sample={sample} onClose={() => setOpen(false)} />
        </Suspense>
      )}
    </div>
  );
}
