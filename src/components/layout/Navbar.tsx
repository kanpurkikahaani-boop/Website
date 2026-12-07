"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Menu } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { blogsLink, contactLink, navGroups, groupFor, playlistLink, teamLink, type NavGroup } from "@/data/nav";
import { SpotifyIcon } from "@/components/ui/BrandIcons";
import { cn } from "@/lib/utils";
import { MobileMenu } from "./MobileMenu";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { SavedHeaderLink } from "@/components/saved/SavedHeaderLink";
import { useI18n } from "@/i18n/LanguageProvider";

export function Navbar({ logo }: { logo: React.ReactNode }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const current = groupFor(pathname);
  const [open, setOpen] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const closeMobile = useCallback(() => setMobileOpen(false), []);

  // Close menus on route change
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(null);
    setMobileOpen(false);
  }

  // Outside click + Escape
  useEffect(() => {
    function onDown(e: MouseEvent) {
      if (navRef.current && !navRef.current.contains(e.target as Node)) setOpen(null);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(null);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <>
    <header className="sticky top-9 z-50 border-b border-border/80 bg-bg">
      <div className="container-site flex h-[72px] items-center justify-between gap-4">
        {logo}
        <nav ref={navRef} aria-label="Main" className="hidden xl:block">
          <ul className="flex items-center gap-0.5 whitespace-nowrap">
            <li>
              <Link
                href="/"
                aria-current={pathname === "/" ? "page" : undefined}
                className={cn(
                  "rounded-full px-3.5 py-2 text-[14.5px] font-medium transition-colors",
                  pathname === "/" ? "bg-primary-soft text-primary" : "text-ink hover:text-primary",
                )}
              >
                {t("nav.home")}
              </Link>
            </li>
            {navGroups.map((g) => (
              <NavDropdown
                key={g.label}
                group={g}
                pathname={pathname}
                isCurrent={current?.label === g.label}
                isOpen={open === g.label}
                setOpen={(v) => setOpen((o) => (v ? g.label : o === g.label ? null : o))}
              />
            ))}
            <li>
              <Link
                href={blogsLink.href}
                aria-current={pathname === "/blogs" ? "page" : undefined}
                className={cn(
                  "rounded-full px-3.5 py-2 text-[14.5px] font-medium transition-colors",
                  pathname.startsWith("/blogs") ? "bg-primary-soft text-primary" : "text-ink hover:text-primary",
                )}
              >
                {t(blogsLink.key, undefined, blogsLink.label)}
              </Link>
            </li>
            <li>
              <Link
                href={teamLink.href}
                aria-current={pathname === teamLink.href ? "page" : undefined}
                className={cn(
                  "rounded-full px-3.5 py-2 text-[14.5px] font-medium transition-colors",
                  pathname === teamLink.href ? "bg-primary-soft text-primary" : "text-ink hover:text-primary",
                )}
              >
                {t(teamLink.key, undefined, teamLink.label)}
              </Link>
            </li>
            <li>
              <Link
                href={contactLink.href}
                aria-current={pathname === contactLink.href ? "page" : undefined}
                className={cn(
                  "rounded-full px-3.5 py-2 text-[14.5px] font-medium transition-colors",
                  pathname === contactLink.href ? "bg-primary-soft text-primary" : "text-ink hover:text-primary",
                )}
              >
                {t(contactLink.key, undefined, contactLink.label)}
              </Link>
            </li>
            <li className="relative">
              <Link
                href={playlistLink.href}
                aria-label={t("nav.playlistAria")}
                aria-current={pathname === playlistLink.href ? "page" : undefined}
                className={cn(
                  "peer inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors hover:bg-primary-soft",
                  pathname === playlistLink.href && "bg-primary-soft ring-1 ring-primary/30",
                )}
              >
                <SpotifyIcon size={20} className="text-[#1DB954]" />
              </Link>
              <span
                role="tooltip"
                className="pointer-events-none absolute end-0 top-full z-50 mt-2 whitespace-nowrap rounded-md bg-dark px-2.5 py-1 text-xs font-medium text-cream opacity-0 shadow transition-opacity peer-hover:opacity-100 peer-focus-visible:opacity-100"
              >
                {t("nav.playlist")}
              </span>
            </li>
          </ul>
        </nav>
        <div className="flex items-center gap-1">
        <LanguageSwitcher />
        <SavedHeaderLink className="xl:hidden" />
        <button
          type="button"
          className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-primary-soft xl:hidden"
          aria-label={t("nav.openMenu")}
          aria-expanded={mobileOpen}
          aria-controls="mobile-menu"
          onClick={() => setMobileOpen(true)}
        >
          <Menu size={24} aria-hidden />
        </button>
        </div>
      </div>
    </header>
    {/* Rendered outside <header>: backdrop-filter would otherwise trap position:fixed */}
    <MobileMenu open={mobileOpen} onClose={closeMobile} pathname={pathname} />
    </>
  );
}

function NavDropdown({
  group,
  pathname,
  isCurrent,
  isOpen,
  setOpen,
}: {
  group: NavGroup;
  pathname: string;
  isCurrent: boolean;
  isOpen: boolean;
  setOpen: (v: boolean) => void;
}) {
  const { t } = useI18n();
  const btnRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const id = `nav-${group.id}`;

  const show = useCallback(() => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setOpen(true);
  }, [setOpen]);
  const hide = useCallback(() => {
    closeTimer.current = setTimeout(() => setOpen(false), 120);
  }, [setOpen]);

  function focusItem(i: number) {
    const links = listRef.current?.querySelectorAll<HTMLAnchorElement>("a");
    if (!links?.length) return;
    links[(i + links.length) % links.length].focus();
  }

  function onButtonKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      requestAnimationFrame(() => focusItem(0));
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  function onListKey(e: React.KeyboardEvent) {
    const links = Array.from(listRef.current?.querySelectorAll<HTMLAnchorElement>("a") ?? []);
    const idx = links.indexOf(document.activeElement as HTMLAnchorElement);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      focusItem(idx + 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      focusItem(idx - 1);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      btnRef.current?.focus();
    }
  }

  return (
    <li
      className="relative"
      onMouseEnter={show}
      onMouseLeave={hide}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false);
      }}
    >
      <button
        ref={btnRef}
        type="button"
        aria-expanded={isOpen}
        aria-controls={id}
        onClick={() => setOpen(!isOpen)}
        onKeyDown={onButtonKey}
        className={cn(
          "inline-flex items-center gap-1 rounded-full px-3.5 py-2 text-[14.5px] font-medium transition-colors",
          isCurrent ? "bg-primary-soft text-primary" : isOpen ? "text-primary" : "text-ink hover:text-primary",
        )}
      >
        {t(group.key, undefined, group.label)}
        <ChevronDown
          size={15}
          aria-hidden
          className={cn("transition-transform duration-200", isOpen && "rotate-180")}
        />
      </button>
      <div
        className={cn(
          "absolute start-1/2 top-full z-50 -translate-x-1/2 pt-2 transition duration-150 rtl:translate-x-1/2",
          isOpen ? "visible translate-y-0 opacity-100" : "invisible -translate-y-1 opacity-0",
        )}
      >
        <ul
          ref={listRef}
          id={id}
          onKeyDown={onListKey}
          className="min-w-[240px] rounded-xl border border-border bg-surface p-2 shadow-[0_18px_40px_-16px_rgba(40,20,10,0.25)]"
        >
          {group.items.map((item) => {
            const active = pathname === item.href;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  tabIndex={isOpen ? 0 : -1}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "block rounded-lg px-3.5 py-2.5 text-[14px] transition-colors",
                    active ? "bg-primary-soft font-semibold text-primary" : "text-ink hover:bg-bg-alt hover:text-primary",
                  )}
                >
                  {t(item.key, undefined, item.label)}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </li>
  );
}
