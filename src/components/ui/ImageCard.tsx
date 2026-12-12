import Link from "next/link";
import { ImageWithFallback } from "./ImageWithFallback";
import { PhotoCreditBadge } from "./PhotoCredit";
import { TagChip } from "./TagChip";
import { cn } from "@/lib/utils";
import { GoogleLinks } from "@/components/GoogleLinks";
import type { GoogleItem } from "@/lib/googleQueries";
import { MetroChip } from "@/components/metro/MetroChip";
import { SaveButton } from "@/components/saved/SaveButton";
import { ReviewSummary } from "@/components/reviews/ReviewSummary";
import { CardViewsItem } from "@/components/blog/ViewsChip";
import type { SavedItem } from "@/lib/saved";
import type { ReviewType } from "@/lib/reviews/shared";

export interface ImageCardProps {
  image: string;
  alt: string;
  /** Label for the fallback tile (usually the place name) */
  imageLabel?: string;
  imageSublabel?: string;
  eyebrow?: React.ReactNode;
  title: string;
  /** Optional Devanagari name rendered after the title */
  hindi?: string;
  description?: React.ReactNode;
  /** Strings, or translated nodes such as <T k="blog.by" /> */
  chips?: React.ReactNode[];
  /** Blog cards: real view count shown as an eye icon + "N views" after the chips (null/undefined = hidden). */
  views?: number | null;
  /** Blog cards: the post's slug, so the view count is refreshed live in the browser. */
  viewsSlug?: string;
  href?: string;
  /** Extra content under the chips (links, prices…) */
  footer?: React.ReactNode;
  /** Google "Map" + "Photos" buttons (v9), shown in the footer outside the card's own link. */
  google?: GoogleItem;
  /** id on the card (so other pages can link straight to it) */
  anchorId?: string;
  /** Metro guide reference ("places:moti-jheel") → "Nearest metro" chip when the guide matches it. */
  metroRef?: string;
  headingLevel?: "h2" | "h3";
  sizes?: string;
  priority?: boolean;
  className?: string;
  onClick?: () => void;
  /** ♡ Save button on the photo ("My Saved"). */
  save?: Omit<SavedItem, "savedAt">;
  /** Star rating + "Reviews" (places, food spots, stays). */
  review?: { type: ReviewType; id: string; sample?: boolean };
}

/**
 * White rounded card: 4:3 image → gold eyebrow → Playfair title → one-liner → chips.
 * The whole card is clickable when `href` is set (stretched link), while still allowing
 * nested footer links to stay clickable.
 */
export function ImageCard({
  image,
  alt,
  imageLabel,
  imageSublabel,
  eyebrow,
  title,
  hindi,
  description,
  chips,
  views,
  viewsSlug,
  href,
  footer,
  google,
  headingLevel: H = "h3",
  sizes = "(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw",
  priority,
  className,
  onClick,
  anchorId,
  metroRef,
  save,
  review,
}: ImageCardProps) {
  return (
    <article
      id={anchorId}
      className={cn(
        anchorId && "scroll-mt-32",
        "group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-surface transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_14px_34px_-18px_rgba(60,30,20,0.35)]",
        className,
      )}
    >
      <div className="relative aspect-[4/3] overflow-hidden">
        <div className="absolute inset-0 transition-transform duration-500 ease-out group-hover:scale-[1.04]">
          <ImageWithFallback
            src={image}
            alt={alt}
            label={imageLabel ?? title}
            sublabel={imageSublabel}
            fill
            sizes={sizes}
            preload={priority}
            className="object-cover"
          />
        </div>
        <PhotoCreditBadge imageKey={image} />
        {save && <SaveButton item={save} className="absolute start-3 top-3" />}
      </div>
      <div className="flex flex-1 flex-col p-5">
        {eyebrow && <p className="eyebrow mb-1.5 text-[11px]">{eyebrow}</p>}
        <H className="text-[19px] font-semibold leading-snug text-ink">
          {href ? (
            <Link href={href} onClick={onClick} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none">
              {title}
            </Link>
          ) : (
            title
          )}
          {hindi && (
            <span lang="hi" className="ms-2 font-deva text-base font-medium text-primary">
              {hindi}
            </span>
          )}
        </H>
        {review && <ReviewSummary type={review.type} id={review.id} name={title} sample={review.sample} className="mt-1.5" />}
        {description && <p className="mt-1.5 text-sm leading-relaxed text-muted">{description}</p>}
        {((chips && chips.length > 0) || views != null || viewsSlug) && (
          <ul className="mt-3.5 flex flex-wrap gap-1.5" aria-label="Details">
            {chips?.map((c, i) => (
              <li key={typeof c === "string" ? c : i}>
                <TagChip>{c}</TagChip>
              </li>
            ))}
            {(views != null || viewsSlug) && <CardViewsItem n={views ?? null} slug={viewsSlug} />}
          </ul>
        )}
        {metroRef && <MetroChip refId={metroRef} className="mt-3" />}
        {google && <GoogleLinks item={google} className="mt-auto pt-4" />}
        {footer && <div className={cn("relative z-10 pt-4", !google && "mt-auto")}>{footer}</div>}
      </div>
    </article>
  );
}
