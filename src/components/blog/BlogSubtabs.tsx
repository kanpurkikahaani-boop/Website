"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { T } from "@/i18n/T";
import { useI18n } from "@/i18n/LanguageProvider";
import { cn } from "@/lib/utils";

/** Subtabs inside the Blogs tab: Stories (/blogs) and Travel Experiences (/blogs/travel-experiences). */
export const BLOG_SUBTABS = [
  { href: "/blogs", key: "nav.blogsAll", label: "Stories" },
  { href: "/blogs/travel-experiences", key: "nav.travelExperiences", label: "Travel Experiences" },
] as const;

export function BlogSubtabs() {
  const pathname = usePathname();
  const { t } = useI18n();
  return (
    <div className="container-site pt-6">
      <nav aria-label={t("blog.sections", undefined, "Blog sections")} data-blog-subtabs className="flex flex-wrap gap-2">
        {BLOG_SUBTABS.map((s) => {
          const active = pathname === s.href;
          return (
            <Link
              key={s.href}
              href={s.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "rounded-full border px-4 py-2 text-sm font-semibold transition-colors",
                active ? "border-primary bg-primary text-white" : "border-border bg-surface text-ink hover:border-primary/50 hover:text-primary",
              )}
            >
              <T k={s.key} fallback={s.label} />
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
