/**
 * Günce — animasyon değerleri (tek kaynak).
 * Bileşenler süre/eğri değerlerini buradan alır; böylece tüm uygulama aynı "ritimde" hareket eder.
 */
import type { Transition } from "motion/react";

export const ease = {
  out: [0.22, 1, 0.36, 1],
  inOut: [0.65, 0, 0.35, 1],
  in: [0.55, 0, 1, 0.45],
} as const;

export const duration = {
  fast: 0.18,
  base: 0.35,
  slow: 0.7,
  intro: 1.6,
} as const;

export const spring = {
  soft: { type: "spring", stiffness: 260, damping: 30 },
  snappy: { type: "spring", stiffness: 420, damping: 32 },
  bouncy: { type: "spring", stiffness: 380, damping: 18 },
} satisfies Record<string, Transition>;

/** Alt alta gelen öğeleri sırayla göstermek için. */
export const stagger = (delayChildren = 0, staggerChildren = 0.06) => ({
  hidden: {},
  show: { transition: { delayChildren, staggerChildren } },
});

export const fadeUp = {
  hidden: { opacity: 0, y: 14, filter: "blur(6px)" },
  show: {
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: { duration: duration.slow, ease: ease.out },
  },
};
