"use client";

import { ArrowUpRight, CalendarDays, Languages, MapPin, RotateCcw, Tag, Ticket, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { useI18n } from "@/i18n/LanguageProvider";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { bookMyShowCityUrls } from "@/data/site";
import { GoogleLinks } from "@/components/GoogleLinks";
import { SaveButton } from "@/components/saved/SaveButton";
import { eventLinks } from "@/lib/googleQueries";
import {
  DISTRICT_EVENTS_URL,
  EVENT_CITIES,
  WHEN_VALUES,
  inRange,
  isBrowseUrl,
  sortEvents,
  startOf,
  todayIST,
  whenRange,
  type EventCity,
  type EventItem,
  type Genre,
  type When,
} from "@/lib/events-data";

type Filters = { city: "all" | EventCity; genre: string; when: When };

/** Filterable event listing (city × genre × date), with the filters kept in the URL. */
export function EventsBrowser({ events, genres }: { events: EventItem[]; genres: Genre[] }) {
  return (
    <Suspense fallback={<Listing events={events} genres={genres} filters={{ city: "all", genre: "all", when: "all" }} />}>
      <WithUrl events={events} genres={genres} />
    </Suspense>
  );
}

function WithUrl({ events, genres }: { events: EventItem[]; genres: Genre[] }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const pick = <T extends string>(key: string, allowed: readonly string[], fallback: T) => {
    const v = params.get(key);
    return (v && allowed.includes(v) ? v : fallback) as T;
  };
  const filters: Filters = {
    city: pick("city", EVENT_CITIES, "all"),
    genre: pick("genre", genres.map((g) => g.value), "all"),
    when: pick("when", WHEN_VALUES, "all"),
  };
  // push (not replace) so the browser's Back button steps back through filter changes
  const set = useCallback(
    (patch: Partial<Filters>) => {
      const sp = new URLSearchParams(params.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (!v || v === "all") sp.delete(k);
        else sp.set(k, v);
      }
      const qs = sp.toString();
      router.push(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false });
    },
    [params, router, pathname],
  );
  return <Listing events={events} genres={genres} filters={filters} onChange={set} />;
}

const noop = () => () => {};
/** Today's date in India, read in the browser (null during the server render). */
const useToday = () => useSyncExternalStore(noop, () => todayIST(), () => null);

function Listing({ events, genres, filters, onChange }: { events: EventItem[]; genres: Genre[]; filters: Filters; onChange?: (p: Partial<Filters>) => void }) {
  const { t } = useI18n();
  const today = useToday();
  const range = today ? whenRange(filters.when, today) : null;
  const shown = events
    .filter((e) => !today || (e.endDate ?? e.date) >= today)
    .filter((e) => (filters.city === "all" || e.city === filters.city) && (filters.genre === "all" || e.genre === filters.genre) && (filters.when === "all" || inRange(e, range)))
    .sort(sortEvents);
  const active = filters.city !== "all" || filters.genre !== "all" || filters.when !== "all";
  const genreLabel = (v: string) => t(`events.genres.${v}`, undefined, genres.find((g) => g.value === v)?.label ?? v);
  const cityLabel = (c: string) => t(`cities.${c}`, undefined, c);

  const summary = [filters.city !== "all" ? cityLabel(filters.city) : null, filters.genre !== "all" ? genreLabel(filters.genre) : null, filters.when !== "all" ? t(`events.when.${filters.when}`) : null]
    .filter(Boolean)
    .join(" · ");
  const plural = shown.length === 1 ? "one" : "other";
  const countText = summary ? t(`events.countIn_${plural}`, { count: shown.length, filters: summary }) : t(`events.count_${plural}`, { count: shown.length });

  return (
    <div>
      <div className="sticky top-[108px] z-30 -mx-4 border-b border-border/70 bg-bg/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-bg/85 sm:mx-0 sm:rounded-2xl sm:border sm:px-4" data-events-filters>
        <ChipRow
          label={t("events.filters.city")}
          value={filters.city}
          onChange={(v) => onChange?.({ city: v as Filters["city"] })}
          options={[{ value: "all", label: t("events.filters.allCities") }, ...EVENT_CITIES.map((c) => ({ value: c, label: cityLabel(c) }))]}
        />
        <ChipRow
          label={t("events.filters.genre")}
          value={filters.genre}
          onChange={(v) => onChange?.({ genre: v })}
          options={[{ value: "all", label: t("events.filters.allGenres") }, ...genres.map((g) => ({ value: g.value, label: genreLabel(g.value) }))]}
          className="mt-2"
        />
        <ChipRow
          label={t("events.filters.when")}
          value={filters.when}
          onChange={(v) => onChange?.({ when: v as When })}
          options={WHEN_VALUES.map((w) => ({ value: w, label: t(`events.when.${w}`) }))}
          className="mt-2"
        />
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-semibold text-ink" aria-live="polite" data-events-count={shown.length}>
          {countText}
        </p>
        {active && (
          <button
            type="button"
            onClick={() => onChange?.({ city: "all", genre: "all", when: "all" })}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border bg-surface px-4 text-sm font-semibold text-primary transition hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral"
          >
            <RotateCcw size={15} aria-hidden /> {t("events.reset")}
          </button>
        )}
      </div>

      {shown.length === 0 ? (
        <EmptyState city={filters.city} onReset={active ? () => onChange?.({ city: "all", genre: "all", when: "all" }) : undefined} />
      ) : (
        <ul className="mt-5 grid grid-cols-1 gap-5 min-[440px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-4" data-events-list>
          {shown.map((e) => (
            <li key={e.id}>
              <EventCard event={e} genreLabel={genreLabel(e.genre)} cityLabel={cityLabel(e.city)} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** One row of single-select chips; scrolls sideways on small screens. */
function ChipRow({ label, value, onChange, options, className }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; className?: string }) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <span className="hidden w-16 shrink-0 text-[11px] font-bold uppercase tracking-[0.14em] text-muted sm:block" aria-hidden>
        {label}
      </span>
      <div role="toolbar" aria-label={label} className="scrollbar-none -my-1 flex min-w-0 flex-1 gap-2 overflow-x-auto py-1 md:flex-wrap md:overflow-visible">
        {options.map((o) => {
          const on = o.value === value;
          return (
            <button
              key={o.value}
              type="button"
              aria-pressed={on}
              data-value={o.value}
              onClick={() => onChange(o.value)}
              className={cn(
                "min-h-9 shrink-0 whitespace-nowrap rounded-full border px-3.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral focus-visible:ring-offset-1",
                on ? "border-primary bg-primary text-white" : "border-border bg-surface text-ink hover:border-primary/50 hover:text-primary",
              )}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function EmptyState({ city, onReset }: { city: "all" | EventCity; onReset?: () => void }) {
  const { t } = useI18n();
  const bms = city === "all" ? "https://in.bookmyshow.com/explore/home" : bookMyShowCityUrls[city];
  return (
    <div className="mt-6 rounded-3xl border border-dashed border-border bg-surface px-6 py-10 text-center" data-events-empty>
      <p className="font-display text-2xl font-semibold text-primary">{t("events.empty.title")}</p>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted">{t("events.empty.body")}</p>
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        {onReset && (
          <button type="button" onClick={onReset} className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral focus-visible:ring-offset-2">
            <RotateCcw size={15} aria-hidden /> {t("events.reset")}
          </button>
        )}
        <ExternalButton href={bms} variant="outline" onClick={() => track("bms_city_click", { city, from: "empty_state" })}>
          {t("events.browseBms")}
        </ExternalButton>
        <ExternalButton href={DISTRICT_EVENTS_URL} variant="outline">
          {t("events.browseDistrict")}
        </ExternalButton>
      </div>
    </div>
  );
}

function useEventFormat() {
  const { locale } = useI18n();
  return useCallback(
    (e: EventItem) => {
      const opts: Intl.DateTimeFormatOptions = { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short" };
      const start = startOf(e);
      const day = start.toLocaleDateString(locale, opts);
      const end = e.endDate && e.endDate !== e.date ? new Date(`${e.endDate}T12:00:00+05:30`).toLocaleDateString(locale, opts) : null;
      const time = e.time ? start.toLocaleTimeString(locale, { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" }) : null;
      return { when: end ? `${day} – ${end}` : day, time };
    },
    [locale],
  );
}

function priceText(t: ReturnType<typeof useI18n>["t"], p: number | null | undefined) {
  if (p == null) return null;
  return p === 0 ? t("events.free") : t("events.from", { price: `₹${p.toLocaleString("en-IN")}` });
}

export function EventCard({ event: e, genreLabel, cityLabel }: { event: EventItem; genreLabel: string; cityLabel: string }) {
  const { t } = useI18n();
  const format = useEventFormat();
  const { when, time } = format(e);
  const [offersOpen, setOffersOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const offersId = useId();
  const price = priceText(t, e.priceFrom);

  return (
    <>
    <article className="group relative grid h-full grid-cols-[112px_1fr] overflow-hidden rounded-2xl min-[440px]:flex min-[440px]:flex-col border border-border bg-surface transition hover:shadow-[0_14px_34px_-18px_rgba(60,30,20,0.35)]" id={e.id} data-event-card={e.id} data-city={e.city} data-genre={e.genre} data-date={e.date} data-end={e.endDate ?? e.date}>
      {/* Phones: small poster beside the details; wider screens: full poster on top */}
      <div className="p-3 pe-0 min-[440px]:p-0">
        <Poster event={e} genreLabel={genreLabel} cityLabel={cityLabel} compact />
      </div>
      <SaveButton item={{ type: "event", id: e.id, title: e.title, city: e.city, href: `/events#${e.id}` }} className="absolute end-3 top-3 h-9 w-9 min-[440px]:start-3 min-[440px]:end-auto" />
      <div className="flex min-w-0 flex-1 flex-col p-3 min-[440px]:p-4">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="rounded-full bg-primary-soft px-2.5 py-0.5 font-bold text-primary">{genreLabel}</span>
          <span className="font-semibold uppercase tracking-[0.12em] text-accent-ink">{cityLabel}</span>
          {e.sample && <span className="rounded-full bg-accent-soft px-2 py-0.5 font-bold text-accent-ink">{t("events.sample")}</span>}
        </div>
        <h3 className="mt-2 text-[17px] font-semibold leading-snug text-ink">
          <button
            type="button"
            onClick={() => dialogRef.current?.showModal()}
            className="text-start after:absolute after:inset-0 after:content-[''] hover:text-primary focus-visible:outline-none focus-visible:after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-coral"
            aria-haspopup="dialog"
          >
            {e.title}
          </button>
        </h3>
        <ul className="mt-2 space-y-1 text-[13px] text-muted">
          {e.venue && (
            <li className="flex gap-1.5">
              <MapPin size={14} className="mt-0.5 shrink-0 text-accent" aria-hidden />
              <span>{e.venue}</span>
            </li>
          )}
          <li className="flex gap-1.5">
            <CalendarDays size={14} className="mt-0.5 shrink-0 text-accent" aria-hidden />
            <time dateTime={e.date}>
              {when}
              {time && ` · ${time}`}
            </time>
          </li>
        </ul>
        {price && <p className="mt-2 text-sm font-bold text-ink">{price}</p>}
        <GoogleLinks item={eventLinks({ title: e.title, venue: e.venue, city: e.city })} className="mt-3" />

        {e.offers.length > 0 && (
          <div className="relative z-10 mt-3">
            <button
              type="button"
              aria-expanded={offersOpen}
              aria-controls={offersId}
              onClick={() => setOffersOpen((o) => !o)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#1f7a4d] px-3 text-xs font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral focus-visible:ring-offset-1"
              data-offers-badge
            >
              <Tag size={13} aria-hidden /> {t(e.offers.length === 1 ? "events.offers_one" : "events.offers_other", { count: e.offers.length })}
            </button>
            <div id={offersId} hidden={!offersOpen}>
              <OfferList offers={e.offers} />
            </div>
          </div>
        )}

        <div className="relative z-10 mt-auto grid gap-2 pt-4">
          <BookButton url={e.bookMyShowUrl} platform="bms" event={e} />
          <BookButton url={e.districtUrl} platform="district" event={e} />
        </div>
      </div>
    </article>
    <EventDialog ref={dialogRef} event={e} genreLabel={genreLabel} cityLabel={cityLabel} />
    </>
  );
}

function OfferList({ offers }: { offers: EventItem["offers"] }) {
  const { t, locale } = useI18n();
  return (
    <div className="mt-2 rounded-xl border border-[#1f7a4d]/30 bg-[#eef7f1] p-3 text-[13px] text-ink">
      <ul className="space-y-2">
        {offers.map((o, i) => (
          <li key={i}>
            <span className="me-1.5 inline-block rounded bg-white px-1.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wide text-[#1f7a4d]">
              {o.platform === "Both" ? t("events.platforms.both") : o.platform}
            </span>
            {o.text}
            {o.code && (
              <>
                {" · "}
                {t("events.offerCode")} <code className="rounded bg-white px-1 font-semibold">{o.code}</code>
              </>
            )}
            {o.validTill && (
              <span className="text-muted">
                {" · "}
                {t("events.validTill", { date: new Date(`${o.validTill}T12:00:00+05:30`).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" }) })}
              </span>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[11.5px] text-muted">{t("events.offersNote")}</p>
    </div>
  );
}

function BookButton({ url, platform, event }: { url: string; platform: "bms" | "district"; event: EventItem }) {
  const { t } = useI18n();
  const browse = isBrowseUrl(url);
  const key = `${browse ? "browse" : "book"}${platform === "bms" ? "Bms" : "District"}`;
  return (
    <ExternalButton
      href={url}
      variant={browse ? "outline" : "solid"}
      onClick={() => track(platform === "bms" ? "bms_event_click" : "district_event_click", { event: event.title, city: event.city, browse })}
      data-book={platform}
      data-browse={browse ? "1" : "0"}
    >
      {t(`events.${key}`)}
    </ExternalButton>
  );
}

function ExternalButton({ href, children, variant, onClick, ...rest }: { href: string; children: React.ReactNode; variant: "solid" | "outline"; onClick?: () => void } & Record<`data-${string}`, string>) {
  const { t } = useI18n();
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={onClick}
      {...rest}
      className={cn(
        "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-4 text-center text-[13px] font-semibold leading-tight transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral focus-visible:ring-offset-2",
        variant === "solid" ? "bg-primary text-white hover:bg-primary-hover" : "border border-primary/40 bg-surface text-primary hover:border-primary hover:bg-primary-soft",
      )}
    >
      <Ticket size={15} aria-hidden className="shrink-0" />
      <span>{children}</span>
      <ArrowUpRight size={14} aria-hidden className="shrink-0" />
      <span className="sr-only"> ({t("common.newTab")})</span>
    </a>
  );
}

/** 2:3 poster: the organiser's artwork, or a branded placeholder with the title when there is none (or it fails to load). */
function Poster({ event: e, genreLabel, cityLabel, large, compact }: { event: EventItem; genreLabel: string; cityLabel: string; large?: boolean; compact?: boolean }) {
  const { t } = useI18n();
  const [failed, setFailed] = useState(false);
  const src = !failed ? e.posterImage : null;
  return (
    <div className={cn("relative aspect-[2/3] overflow-hidden bg-dark", large && "rounded-2xl", compact && "max-[439px]:rounded-xl")} data-poster={src ? "image" : "placeholder"}>
      {src ? (
        // Hot-linked from the ticketing site's CDN (not copied); plain <img> keeps it lazy and avoids re-hosting.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={t("events.posterAlt", { title: e.title })} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <div className="absolute inset-0 flex flex-col justify-between bg-[radial-gradient(circle_at_30%_20%,rgba(200,144,46,0.45),transparent_55%),linear-gradient(160deg,#8e2b1e,#1c1412)] p-5 text-white" role="img" aria-label={t("events.posterAlt", { title: e.title })}>
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-accent" aria-hidden>
            Kanpur Ki Kahaani
          </span>
          <span className={cn("font-display font-bold leading-tight", compact ? "text-base min-[440px]:text-2xl" : "text-2xl")} aria-hidden>
            {e.title}
          </span>
          <span className="text-xs text-cream/80" aria-hidden>
            {genreLabel} · {cityLabel}
          </span>
        </div>
      )}
    </div>
  );
}

const EventDialog = ({ ref, event: e, genreLabel, cityLabel }: { ref: React.RefObject<HTMLDialogElement | null>; event: EventItem; genreLabel: string; cityLabel: string }) => {
  const { t, locale } = useI18n();
  const format = useEventFormat();
  const { when, time } = format(e);
  const titleId = useId();
  const price = priceText(t, e.priceFrom);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    // close on backdrop click
    const onClick = (ev: MouseEvent) => {
      if (ev.target === d) d.close();
    };
    d.addEventListener("click", onClick);
    return () => d.removeEventListener("click", onClick);
  }, [ref]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className="m-auto w-[min(92vw,760px)] max-h-[90vh] overflow-y-auto rounded-3xl border border-border bg-surface p-0 text-ink shadow-2xl backdrop:bg-dark/60"
      data-event-dialog={e.id}
    >
      <div className="grid gap-6 p-5 sm:grid-cols-[220px_1fr] sm:p-7">
        <div className="mx-auto w-full max-w-[220px]">
          <Poster event={e} genreLabel={genreLabel} cityLabel={cityLabel} large />
        </div>
        <div className="min-w-0">
          <div className="flex items-start justify-between gap-3">
            <p className="eyebrow text-[11px]">
              {genreLabel} · {cityLabel}
            </p>
            <form method="dialog">
              <button type="submit" aria-label={t("common.close")} className="-me-2 -mt-2 inline-flex h-10 w-10 items-center justify-center rounded-full text-ink hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral">
                <X size={20} aria-hidden />
              </button>
            </form>
          </div>
          <h2 id={titleId} className="mt-1 text-2xl font-bold leading-tight text-primary">
            {e.title}
          </h2>
          <ul className="mt-3 space-y-1.5 text-sm">
            {e.venue && (
              <li className="flex gap-2">
                <MapPin size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden />
                {e.venue}, {cityLabel}
              </li>
            )}
            <li className="flex gap-2">
              <CalendarDays size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden />
              {when}
              {time && ` · ${time}`}
            </li>
            {e.language && (
              <li className="flex gap-2">
                <Languages size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden />
                {t("events.language")}: {e.language}
              </li>
            )}
          </ul>
          {price && <p className="mt-3 font-bold">{price}</p>}
          {e.shortDescription && <p className="mt-3 text-[15px] leading-relaxed">{e.shortDescription}</p>}
          {e.offers.length > 0 && <OfferList offers={e.offers} />}
          <div className="mt-5 grid gap-2 sm:grid-cols-2">
            <BookButton url={e.bookMyShowUrl} platform="bms" event={e} />
            <BookButton url={e.districtUrl} platform="district" event={e} />
          </div>
          <p className="mt-4 text-xs text-muted">
            {t("events.lastVerified", { date: new Date(`${e.lastVerified}T12:00:00+05:30`).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" }) })}
          </p>
        </div>
      </div>
    </dialog>
  );
};
