"use client";

import { motion } from "motion/react";
import { GunceMark } from "@/components/brand/gunce-logo";
import { greeting } from "@/lib/utils";
import { ease } from "@/theme/motion";

/** Giriş başarılı: ekran gün doğumu gibi ışıkla dolar, ardından panele geçilir. */
export function SuccessOverlay() {
  return (
    <motion.div
      className="grain fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 text-brand-foreground"
      style={{
        background: "radial-gradient(circle at 50% 60%, var(--sunset-3), var(--sunset-1) 30%, var(--sunset-2) 60%, var(--sunset-4))",
      }}
      initial={{ clipPath: "circle(0% at 50% 100%)" }}
      animate={{ clipPath: "circle(150% at 50% 100%)" }}
      transition={{ duration: 0.9, ease: ease.inOut }}
    >
      <motion.div
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.35, duration: 0.7, ease: ease.out }}
      >
        <GunceMark size={72} animated tone="light" delay={0.3} />
      </motion.div>
      <motion.p
        className="font-display text-3xl font-semibold tracking-tight"
        initial={{ opacity: 0, y: 12, filter: "blur(6px)" }}
        animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
        transition={{ delay: 0.8, duration: 0.6, ease: ease.out }}
      >
        {greeting()}
      </motion.p>
    </motion.div>
  );
}
