"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";

const links = [
  { href: "/admin/blogs", label: "Blogs" },
  { href: "/admin/blogs?section=travel", label: "Travel Experiences" },
  { href: "/admin/syndication", label: "Syndication" },
  { href: "/admin/authors", label: "Authors" },
  { href: "/admin/events", label: "Events" },
  { href: "/admin/reviews", label: "Reviews" },
  { href: "/admin/subscribers", label: "Subscribers" },
  { href: "/admin/newsletter", label: "Newsletter" },
  { href: "/admin/translations", label: "Translations" },
  { href: "/admin/news", label: "News" },
  { href: "/admin/settings", label: "Settings" },
];

export function AdminNav() {
  const path = usePathname();
  const travel = useSearchParams().get("section") === "travel";
  return (
    <nav aria-label="Admin" className="flex flex-wrap gap-0.5">
      {links.map((l) => {
        const [base, query] = l.href.split("?");
        // "Blogs" and "Travel Experiences" share /admin/blogs; ?section=travel picks the second.
        const active = (path === base || path.startsWith(`${base}/`)) && (base !== "/admin/blogs" || Boolean(query) === travel);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={cn("rounded-full px-3 py-1 text-[13px] font-medium transition", active ? "bg-cream/15 text-accent" : "text-cream/85 hover:text-accent")}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
