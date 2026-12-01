"use client";

import { motion, useReducedMotion } from "framer-motion";

/** Subtle fade-up on scroll. Renders statically when the user prefers reduced motion. */
export function FadeUp({
  children,
  delay = 0,
  className,
  as = "div",
  id,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
  as?: "div" | "li" | "article";
  id?: string;
}) {
  const reduce = useReducedMotion();
  const Comp = motion[as];
  if (reduce) {
    const Tag = as;
    return <Tag id={id} className={className}>{children}</Tag>;
  }
  return (
    <Comp
      id={id}
      className={className}
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -60px 0px" }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1], delay }}
    >
      {children}
    </Comp>
  );
}
