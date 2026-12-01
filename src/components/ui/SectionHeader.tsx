import { cn } from "@/lib/utils";
import { T } from "@/i18n/T";

interface Props {
  eyebrow: string;
  title: string;
  intro?: React.ReactNode;
  align?: "left" | "center";
  dark?: boolean;
  id?: string;
  className?: string;
  as?: "h2" | "h1";
  /** Translation key prefix: `${tKey}.eyebrow|title|intro` (props are the English fallback; a non-string intro is kept as is). */
  tKey?: string;
}

/** Eyebrow → H2 → one-line intro. Used by every section. */
export function SectionHeader({ eyebrow, title, intro, align = "left", dark, id, className, as: Tag = "h2", tKey }: Props) {
  const tx = (part: string, fb: React.ReactNode) => (tKey && typeof fb === "string" ? <T k={`${tKey}.${part}`} fallback={fb} /> : fb);
  return (
    <div className={cn("mb-10", align === "center" && "mx-auto text-center", className)}>
      <p className={cn("eyebrow", dark && "text-accent")}>{tx("eyebrow", eyebrow)}</p>
      <Tag
        id={id}
        className={cn(
          "mt-2 text-[30px] font-bold leading-tight tracking-tight md:text-[40px]",
          dark ? "text-white" : "text-primary",
        )}
      >
        {tx("title", title)}
      </Tag>
      {intro && (
        <p
          className={cn(
            "mt-3 max-w-[560px] text-[15.5px]",
            align === "center" && "mx-auto",
            dark ? "text-cream/80" : "text-muted",
          )}
        >
          {tx("intro", intro)}
        </p>
      )}
    </div>
  );
}
