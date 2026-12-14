"use client";

import { motion } from "motion/react";
import { ease } from "@/theme/motion";

/** Sayfa geçişi: her gezinmede içerik hafifçe yukarı kayarak belirir. */
export default function PanelTemplate({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: ease.out }}
    >
      {children}
    </motion.div>
  );
}
