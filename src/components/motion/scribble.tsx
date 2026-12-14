"use client";

import { motion } from "motion/react";
import { cn } from "@/lib/utils";

const PATH =
  "M 10 16.91 s 79.8 -11.36 98.1 -11.34 c 22.2 0.02 -47.82 14.25 -33.39 22.02 c 12.61 6.77 124.18 -27.98 133.31 -17.28 c 7.52 8.38 -26.8 20.02 4.61 22.05 c 24.55 1.93 113.37 -20.36 113.37 -20.36";

/**
 * Elle karalanmış üstü çizili yazı — bir iş bitince metnin üzerinden kalem geçer.
 * `initial={false}`: sayfa ilk açıldığında zaten bitmiş işler animasyonsuz çizili görünür.
 */
export function Scribble({ done, children, className }: { done: boolean; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("relative inline-block", className)}>
      <span className={cn("transition-colors duration-500", done && "text-muted-foreground")}>{children}</span>
      <svg
        viewBox="0 0 340 32"
        preserveAspectRatio="none"
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-0 h-[1.4em] w-full -translate-y-1/2 overflow-visible"
      >
        <motion.path
          d={PATH}
          vectorEffect="non-scaling-stroke"
          strokeWidth={2}
          strokeLinecap="round"
          fill="none"
          className="stroke-foreground/80"
          initial={false}
          animate={{ pathLength: done ? 1 : 0, opacity: done ? 1 : 0 }}
          transition={{ pathLength: { duration: 0.9, ease: "easeInOut" }, opacity: { duration: 0.01, delay: done ? 0 : 0.9 } }}
        />
      </svg>
    </span>
  );
}
