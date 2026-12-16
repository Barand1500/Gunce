"use client";

import { motion } from "motion/react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { cn } from "@/lib/utils";

/** Mum mührün dalgalı kenarı (davet zarfındaki mühürle aynı aile) */
const EDGE =
  "M30 2c4 0 5 3 8 4s6-1 9 2 1 6 3 9 5 4 5 8-3 5-4 8 1 6-2 9-6 1-9 3-4 5-8 5-5-3-8-4-6 1-9-2-1-6-3-9-5-4-5-8 3-5 4-8-1-6 2-9 6-1 9-3 4-5 8-5z";

/**
 * Karar mührü: kırmızı mum, iç halka ve ortasında bir onay işareti.
 * stamp: ilk görünüşte yukarıdan basılır (bir kez), sonra hafifçe oturur.
 */
export function WaxSeal({ className, stamp = false, title }: { className?: string; stamp?: boolean; title?: string }) {
  const reduce = useReducedMotion();
  const anim = stamp && !reduce;
  return (
    <motion.span
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      title={title}
      className={cn("relative inline-grid shrink-0 place-items-center", className)}
      initial={anim ? { scale: 2.1, opacity: 0, rotate: -28, y: -10 } : false}
      animate={{ scale: 1, opacity: 1, rotate: -8, y: 0 }}
      transition={anim ? { type: "spring", stiffness: 520, damping: 17, mass: 0.9 } : { duration: 0 }}
    >
      <svg viewBox="0 0 60 60" className="size-full drop-shadow-[0_2px_3px_rgb(0_0_0/0.28)]">
        <path d={EDGE} fill="var(--seal)" transform="translate(0 1)" />
        <circle cx="30" cy="31" r="17" fill="none" stroke="var(--seal-ink)" strokeOpacity="0.4" strokeWidth="1.6" />
        <ellipse cx="22" cy="20" rx="7" ry="3.5" fill="white" opacity="0.2" transform="rotate(-30 22 20)" />
        <path d="M22 31.5l5.5 5.5L39 25" fill="none" stroke="var(--seal-ink)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {/* Basılınca etrafa yayılan ince halka */}
      {anim && (
        <motion.span
          aria-hidden
          className="absolute inset-0 rounded-full border-2 border-[var(--seal)]"
          initial={{ scale: 0.9, opacity: 0.55 }}
          animate={{ scale: 2, opacity: 0 }}
          transition={{ duration: 0.6, delay: 0.12, ease: "easeOut" }}
        />
      )}
    </motion.span>
  );
}
