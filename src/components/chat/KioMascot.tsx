/**
 * Kio, the Kanpur Ki Kahaani mascot: a doodle-style Sarus crane (grey body, red head patch, long
 * legs). Hand-written inline SVG, so no image download (well under 2 KB). Colours follow the site
 * palette. Animations live in globals.css (`.kio-*`) and switch off for reduced motion.
 *
 * variant="full": the whole bird (chat launcher). variant="head": head and neck (avatars).
 */
export function KioMascot({
  size = 40,
  variant = "full",
  title,
  className,
}: {
  size?: number;
  variant?: "full" | "head";
  /** Accessible name; leave out when the mascot sits next to text that already names Kio. */
  title?: string;
  className?: string;
}) {
  const ink = "#3B2620";
  return (
    <svg
      width={size}
      height={size}
      viewBox={variant === "head" ? "4 5 26 26" : "2 4.5 57 57"}
      className={className ? `kio ${className}` : "kio"}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
      fill="none"
      stroke={ink}
      strokeWidth={1.4}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {variant === "full" && (
        <g className="kio-legs" stroke="#B4574A" strokeWidth={1.8}>
          <path d="M31 45 C 30.5 50, 31.5 53, 30 61" />
          <path d="M37 45 C 37.5 50, 36.5 54, 38 61" />
          <path d="M26.5 61.2 H 33 M 35 61.2 H 41.5" strokeWidth={1.6} />
        </g>
      )}
      <g className="kio-body">
        {/* body + folded wing */}
        <path d="M21 37.5 C 20.5 30.5, 30 27.5, 40.5 30 C 47.5 31.8, 52 37.5, 51 42.5 C 44.5 46.2, 29 46.8, 22.8 42.8 C 21.6 41.6, 21.1 39.6, 21 37.5 Z" fill="#C7CBD0" />
        <path d="M28 35.5 C 34 33.6, 42 34.8, 48.5 40" />
        <path d="M49.5 41 C 52.5 41.8, 54.5 43.5, 55.5 46 C 52.5 45.6, 50.5 44.6, 48.8 43.4" fill="#8E949B" />
        {/* neck */}
        <path d="M22.4 36 C 19.2 29, 17.4 22.5, 18.6 15.2 L 24.2 15.6 C 23.5 22.5, 25.2 28.6, 28.2 34.2" fill="#C7CBD0" />
        <g className="kio-head">
          {/* red patch over head and upper neck, grey crown */}
          <path d="M17.6 18.5 C 15.4 15, 16.4 9.3, 21 8.2 C 25.4 7.3, 27.6 11, 26.4 14.6 C 25.8 16.8, 24.8 18.4, 24 19.6 C 21.8 20.4, 19.4 20.2, 17.6 18.5 Z" fill="#D9584A" />
          <path d="M18.4 9.6 C 20.2 7.6, 23.6 7.3, 25.6 9.4" stroke="#8E949B" strokeWidth={2.2} />
          {/* beak */}
          <path d="M17.2 12.2 L 6.5 14.9 L 17.4 15.4" fill="#9B8676" />
          {/* friendly eye with a highlight, and a little blush */}
          <g className="kio-eye">
            <circle cx="21.4" cy="12.3" r="2.3" fill="#FFFFFF" strokeWidth={0.8} />
            <circle cx="21.75" cy="12.55" r="1.2" fill={ink} stroke="none" />
            <circle cx="22.15" cy="12.05" r="0.42" fill="#FFFFFF" stroke="none" />
          </g>
          <ellipse cx="23.6" cy="15.6" rx="1.3" ry="0.8" fill="#F2A79D" stroke="none" />
        </g>
      </g>
    </svg>
  );
}
