"use client";

import {
  AirVent, ArrowUpRight, BadgePercent, BedDouble, CalendarDays, Car, ChevronDown, ChevronLeft, ChevronRight, Coffee, CookingPot, Dumbbell, Eye, Minus,
  Plane, Plus, Search as SearchIcon, Shirt, SlidersHorizontal, Sparkles, Star, TrainFront, TramFront, Users, UtensilsCrossed, Waves, Wifi, X, Bus, Baby,
} from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ImageWithFallback } from "@/components/ui/ImageWithFallback";
import { GoogleLinks } from "@/components/GoogleLinks";
import { SaveButton } from "@/components/saved/SaveButton";
import { ReviewSummary } from "@/components/reviews/ReviewSummary";
import { stayHref } from "@/lib/item-links";
import { amenityLabels, citiesWithMetro, currentOffers, stayTypes, type CurrentOffer } from "@/data/stays";
import type { Stay, StayType } from "@/data/types";
import { useI18n } from "@/i18n/LanguageProvider";
import { track } from "@/lib/analytics";
import { stayLinks } from "@/lib/googleQueries";
import { metro, stationHref } from "@/lib/metro";
import {
  BUDGETS, CITY_NAMES, DEFAULT_SEARCH, PRICE_CAP, STAY_CITIES, addDays, bookingLinks, filterStays, nightsBetween, offerActive, parseSearch,
  searchToQuery, todayIST, validDates, type Search, type Sort,
} from "@/lib/stays-search";
import { cn } from "@/lib/utils";

const noop = () => () => {};
const useToday = () => useSyncExternalStore(noop, () => todayIST(), () => todayIST());
const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

const AMENITY_ICONS: Record<string, typeof Wifi> = {
  wifi: Wifi, ac: AirVent, parking: Car, breakfast: Coffee, pool: Waves, gym: Dumbbell, restaurant: UtensilsCrossed, spa: Sparkles,
  kitchen: CookingPot, laundry: Shirt, "river-view": Eye, family: Baby, shuttle: Bus,
};

/** Booking.com-style accommodation search over the sample stays in src/data/stays.json. */
export function StaySearch({ stays }: { stays: Stay[] }) {
  return (
    <Suspense fallback={<View stays={stays} q={DEFAULT_SEARCH} />}>
      <WithUrl stays={stays} />
    </Suspense>
  );
}

function WithUrl({ stays }: { stays: Stay[] }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const q = useMemo(() => parseSearch(new URLSearchParams(params.toString()), stayTypes), [params]);
  const set = useCallback(
    (patch: Partial<Search>, mode: "replace" | "push" = "replace") => {
      const next = { ...q, ...patch };
      const url = `${pathname}?${searchToQuery(next)}`;
      if (mode === "push") router.push(url, { scroll: false });
      else router.replace(url, { scroll: false });
    },
    [q, pathname, router],
  );
  return <View stays={stays} q={q} set={set} />;
}

type Setter = (patch: Partial<Search>, mode?: "replace" | "push") => void;

function View({ stays, q, set = () => {} }: { stays: Stay[]; q: Search; set?: Setter }) {
  const { t } = useI18n();
  const today = useToday();
  const results = filterStays(stays, q, today);
  const nights = validDates(q.checkin, q.checkout, today) ? nightsBetween(q.checkin!, q.checkout!) : 0;
  const [drawer, setDrawer] = useState(false);
  const resultsRef = useRef<HTMLDivElement>(null);
  const city = CITY_NAMES[q.city];

  return (
    <div>
      <OffersStrip today={today} />
      <SearchBar
        q={q}
        set={set}
        today={today}
        nights={nights}
        onSearch={() => {
          set({}, "push");
          track("stay_search", { city: q.city, nights });
          resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        }}
      />

      <MobileSummary q={q} nights={nights} onFilters={() => setDrawer(true)} />
      <div ref={resultsRef} className="mt-6 grid scroll-mt-[180px] gap-8 md:scroll-mt-[330px] lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="hidden lg:block" aria-label={t("stays.filters.title")}>
          <div className="rounded-2xl border border-border bg-surface p-5">
            <Filters q={q} set={set} />
          </div>
        </aside>

        <div className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold text-ink md:text-2xl" aria-live="polite" data-stays-count={results.length}>
              {t(results.length === 1 ? "stays.found_one" : "stays.found_other", { count: results.length, city: t(`cities.${q.city}`, undefined, city) })}
              {nights > 0 && <span className="ms-2 text-base font-medium text-muted">· {t(nights === 1 ? "stays.nights_one" : "stays.nights_other", { count: nights })}</span>}
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDrawer(true)}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-surface px-4 text-sm font-semibold text-ink lg:hidden"
                data-open-filters
              >
                <SlidersHorizontal size={16} aria-hidden /> {t("stays.filters.title")}
              </button>
              <label className="flex items-center gap-2 text-sm font-semibold text-ink">
                <span className="hidden sm:inline">{t("stays.sort.label")}</span>
                <span className="relative">
                  <select
                    value={q.sort}
                    onChange={(e) => set({ sort: e.target.value as Sort })}
                    aria-label={t("stays.sort.label")}
                    className="h-11 appearance-none rounded-full border border-border bg-surface ps-4 pe-9 text-sm font-medium text-ink focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-coral"
                    data-sort
                  >
                    {(["recommended", "price-asc", "price-desc", "rating"] as Sort[]).map((s) => (
                      <option key={s} value={s}>
                        {t(`stays.sort.${s}`)}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={16} aria-hidden className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-muted" />
                </span>
              </label>
            </div>
          </div>

          {results.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-border bg-surface px-6 py-12 text-center" data-stays-empty>
              <BedDouble size={34} className="mx-auto text-accent" aria-hidden />
              <p className="mt-3 font-display text-2xl font-semibold text-primary">{t("stays.empty.title")}</p>
              <p className="mx-auto mt-2 max-w-md text-sm text-muted">{t("stays.empty.body")}</p>
              <button
                type="button"
                onClick={() => set({ ...DEFAULT_SEARCH, city: q.city, checkin: q.checkin, checkout: q.checkout, adults: q.adults, children: q.children, rooms: q.rooms })}
                className="mt-5 inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral focus-visible:ring-offset-2"
              >
                {t("stays.filters.clear")}
              </button>
            </div>
          ) : (
            <ul className="space-y-5" data-stays-list>
              {results.map((s) => (
                <li key={s.id}>
                  <StayCard stay={s} q={q} nights={nights} today={today} />
                </li>
              ))}
            </ul>
          )}
          <p className="mt-6 text-xs text-muted">{t("stays.sampleNote")}</p>
        </div>
      </div>

      <FilterDrawer open={drawer} onClose={() => setDrawer(false)} count={results.length}>
        <Filters q={q} set={set} />
      </FilterDrawer>
    </div>
  );
}

/** Phones: the full search bar scrolls away; this slim bar stays under the header with the current search. */
function MobileSummary({ q, nights, onFilters }: { q: Search; nights: number; onFilters: () => void }) {
  const { t, locale } = useI18n();
  const fmt = (d: string) => new Date(`${d}T12:00:00+05:30`).toLocaleDateString(locale, { day: "numeric", month: "short" });
  return (
    <div className="sticky top-[108px] z-30 -mx-4 mt-3 flex items-center gap-2 border-b border-border bg-bg px-4 py-2 md:hidden" data-mobile-summary>
      <button
        type="button"
        onClick={() => document.querySelector("[data-stay-search]")?.scrollIntoView({ behavior: "smooth", block: "center" })}
        className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-full border border-border bg-surface px-3 text-start text-[13px] font-semibold text-ink"
      >
        <SearchIcon size={15} className="shrink-0 text-accent" aria-hidden />
        <span className="truncate">
          {t(`cities.${q.city}`, undefined, CITY_NAMES[q.city])}
          {q.checkin && q.checkout ? ` · ${fmt(q.checkin)}–${fmt(q.checkout)}` : ""}
          {nights > 0 ? ` · ${t(nights === 1 ? "stays.nights_one" : "stays.nights_other", { count: nights })}` : ""}
        </span>
      </button>
      <button type="button" onClick={onFilters} aria-label={t("stays.filters.title")} className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-ink">
        <SlidersHorizontal size={17} aria-hidden />
      </button>
    </div>
  );
}

// ───────────────────────── offers strip ─────────────────────────
function OffersStrip({ today }: { today: string }) {
  const { t, locale } = useI18n();
  const live = currentOffers.filter((o) => offerActive(o, today));
  if (!live.length) return null;
  return (
    <section id="offers" aria-labelledby="offers-title" className="mb-6 scroll-mt-32" data-offers-strip>
      <div className="mb-3 flex items-end justify-between gap-3">
        <h2 id="offers-title" className="flex items-center gap-2 text-lg font-bold text-ink">
          <BadgePercent size={20} className="text-accent" aria-hidden /> {t("stays.offers.title")}
        </h2>
      </div>
      <ul className="scrollbar-none relative -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {live.map((o: CurrentOffer) => (
          <li key={o.id} className="flex w-[260px] shrink-0 snap-start flex-col rounded-2xl border border-border bg-surface p-4" data-offer={o.id}>
            <span className="self-start rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-bold text-accent-ink">{o.partner}</span>
            <p className="mt-2 font-semibold leading-snug text-ink">{o.title}</p>
            <p className="mt-1 text-[13px] leading-relaxed text-muted">{o.details}</p>
            <p className="mt-2 text-[11.5px] text-muted">{t("stays.offers.validTill", { date: new Date(`${o.validTill}T12:00:00+05:30`).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" }) })}</p>
            <a href={o.url} target="_blank" rel="noopener noreferrer" onClick={() => track("booking_partner_click", { partner: o.partner.toLowerCase(), city: "", offer: o.id })} className="mt-auto inline-flex items-center gap-1 pt-3 text-sm font-semibold text-primary hover:text-primary-hover">
              {t("stays.offers.view")} <ArrowUpRight size={15} aria-hidden />
              <span className="sr-only"> — {o.partner} ({t("common.newTab")})</span>
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted">{t("stays.offers.note")}</p>
    </section>
  );
}

// ───────────────────────── search bar ─────────────────────────
function SearchBar({ q, set, today, nights, onSearch }: { q: Search; set: Setter; today: string; nights: number; onSearch: () => void }) {
  const { t } = useI18n();
  return (
    <div className="z-30 -mx-4 border-y border-border bg-bg px-4 py-3 shadow-[0_8px_20px_-16px_rgba(40,20,10,0.5)] sm:mx-0 sm:rounded-2xl sm:border md:sticky md:top-[108px]" data-stay-search>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSearch();
        }}
        className="grid grid-cols-[minmax(0,1fr)] gap-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_minmax(0,1.1fr)_auto] md:items-stretch"
        aria-label={t("stays.search.label")}
      >
        <label className="relative flex min-h-12 items-center rounded-xl border border-border bg-surface ps-3 focus-within:border-primary">
          <span className="sr-only">{t("stays.search.city")}</span>
          <BedDouble size={18} className="shrink-0 text-accent" aria-hidden />
          <select
            value={q.city}
            onChange={(e) => set({ city: e.target.value as Search["city"] })}
            className="h-12 w-full appearance-none bg-transparent ps-2 pe-8 text-[15px] font-semibold text-ink focus:outline-none"
            data-city-select
          >
            {STAY_CITIES.map((c) => (
              <option key={c} value={c}>
                {t(`cities.${c}`, undefined, CITY_NAMES[c])}
              </option>
            ))}
          </select>
          <ChevronDown size={16} aria-hidden className="pointer-events-none absolute end-3 text-muted" />
        </label>
        <DateRange q={q} set={set} today={today} nights={nights} />
        <GuestsPicker q={q} set={set} />
        <button type="submit" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-6 text-[15px] font-semibold text-white hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral focus-visible:ring-offset-2" data-search-button>
          <SearchIcon size={18} aria-hidden /> {t("stays.search.button")}
        </button>
      </form>
      <div className="mt-2 grid grid-cols-[minmax(0,1fr)] gap-2 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <TypeChips q={q} set={set} />
        <Budget q={q} set={set} />
      </div>
    </div>
  );
}

function TypeChips({ q, set }: { q: Search; set: Setter }) {
  const { t } = useI18n();
  const toggle = (ty: StayType) => set({ types: q.types.includes(ty) ? q.types.filter((x) => x !== ty) : [...q.types, ty] });
  return (
    <div role="group" aria-label={t("stays.search.type")} className="scrollbar-none -my-1 flex gap-1.5 overflow-x-auto py-1 lg:flex-wrap lg:overflow-visible" data-type-chips>
      {stayTypes.map((ty) => {
        const on = q.types.includes(ty);
        return (
          <button
            key={ty}
            type="button"
            aria-pressed={on}
            onClick={() => toggle(ty)}
            data-type={ty}
            className={cn(
              "min-h-9 shrink-0 whitespace-nowrap rounded-full border px-3 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral",
              on ? "border-primary bg-primary text-white" : "border-border bg-surface text-ink hover:border-primary/50",
            )}
          >
            {t(`stays.types.${ty}`, undefined, ty)}
          </button>
        );
      })}
    </div>
  );
}

function Budget({ q, set }: { q: Search; set: Setter }) {
  const { t } = useI18n();
  const id = useId();
  const STEP = 500;
  const pct = (v: number) => (v / PRICE_CAP) * 100;
  const maxLabel = q.max >= PRICE_CAP ? `${inr(PRICE_CAP)}+` : inr(q.max);
  return (
    <div className="rounded-xl border border-border bg-surface px-3 py-2" data-budget>
      <div className="flex items-center justify-between gap-2 text-[13px]">
        <span id={id} className="font-semibold text-ink">
          {t("stays.search.budget")}
        </span>
        <span className="font-semibold text-primary" data-budget-label>
          {inr(q.min)} – {maxLabel}
        </span>
      </div>
      <div className="relative mt-1 h-6" dir="ltr">
        <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-border" />
        <div className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-primary" style={{ left: `${pct(q.min)}%`, right: `${100 - pct(q.max)}%` }} />
        <input
          type="range"
          min={0}
          max={PRICE_CAP}
          step={STEP}
          value={q.min}
          aria-label={t("stays.search.minPrice")}
          onChange={(e) => set({ min: Math.min(Number(e.target.value), q.max - STEP) })}
          className="range-thumb absolute inset-0 w-full"
          data-min
        />
        <input
          type="range"
          min={0}
          max={PRICE_CAP}
          step={STEP}
          value={q.max}
          aria-label={t("stays.search.maxPrice")}
          onChange={(e) => set({ max: Math.max(Number(e.target.value), q.min + STEP) })}
          className="range-thumb absolute inset-0 w-full"
          data-max
        />
      </div>
      <div className="scrollbar-none mt-1 flex gap-1.5 overflow-x-auto" role="group" aria-labelledby={id}>
        {BUDGETS.map((b) => {
          const on = q.min === b.min && q.max === b.max;
          return (
            <button
              key={b.id}
              type="button"
              aria-pressed={on}
              onClick={() => set(on ? { min: 0, max: PRICE_CAP } : { min: b.min, max: b.max })}
              data-budget-quick={b.id}
              className={cn(
                "min-h-8 shrink-0 whitespace-nowrap rounded-full border px-2.5 text-[12px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral",
                on ? "border-primary bg-primary-soft text-primary" : "border-border text-ink hover:border-primary/50",
              )}
            >
              {t(`stays.budgets.${b.id}`, undefined, b.label)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Popover that closes on outside click and Escape. */
function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open]);
  return { open, setOpen, ref };
}

function DateRange({ q, set, today, nights }: { q: Search; set: Setter; today: string; nights: number }) {
  const { t, locale } = useI18n();
  const { open, setOpen, ref } = usePopover();
  const panelId = useId();
  const fmt = (d: string) => new Date(`${d}T12:00:00+05:30`).toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  const label = q.checkin ? `${fmt(q.checkin)} → ${q.checkout ? fmt(q.checkout) : "…"}` : t("stays.search.addDates");
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-12 w-full items-center gap-2 rounded-xl border border-border bg-surface px-3 text-start text-[14px] font-semibold text-ink hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral"
        data-dates-button
      >
        <CalendarDays size={18} className="shrink-0 text-accent" aria-hidden />
        <span className="min-w-0 flex-1 truncate">
          <span className="sr-only">{t("stays.search.dates")}: </span>
          {label}
        </span>
        {nights > 0 && (
          <span className="shrink-0 rounded-full bg-primary-soft px-2 py-0.5 text-[12px] text-primary" data-nights>
            {t(nights === 1 ? "stays.nights_one" : "stays.nights_other", { count: nights })}
          </span>
        )}
      </button>
      {open && (
        <div id={panelId} className="absolute start-0 top-full z-40 mt-2 w-[min(calc(100vw-2rem),640px)] rounded-2xl border border-border bg-surface p-4 shadow-[0_24px_60px_-20px_rgba(40,20,10,0.45)]" data-calendar>
          <Calendar
            checkin={q.checkin}
            checkout={q.checkout}
            today={today}
            onChange={(checkin, checkout) => {
              set({ checkin, checkout });
              if (checkin && checkout) setOpen(false);
            }}
          />
          <div className="mt-3 flex items-center justify-between gap-3 border-t border-border pt-3 text-sm">
            <span className="text-muted">{q.checkin && !q.checkout ? t("stays.search.pickCheckout") : t("stays.search.pickCheckin")}</span>
            {q.checkin && (
              <button type="button" onClick={() => set({ checkin: null, checkout: null })} className="font-semibold text-primary hover:underline">
                {t("stays.search.clearDates")}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** Two-month range calendar (one month on phones). Past days are disabled; check-out must be after check-in. */
function Calendar({ checkin, checkout, today, onChange }: { checkin: string | null; checkout: string | null; today: string; onChange: (a: string | null, b: string | null) => void }) {
  const { t, locale } = useI18n();
  const [month, setMonth] = useState(() => (checkin ?? today).slice(0, 7));
  const [hover, setHover] = useState<string | null>(null);
  const shift = (m: string, n: number) => {
    const d = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1 + n, 1));
    return d.toISOString().slice(0, 7);
  };
  const pick = (d: string) => {
    if (!checkin || checkout || d <= checkin) onChange(d, null);
    else onChange(checkin, d);
  };
  const end = checkout ?? (checkin && hover && hover > checkin ? hover : null);
  const canPrev = month > today.slice(0, 7);
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <button type="button" disabled={!canPrev} onClick={() => setMonth(shift(month, -1))} aria-label={t("stays.search.prevMonth")} className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-primary-soft disabled:opacity-30">
          <ChevronLeft size={18} aria-hidden />
        </button>
        <button type="button" onClick={() => setMonth(shift(month, 1))} aria-label={t("stays.search.nextMonth")} className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-primary-soft" data-next-month>
          <ChevronRight size={18} aria-hidden />
        </button>
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        {[month, shift(month, 1)].map((m, i) => (
          <Month key={m} month={m} className={i === 1 ? "hidden md:block" : ""} locale={locale} today={today} checkin={checkin} end={end} onPick={pick} onHover={setHover} />
        ))}
      </div>
    </div>
  );
}

function Month({ month, className, locale, today, checkin, end, onPick, onHover }: { month: string; className?: string; locale: string; today: string; checkin: string | null; end: string | null; onPick: (d: string) => void; onHover: (d: string | null) => void }) {
  const first = `${month}-01`;
  const startDow = (new Date(`${first}T12:00:00Z`).getUTCDay() + 6) % 7; // Monday first
  const days = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7), 0)).getUTCDate();
  const title = new Date(`${first}T12:00:00Z`).toLocaleDateString(locale, { month: "long", year: "numeric", timeZone: "UTC" });
  const weekdays = Array.from({ length: 7 }, (_, i) => new Date(Date.UTC(2024, 0, 1 + i)).toLocaleDateString(locale, { weekday: "narrow", timeZone: "UTC" }));
  return (
    <div className={className} data-month={month}>
      <p className="mb-2 text-center font-semibold text-ink">{title}</p>
      <div className="grid grid-cols-7 text-center text-[11px] font-bold text-muted" aria-hidden>
        {weekdays.map((w, i) => (
          <span key={i} className="py-1">
            {w}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-y-1" onMouseLeave={() => onHover(null)}>
        {Array.from({ length: startDow }, (_, i) => (
          <span key={`e${i}`} />
        ))}
        {Array.from({ length: days }, (_, i) => {
          const d = addDays(first, i);
          const past = d < today;
          const isStart = d === checkin;
          const isEnd = d === end;
          const inside = checkin && end && d > checkin && d < end;
          return (
            <button
              key={d}
              type="button"
              disabled={past}
              onClick={() => onPick(d)}
              onMouseEnter={() => onHover(d)}
              aria-label={new Date(`${d}T12:00:00Z`).toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}
              aria-pressed={isStart || isEnd}
              data-day={d}
              className={cn(
                "mx-auto flex h-10 w-full items-center justify-center text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral",
                past && "cursor-not-allowed text-muted/40 line-through",
                !past && !isStart && !isEnd && !inside && "rounded-full text-ink hover:bg-primary-soft",
                inside && "bg-primary-soft text-primary",
                (isStart || isEnd) && "rounded-full bg-primary font-bold text-white",
              )}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function GuestsPicker({ q, set }: { q: Search; set: Setter }) {
  const { t } = useI18n();
  const { open, setOpen, ref } = usePopover();
  const panelId = useId();
  const row = (key: "adults" | "children" | "rooms", min: number, max: number) => (
    <div className="flex items-center justify-between gap-4 py-2" data-guests-row={key}>
      <span className="text-sm font-semibold text-ink">{t(`stays.search.${key}`)}</span>
      <span className="flex items-center gap-3">
        <button type="button" disabled={q[key] <= min} onClick={() => set({ [key]: q[key] - 1 })} aria-label={t("stays.search.less", { what: t(`stays.search.${key}`) })} className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border text-primary disabled:opacity-30">
          <Minus size={16} aria-hidden />
        </button>
        <span className="w-5 text-center font-semibold" aria-live="polite">
          {q[key]}
        </span>
        <button type="button" disabled={q[key] >= max} onClick={() => set({ [key]: q[key] + 1 })} aria-label={t("stays.search.more", { what: t(`stays.search.${key}`) })} className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border text-primary disabled:opacity-30">
          <Plus size={16} aria-hidden />
        </button>
      </span>
    </div>
  );
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-12 w-full items-center gap-2 rounded-xl border border-border bg-surface px-3 text-start text-[14px] font-semibold text-ink hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral"
        data-guests-button
      >
        <Users size={18} className="shrink-0 text-accent" aria-hidden />
        <span className="truncate">{t("stays.search.guestsSummary", { adults: q.adults, children: q.children, rooms: q.rooms })}</span>
      </button>
      {open && (
        <div id={panelId} className="absolute end-0 top-full z-40 mt-2 w-[min(calc(100vw-2rem),300px)] rounded-2xl border border-border bg-surface p-4 shadow-[0_24px_60px_-20px_rgba(40,20,10,0.45)]">
          {row("adults", 1, 16)}
          {row("children", 0, 10)}
          {row("rooms", 1, 8)}
          <button type="button" onClick={() => setOpen(false)} className="mt-2 w-full rounded-full bg-primary py-2.5 text-sm font-semibold text-white">
            {t("stays.search.done")}
          </button>
        </div>
      )}
    </div>
  );
}

// ───────────────────────── filters ─────────────────────────
function Filters({ q, set }: { q: Search; set: Setter }) {
  const { t } = useI18n();
  const group = (title: string, children: React.ReactNode) => (
    <fieldset className="border-b border-border py-4 first:pt-0 last:border-0 last:pb-0">
      <legend className="mb-2 text-sm font-bold text-ink">{title}</legend>
      {children}
    </fieldset>
  );
  const radio = <T extends number>(name: string, value: T, options: { v: T; label: string }[], onPick: (v: T) => void) => (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <label key={o.v} className={cn("cursor-pointer rounded-full border px-3 py-1.5 text-[13px] font-medium has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-coral", value === o.v ? "border-primary bg-primary text-white" : "border-border bg-surface text-ink hover:border-primary/50")}>
          <input type="radio" name={name} className="sr-only" checked={value === o.v} onChange={() => onPick(o.v)} data-filter={`${name}-${o.v}`} />
          {o.label}
        </label>
      ))}
    </div>
  );
  const check = (key: "freeCancellation" | "breakfast" | "payAtProperty", label: string) => (
    <label className="flex min-h-10 cursor-pointer items-center gap-3 text-sm text-ink">
      <input type="checkbox" checked={q[key]} onChange={(e) => set({ [key]: e.target.checked })} className="h-5 w-5 accent-[var(--primary)]" data-filter={key} />
      {label}
    </label>
  );
  const nameId = useId();
  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <p className="font-display text-lg font-bold text-primary">{t("stays.filters.title")}</p>
        <button type="button" onClick={() => set({ stars: 0, score: 0, freeCancellation: false, breakfast: false, payAtProperty: false, maxDistance: 0 })} className="text-sm font-semibold text-primary hover:underline">
          {t("stays.filters.reset")}
        </button>
      </div>
      {group(t("stays.filters.stars"), radio(`stars${nameId}`, q.stars, [{ v: 0, label: t("stays.filters.any") }, { v: 3, label: "3★+" }, { v: 4, label: "4★+" }, { v: 5, label: "5★" }], (v) => set({ stars: v })))}
      {group(t("stays.filters.score"), radio(`score${nameId}`, q.score, [{ v: 0, label: t("stays.filters.any") }, { v: 7, label: "7+" }, { v: 8, label: "8+" }, { v: 9, label: "9+" }], (v) => set({ score: v })))}
      {group(
        t("stays.filters.more"),
        <>
          {check("freeCancellation", t("stays.filters.freeCancellation"))}
          {check("breakfast", t("stays.filters.breakfast"))}
          {check("payAtProperty", t("stays.filters.payAtProperty"))}
        </>,
      )}
      {group(t("stays.filters.distance"), radio(`dist${nameId}`, q.maxDistance, [{ v: 0, label: t("stays.filters.any") }, { v: 2, label: "< 2 km" }, { v: 5, label: "< 5 km" }, { v: 10, label: "< 10 km" }], (v) => set({ maxDistance: v })))}
    </div>
  );
}

function FilterDrawer({ open, onClose, count, children }: { open: boolean; onClose: () => void; count: number; children: React.ReactNode }) {
  const { t } = useI18n();
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", key);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", key);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] lg:hidden" data-filter-drawer>
      <div className="absolute inset-0 bg-dark/50" onClick={onClose} aria-hidden />
      <div role="dialog" aria-modal="true" aria-label={t("stays.filters.title")} className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-3xl bg-bg p-5 shadow-2xl">
        <div className="mb-2 flex justify-end">
          <button type="button" onClick={onClose} aria-label={t("common.close")} className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-primary-soft">
            <X size={20} aria-hidden />
          </button>
        </div>
        {children}
        <button type="button" onClick={onClose} className="sticky bottom-0 mt-5 w-full rounded-full bg-primary py-3 text-sm font-semibold text-white" data-drawer-apply>
          {t(count === 1 ? "stays.filters.show_one" : "stays.filters.show_other", { count })}
        </button>
      </div>
    </div>
  );
}

// ───────────────────────── result card ─────────────────────────
function StayCard({ stay: s, q, nights, today }: { stay: Stay; q: Search; nights: number; today: string }) {
  const { t } = useI18n();
  const links = bookingLinks(s, q, today);
  const offer = offerActive(s.offer, today) ? s.offer : null;
  const hasMetro = citiesWithMetro.includes(s.city);
  const total = nights > 0 ? s.pricePerNight * nights * q.rooms : 0;
  const scoreWord = s.guestRating >= 9 ? "superb" : s.guestRating >= 8 ? "veryGood" : s.guestRating >= 7 ? "good" : "pleasant";
  return (
    <article className="grid overflow-hidden rounded-2xl border border-border bg-surface transition hover:shadow-[0_14px_34px_-18px_rgba(60,30,20,0.35)] md:grid-cols-[260px_1fr]" id={s.id} data-stay={s.id} data-type={s.type} data-price={s.pricePerNight}>
      <div className="relative">
        <Gallery stay={s} />
        <SaveButton item={{ type: "stay", id: s.id, title: s.name, city: s.city, href: stayHref(s.city, s.id), image: s.photos[0] }} className="absolute end-3 top-3" />
      </div>
      <div className="grid min-w-0 gap-4 p-4 sm:p-5 xl:grid-cols-[1fr_210px]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-bold text-primary" data-type-badge>
              {t(`stays.types.${s.type}`, undefined, s.type)}
            </span>
            <span className="inline-flex items-center gap-0.5 text-accent" aria-label={t("stays.card.stars", { n: s.starRating })}>
              {Array.from({ length: s.starRating }, (_, i) => (
                <Star key={i} size={13} fill="currentColor" aria-hidden />
              ))}
            </span>
            {offer && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#1f7a4d] px-2.5 py-0.5 text-[11px] font-bold text-white" data-offer-tag>
                <BadgePercent size={13} aria-hidden /> {t("stays.card.offer")}
              </span>
            )}
            <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[10.5px] font-bold text-accent-ink">{t("stays.card.sample")}</span>
          </div>
          <h3 className="mt-2 text-xl font-semibold leading-snug text-ink">{s.name}</h3>
          <p className="text-sm font-medium text-ink/80">
            {s.area}, {t(`cities.${s.city}`, undefined, CITY_NAMES[s.city])} · {t("stays.card.fromCentre", { km: s.distanceFromCentreKm })}
          </p>
          <ReviewSummary type="stay" id={s.id} name={s.name} sample={s.sample} className="mt-1" />
          <p className="mt-2 text-sm">{s.description}</p>
          {offer && <p className="mt-2 text-[13px] font-semibold text-[#1f7a4d]">{offer.text}</p>}

          <ul className="mt-3 space-y-1.5 text-[13px]">
            <li className="flex gap-2" data-metro>
              <TramFront size={15} className="mt-0.5 shrink-0 text-accent" aria-hidden />
              {s.metro ? (
                <span>
                  {t("stays.card.metro")}:{" "}
                  {s.city === "kanpur" ? (
                    <a href={stationHref(metro.stations.find((st) => st.line === "orange" && st.name === s.metro!.station)?.id ?? "")} className="font-semibold text-primary hover:underline" data-metro-link>
                      {s.metro.station}
                    </a>
                  ) : (
                    <span className="font-semibold text-ink">{s.metro.station}</span>
                  )}{" "}
                  ({s.metro.line}) · ~{s.metro.distanceKm} km
                </span>
              ) : (
                <span>{hasMetro ? t("stays.card.noMetroNear") : t("stays.card.noMetro")}</span>
              )}
            </li>
            <li className="flex gap-2" data-airport>
              <Plane size={15} className="mt-0.5 shrink-0 text-accent" aria-hidden />
              <span>
                {s.airport.name} · ~{s.airport.distanceKm} km
              </span>
            </li>
            <li className="flex gap-2" data-railway>
              <TrainFront size={15} className="mt-0.5 shrink-0 text-accent" aria-hidden />
              <span>
                {s.railwayStation.name} · ~{s.railwayStation.distanceKm} km
              </span>
            </li>
          </ul>

          <ul className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5" aria-label={t("stays.card.amenities")}>
            {s.amenities.map((a) => {
              const Icon = AMENITY_ICONS[a] ?? Sparkles;
              return (
                <li key={a} className="inline-flex items-center gap-1 text-[12.5px] text-ink/80">
                  <Icon size={14} className="text-primary" aria-hidden /> {t(`stays.amenities.${a}`, undefined, amenityLabels[a] ?? a)}
                </li>
              );
            })}
          </ul>
          <div className="mt-2 flex flex-wrap gap-x-3 text-[12.5px] font-semibold text-[#1f7a4d]">
            {s.freeCancellation && <span>✓ {t("stays.filters.freeCancellation")}</span>}
            {s.breakfastIncluded && <span>✓ {t("stays.filters.breakfast")}</span>}
            {s.payAtProperty && <span>✓ {t("stays.filters.payAtProperty")}</span>}
          </div>
          <GoogleLinks item={stayLinks(s)} className="mt-3" />
        </div>

        <div className="flex flex-col gap-3 border-t border-border pt-4 xl:border-s xl:border-t-0 xl:ps-5 xl:pt-0">
          <div className="flex items-center justify-end gap-2 xl:justify-start">
            <div className="text-end">
              <p className="text-sm font-semibold text-ink">{t(`stays.scores.${scoreWord}`)}</p>
              <p className="text-[11.5px] text-muted">{t("stays.card.reviews", { n: s.reviewCount.toLocaleString("en-IN") })}</p>
            </div>
            <span className="inline-flex h-10 min-w-10 items-center justify-center rounded-lg rounded-es-none bg-primary px-1.5 text-[15px] font-bold text-white" aria-label={t("stays.card.score", { score: s.guestRating })} data-score>
              {s.guestRating.toFixed(1)}
            </span>
          </div>
          <div className="text-end xl:text-start" data-price-block>
            <p className="text-[12px] text-muted">{t("stays.card.perNight")}</p>
            <p className="font-display text-2xl font-bold text-primary">{inr(s.pricePerNight)}</p>
            {total > 0 ? (
              <p className="text-[13px] font-semibold text-ink" data-total>
                {t("stays.card.total", { total: inr(total), nights, rooms: q.rooms })}
              </p>
            ) : (
              <p className="text-[12px] text-muted">{t("stays.card.addDates")}</p>
            )}
          </div>
          <div className="mt-auto grid gap-2">
            <BookLink href={links.booking} label={t("stays.card.bookBooking")} stay={s} partner="booking" primary />
            <BookLink href={links.makemytrip} label={t("stays.card.bookMmt")} stay={s} partner="makemytrip" />
            <BookLink href={links.airbnb} label={t("stays.card.bookAirbnb")} stay={s} partner="airbnb" />
          </div>
        </div>
      </div>
    </article>
  );
}

/** GA4 `partner` values for booking_partner_click. */
const PARTNER_NAME: Record<string, string> = { booking: "booking.com", makemytrip: "makemytrip", airbnb: "airbnb" };

function BookLink({ href, label, stay, partner, primary }: { href: string; label: string; stay: Stay; partner: string; primary?: boolean }) {
  const { t } = useI18n();
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => track("booking_partner_click", { partner: PARTNER_NAME[partner] ?? partner, city: stay.city, stay: stay.id })}
      data-book={partner}
      className={cn(
        "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-4 text-[13px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral focus-visible:ring-offset-2",
        primary ? "bg-primary text-white hover:bg-primary-hover" : "border border-primary/40 bg-surface text-primary hover:border-primary hover:bg-primary-soft",
      )}
    >
      {label} <ArrowUpRight size={14} aria-hidden />
      <span className="sr-only"> ({t("common.newTab")})</span>
    </a>
  );
}

/** Swipeable photo carousel (scroll-snap) with prev/next buttons. Photos show the AREA, not the property. */
function Gallery({ stay: s }: { stay: Stay }) {
  const { t } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);
  // Only the first photo loads with the page; the others load as the visitor moves through them.
  const [upto, setUpto] = useState(0);
  const go = (n: number) => {
    const el = ref.current;
    if (!el) return;
    const next = (n + s.photos.length) % s.photos.length;
    setUpto((u) => Math.max(u, next));
    el.scrollTo({ left: next * el.clientWidth * (getComputedStyle(el).direction === "rtl" ? -1 : 1), behavior: "smooth" });
    setI(next);
  };
  return (
    <div className="relative aspect-[4/3] bg-dark md:aspect-auto md:min-h-[260px]" data-gallery>
      <div
        ref={ref}
        className="scrollbar-none absolute inset-0 flex snap-x snap-mandatory overflow-x-auto"
        onScroll={(e) => {
          const el = e.currentTarget;
          const pos = Math.abs(el.scrollLeft) / el.clientWidth;
          setI(Math.round(pos));
          setUpto((u) => Math.max(u, Math.ceil(pos)));
        }}
      >
        {s.photos.map((p, n) => (
          <div key={`${p}-${n}`} className="relative h-full w-full shrink-0 snap-start">
            {n <= upto && <ImageWithFallback src={p} alt={t("stays.card.photoAlt", { area: s.area, n: n + 1, total: s.photos.length })} label={s.area} sublabel={CITY_NAMES[s.city]} fill sizes="(min-width: 768px) 260px, 100vw" className="object-cover" />}
          </div>
        ))}
      </div>
      <span className="absolute start-2 top-2 rounded-full bg-dark/70 px-2 py-0.5 text-[10.5px] font-semibold text-cream">{t("stays.card.areaPhoto")}</span>
      {s.photos.length > 1 && (
        <>
          <button type="button" onClick={() => go(i - 1)} aria-label={t("stays.card.prevPhoto")} className="absolute start-2 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-ink shadow hover:bg-white">
            <ChevronLeft size={18} aria-hidden />
          </button>
          <button type="button" onClick={() => go(i + 1)} aria-label={t("stays.card.nextPhoto")} className="absolute end-2 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-ink shadow hover:bg-white" data-next-photo>
            <ChevronRight size={18} aria-hidden />
          </button>
          <span className="absolute bottom-2 end-2 rounded-full bg-dark/70 px-2 py-0.5 text-[11px] font-semibold text-cream" aria-live="polite">
            {i + 1}/{s.photos.length}
          </span>
        </>
      )}
    </div>
  );
}
