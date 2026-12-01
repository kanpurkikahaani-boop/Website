"use client";

import Link from "next/link";
import { ArrowUpRight, ChevronDown, Clock, CreditCard, IndianRupee, QrCode, Smartphone, Ticket, TrainFront } from "lucide-react";
import { useEffect } from "react";
import { useI18n } from "@/i18n/LanguageProvider";
import { cn } from "@/lib/utils";
import { lineOf, lineStations, metro, resolveRef, station as getStation, stationAnchor, walkMinutes, type LineId, type Nearby, type Station } from "@/lib/metro";
import { MetroMap } from "./MetroMap";

const fmtDate = (iso: string, locale: string) => new Date(`${iso}T12:00:00+05:30`).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" });

/** The Metro Lines traveller guide: how it works, map + downloads, suggested routes, every station. */
export function MetroGuide() {
  const { t, locale } = useI18n();
  const f = metro.facts;
  const checked = fmtDate(metro.lastChecked, locale);

  // Open the station named in the URL hash (links from place cards land on it, expanded).
  useEffect(() => {
    const open = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      const el = id ? document.getElementById(id) : null;
      if (el instanceof HTMLDetailsElement) {
        el.open = true;
        el.scrollIntoView({ block: "start" });
      }
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);

  const facts = [
    { icon: Clock, title: t("metro.facts.timingsTitle"), body: t("metro.facts.timings", { first: f.firstTrain, last: f.lastTrain, headway: f.peakHeadwayMin }) },
    { icon: IndianRupee, title: t("metro.facts.faresTitle"), body: t("metro.facts.fares", { min: f.minFare }) },
    { icon: QrCode, title: t("metro.facts.ticketsTitle"), body: t("metro.facts.tickets") },
    { icon: CreditCard, title: t("metro.facts.cardTitle"), body: t("metro.facts.card", { price: f.goSmartCardPrice, pct: f.goSmartDiscountPct }) },
    { icon: Smartphone, title: t("metro.facts.appTitle"), body: t("metro.facts.app", { app: metro.official.appName }) },
    { icon: TrainFront, title: t("metro.facts.statusTitle"), body: t("metro.facts.status") },
  ];

  return (
    <>
      <section aria-labelledby="how-title" className="section-pad">
        <div className="container-site">
          <p className="eyebrow">{t("metro.how.eyebrow")}</p>
          <h2 id="how-title" className="mt-2 text-[30px] font-bold leading-tight tracking-tight text-primary md:text-[40px]">
            {t("metro.how.title")}
          </h2>
          <p className="mt-3 max-w-[680px] text-[15.5px]">{t("metro.how.intro", { min: f.motiJheelToIitMin })}</p>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {facts.map((x) => (
              <li key={x.title} className="rounded-2xl border border-border bg-surface p-5">
                <x.icon size={22} className="text-accent" aria-hidden />
                <h3 className="mt-2 text-lg font-semibold text-ink">{x.title}</h3>
                <p className="mt-1 text-sm leading-relaxed">{x.body}</p>
              </li>
            ))}
          </ul>
          <OfficialCta />
          <p className="mt-3 text-xs text-muted" data-last-checked={metro.lastChecked}>
            {t("metro.lastChecked", { date: checked })}
          </p>
        </div>
      </section>

      <section aria-labelledby="map-title" className="section-pad bg-bg-alt">
        <div className="container-site">
          <p className="eyebrow">{t("metro.map.eyebrow")}</p>
          <h2 id="map-title" className="mb-6 mt-2 text-[30px] font-bold leading-tight tracking-tight text-primary md:text-[40px]">
            {t("metro.map.heading")}
          </h2>
          <MetroMap />
        </div>
      </section>

      <section aria-labelledby="routes-title" className="section-pad">
        <div className="container-site">
          <p className="eyebrow">{t("metro.routes.eyebrow")}</p>
          <h2 id="routes-title" className="mt-2 text-[30px] font-bold leading-tight tracking-tight text-primary md:text-[40px]">
            {t("metro.routes.title")}
          </h2>
          <p className="mt-3 max-w-[640px] text-[15.5px]">{t("metro.routes.intro")}</p>
          <ul className="mt-8 grid gap-5 lg:grid-cols-3">
            {metro.routes.map((r) => (
              <li key={r.id} className="flex flex-col rounded-2xl border border-border bg-surface p-5" data-route={r.id}>
                <h3 className="text-lg font-semibold leading-snug text-ink">{t(`metro.routes.${r.id}.title`)}</h3>
                <p className="mt-1 text-sm">{t(`metro.routes.${r.id}.intro`)}</p>
                <ol className="relative mt-4 space-y-3 border-s-4 ps-4" style={{ borderColor: lineOf("orange").color }}>
                  {r.stops.map((id) => {
                    const s = getStation(id)!;
                    return (
                      <li key={id}>
                        <a href={`#${stationAnchor(id)}`} className="font-semibold text-primary hover:underline">
                          {s.name}
                        </a>
                        <p className="text-[13px] leading-snug">{t(`metro.see.${id}`, undefined, "")}</p>
                        <NearbyLinks items={s.nearby.slice(0, 3)} compact />
                      </li>
                    );
                  })}
                </ol>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="stations-title" className="section-pad bg-bg-alt">
        <div className="container-site">
          <p className="eyebrow">{t("metro.stations.eyebrow")}</p>
          <h2 id="stations-title" className="mt-2 text-[30px] font-bold leading-tight tracking-tight text-primary md:text-[40px]">
            {t("metro.stations.title")}
          </h2>
          <p className="mt-3 max-w-[640px] text-[15.5px]">{t("metro.stations.intro")}</p>
          <div className="mt-8 grid gap-10 lg:grid-cols-2">
            {(["orange", "blue"] as LineId[]).map((id) => (
              <LineList key={id} line={id} />
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="official-title" className="section-pad">
        <div className="container-site">
          <div className="rounded-3xl bg-dark p-6 text-cream sm:p-10">
            <h2 id="official-title" className="text-2xl font-bold text-white md:text-3xl">
              {t("metro.official.title")}
            </h2>
            <p className="mt-2 max-w-[620px] text-cream/80">{t("metro.official.body", { app: metro.official.appName, phone: metro.official.customerCare })}</p>
            <OfficialCta dark />
            <p className="mt-4 text-xs text-cream/70">{t("metro.map.note")}</p>
          </div>
        </div>
      </section>
    </>
  );
}

function OfficialCta({ dark }: { dark?: boolean }) {
  const { t } = useI18n();
  return (
    <a
      href={metro.official.planner}
      target="_blank"
      rel="noopener noreferrer"
      data-official-metro
      className={cn(
        "mt-6 inline-flex min-h-12 items-center gap-2 rounded-full px-6 text-[15px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral focus-visible:ring-offset-2",
        dark ? "bg-accent text-dark hover:bg-[#d9a24a]" : "bg-primary text-white hover:bg-primary-hover",
      )}
    >
      <Ticket size={18} aria-hidden />
      {t("metro.official.cta")}
      <ArrowUpRight size={17} aria-hidden />
      <span className="sr-only"> ({t("common.newTab")})</span>
    </a>
  );
}

function LineList({ line }: { line: LineId }) {
  const { t, locale } = useI18n();
  const l = lineOf(line);
  const list = lineStations(line);
  return (
    <div data-line={line} className="min-w-0">
      <h3 className="flex flex-wrap items-center gap-2 text-xl font-bold text-ink">
        <span aria-hidden className="inline-block h-3 w-8 rounded-full" style={{ background: l.color, opacity: l.underConstruction ? 0.7 : 1 }} />
        {t(`metro.lines.${line}`)}
        <span className="text-sm font-medium text-muted">
          {t(`metro.lineRoute.${line}`)} · {t("metro.stationCount", { count: l.totalStations ?? list.length })}
        </span>
      </h3>
      <p className="mt-1 text-sm">{t(`metro.lineNote.${line}`, { date: fmtDate(metro.lastChecked, locale) })}</p>
      <ol className="mt-4 space-y-2">
        {list.map((s) => (
          <StationItem key={s.id} s={s} color={l.color} />
        ))}
      </ol>
    </div>
  );
}

function StationItem({ s, color }: { s: Station; color: string }) {
  const { t } = useI18n();
  const open = s.status === "operational";
  const tip = s.tip ? t(`metro.tips.${s.id}`, undefined, "") : "";
  return (
    <li>
      <details id={stationAnchor(s.id)} className="group scroll-mt-28 rounded-2xl border border-border bg-surface open:shadow-sm" data-station={s.id} data-status={s.status}>
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 rounded-2xl px-4 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral [&::-webkit-details-marker]:hidden">
          <span aria-hidden className={cn("h-4 w-4 shrink-0 rounded-full border-4 bg-white", !open && "border-dashed")} style={{ borderColor: color }} />
          <span className="min-w-0 flex-1">
            <span className="block break-words font-semibold text-ink">{s.name}</span>
            <span lang="hi" className="block font-deva text-xs text-muted">
              {s.hindi}
            </span>
          </span>
          {s.interchange && (
            <span className="rounded-full bg-dark px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wide text-cream">{t("metro.interchange")}</span>
          )}
          <span className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-bold", open ? "bg-[#e6f4ea] text-[#1f6b3a]" : "bg-accent-soft text-accent-ink")}>{t(`metro.status.${s.status}`)}</span>
          <ChevronDown size={18} aria-hidden className="shrink-0 text-muted transition-transform group-open:rotate-180" />
        </summary>
        <div className="border-t border-border px-4 pb-4 pt-3 text-sm">
          {s.nearby.length > 0 ? (
            <>
              <p className="font-semibold text-ink">{t("metro.nearbyTitle")}</p>
              <NearbyLinks items={s.nearby} />
            </>
          ) : (
            <p className="text-muted">{t("metro.noNearby")}</p>
          )}
          {tip && (
            <p className="mt-3 rounded-xl bg-bg-alt px-3 py-2">
              <span className="font-semibold text-ink">{t("metro.tipLabel")}: </span>
              {tip}
            </p>
          )}
        </div>
      </details>
    </li>
  );
}

/** "Moti Jheel · ~4 min walk → see on Tourism in Kanpur" — only for cards that exist on our site. */
function NearbyLinks({ items, compact }: { items: Nearby[]; compact?: boolean }) {
  const { t } = useI18n();
  const rows = items.map((n) => ({ n, r: resolveRef(n.ref) })).filter((x) => x.r);
  if (!rows.length) return null;
  return (
    <ul className={cn(compact ? "mt-1 space-y-0.5 text-[12.5px]" : "mt-2 space-y-1.5")}>
      {rows.map(({ n, r }) => (
        <li key={n.ref} className="leading-snug">
          <span className="font-medium text-ink">{r!.name}</span>
          <span className="text-muted"> · {n.mode === "walk" ? t("metro.walk", { min: walkMinutes(n.km) }) : t("metro.auto", { km: n.km })}</span>
          {" "}
          <Link href={r!.href} className="whitespace-nowrap font-semibold text-primary underline-offset-2 hover:underline" data-internal-link={r!.href}>
            → {t("metro.seeOn", { page: t(r!.pageKey, undefined, r!.pageLabel) })}
          </Link>
        </li>
      ))}
    </ul>
  );
}
