import Link from "next/link";
import { TrainFront } from "lucide-react";
import { T } from "@/i18n/T";
import { nearestMetro, stationHref } from "@/lib/metro";
import { cn } from "@/lib/utils";

/**
 * "Nearest metro: Moti Jheel (Orange Line)" on a place card, linking to that station in the
 * Metro Lines guide. Renders nothing for places the guide doesn't match to a station.
 */
export function MetroChip({ refId, className }: { refId: string; className?: string }) {
  const hint = nearestMetro(refId);
  if (!hint) return null;
  const { station, line } = hint;
  return (
    <Link
      href={stationHref(station.id)}
      data-metro-chip={station.id}
      className={cn(
        "relative z-10 inline-flex min-h-8 max-w-full items-center gap-1.5 self-start rounded-2xl border px-2.5 py-1 text-[12px] font-semibold transition hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral",
        className,
      )}
      style={{ borderColor: `${line.color}66`, color: "var(--ink)" }}
    >
      <TrainFront size={14} aria-hidden style={{ color: line.color }} className="shrink-0" />
      <span className="min-w-0 leading-snug">
        <T k="metro.chip.nearest" fallback="Nearest metro" />: {station.name} (<T k={`metro.lines.${line.id}`} fallback={line.id === "orange" ? "Orange Line" : "Blue Line"} />
        {station.status === "coming-soon" && (
          <>
            , <T k="metro.status.coming-soon" fallback="coming soon" />
          </>
        )}
        )
      </span>
    </Link>
  );
}
