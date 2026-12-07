import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

/** Read-only stars (supports halves, e.g. 4.3 → 4 full + a partly filled one). Hidden from screen readers: pass a label nearby. */
export function Stars({ value, size = 15, className }: { value: number; size?: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-px text-accent", className)} aria-hidden>
      {[0, 1, 2, 3, 4].map((i) => {
        const fill = Math.max(0, Math.min(1, value - i));
        return (
          <span key={i} className="relative inline-block" style={{ width: size, height: size }}>
            <Star size={size} className="absolute inset-0 text-border" fill="currentColor" />
            {fill > 0 && (
              <span className="absolute inset-0 overflow-hidden rtl:[direction:ltr]" style={{ width: `${fill * 100}%` }}>
                <Star size={size} fill="currentColor" />
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}
