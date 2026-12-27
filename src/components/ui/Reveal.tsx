import { motion } from "framer-motion";
import type { ReactNode } from "react";

/**
 * Scroll-triggered entrance wrapper (rise + de-blur). Use for section
 * blocks on long pages (Guide, Privacy, Marketplace). Falls back to a
 * plain fade when the user prefers reduced motion (handled globally
 * in index.css for CSS motion; framer-motion durations stay short).
 */
export function Reveal({
  children,
  delay = 0,
  className = "",
  as = "div",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  as?: "div" | "section" | "article";
}) {
  const MotionTag = (motion as any)[as] ?? motion.div;
  return (
    <MotionTag
      className={className}
      initial={{ opacity: 0, y: 18, filter: "blur(4px)" }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </MotionTag>
  );
}
