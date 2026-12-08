/**
 * Subtle fade-up as the block scrolls into view. Pure CSS (`.fade-up` in globals.css, a
 * scroll-driven animation), so it ships no JavaScript and never hides content that is already
 * on screen when the page loads. Static when the visitor prefers reduced motion.
 */
export function FadeUp({
  children,
  delay = 0,
  className,
  as: Tag = "div",
  id,
}: {
  children: React.ReactNode;
  /** Seconds in the old API; now a small stagger in how far into view the block must be. */
  delay?: number;
  className?: string;
  as?: "div" | "li" | "article";
  id?: string;
}) {
  return (
    <Tag id={id} className={className ? `fade-up ${className}` : "fade-up"} style={delay ? ({ "--fd": Math.min(delay, 0.3) } as React.CSSProperties) : undefined}>
      {children}
    </Tag>
  );
}
