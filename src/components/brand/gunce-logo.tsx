"use client";

import { motion } from "motion/react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { useId } from "react";
import { cn } from "@/lib/utils";
import { ease } from "@/theme/motion";

/**
 * Günce logosu — "G" harfi ufuktan doğan bir güneş yayıdır.
 *  • Yay  : G'nin gövdesi (güneşin yolu)
 *  • Çizgi: G'nin kolu = ufuk
 *  • Nokta: yayın ucunda doğan güneş
 *
 * Renkler token'lardan (--sunset-*) gelir; `tone="light"` koyu/gradyan zeminler içindir.
 */

// Yay: merkez (24,24), r=15 — açı -40°'den saat yönünün tersine 320° dönerek 0°'ye
const ARC = "M35.49 14.36 A15 15 0 1 0 39 24";
const HORIZON = "M39 24 H25.5";
const SUN = { cx: 35.49, cy: 14.36 };

type Props = {
  size?: number;
  animated?: boolean;
  delay?: number;
  tone?: "brand" | "light";
  className?: string;
};

export function GunceMark({ size = 40, animated = false, delay = 0, tone = "brand", className }: Props) {
  const id = useId().replace(/:/g, "");
  const reduce = useReducedMotion();
  const play = animated && !reduce;

  const stroke = tone === "light" ? "currentColor" : `url(#g-${id})`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      className={cn("shrink-0 overflow-visible", className)}
      aria-hidden
    >
      <defs>
        <linearGradient id={`g-${id}`} x1="8" y1="40" x2="40" y2="8" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="var(--sunset-4)" />
          <stop offset="0.55" stopColor="var(--sunset-2)" />
          <stop offset="1" stopColor="var(--sunset-1)" />
        </linearGradient>
        <radialGradient id={`s-${id}`}>
          <stop offset="0" stopColor="var(--sunset-3)" />
          <stop offset="1" stopColor="var(--sunset-1)" />
        </radialGradient>
      </defs>

      <motion.path
        d={ARC}
        stroke={stroke}
        strokeWidth={5}
        strokeLinecap="round"
        initial={play ? { pathLength: 0, opacity: 0 } : false}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 1.1, delay, ease: ease.inOut }}
      />
      <motion.path
        d={HORIZON}
        stroke={stroke}
        strokeWidth={5}
        strokeLinecap="round"
        initial={play ? { pathLength: 0 } : false}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.45, delay: delay + 0.95, ease: ease.out }}
      />

      {/* Güneş parıltısı */}
      {play && (
        <motion.circle
          cx={SUN.cx}
          cy={SUN.cy}
          r={6}
          fill="var(--sunset-3)"
          initial={{ scale: 0, opacity: 0.7 }}
          animate={{ scale: [0, 2.6], opacity: [0.6, 0] }}
          transition={{ duration: 1, delay: delay + 1.25, ease: ease.out }}
          style={{ transformOrigin: `${SUN.cx}px ${SUN.cy}px` }}
        />
      )}
      <motion.circle
        cx={SUN.cx}
        cy={SUN.cy}
        r={4.2}
        fill={tone === "light" ? "var(--sunset-3)" : `url(#s-${id})`}
        initial={play ? { scale: 0, y: 6 } : false}
        animate={{ scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 380, damping: 14, delay: delay + 1.15 }}
        style={{ transformOrigin: `${SUN.cx}px ${SUN.cy}px` }}
      />
    </svg>
  );
}

/** Logo + "Günce" yazısı. Harfler animasyonla sırayla belirir. */
export function GunceLogo({
  size = 36,
  animated = false,
  delay = 0,
  tone = "brand",
  className,
  wordmarkClassName,
}: Props & { wordmarkClassName?: string }) {
  const reduce = useReducedMotion();
  const play = animated && !reduce;
  const letters = "Günce".split("");

  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <GunceMark size={size} animated={animated} delay={delay} tone={tone} />
      <span
        className={cn("font-display font-semibold tracking-tight", wordmarkClassName)}
        style={{ fontSize: size * 0.72, lineHeight: 1 }}
        aria-label="Günce"
      >
        {letters.map((l, i) => (
          <motion.span
            key={i}
            className="inline-block"
            initial={play ? { opacity: 0, y: "0.4em", filter: "blur(4px)" } : false}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 0.6, delay: delay + 0.6 + i * 0.06, ease: ease.out }}
            aria-hidden
          >
            {l}
          </motion.span>
        ))}
      </span>
    </div>
  );
}
