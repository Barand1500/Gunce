"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { GunceLogo } from "./gunce-logo";
import { markIntroDone } from "./intro";
import { ease } from "@/theme/motion";

const KEY = "gunce-splash";
const DURATION_MS = 2300;

/**
 * Açılış animasyonu — oturum başına bir kez oynar.
 * Daha önce oynadıysa layout'taki küçük betik <html data-splash-seen> ekler ve
 * CSS ile hiç görünmez (yanıp sönme olmaz).
 */
export function Splash() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    // Karar, sayfa yüklenmeden önce çalışan betiğin koyduğu işaretten okunur;
    // böylece effect iki kez çalışsa da (StrictMode) sonuç değişmez.
    const skip = document.documentElement.dataset.splashSeen === "1";
    try {
      sessionStorage.setItem(KEY, "1");
    } catch {}
    // Daha önce görüldüyse CSS zaten gizliyor; hemen kaldır ve sayfayı başlat.
    const t = setTimeout(
      () => {
        setVisible(false);
        markIntroDone();
      },
      skip ? 0 : DURATION_MS,
    );
    return () => clearTimeout(t);
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="splash"
          className="splash grain fixed inset-0 z-[100] flex items-center justify-center bg-background"
          exit={{ clipPath: "circle(0% at 50% 50%)", opacity: 0.6 }}
          initial={{ clipPath: "circle(150% at 50% 50%)" }}
          transition={{ duration: 0.8, ease: ease.inOut }}
        >
          {/* Ufukta doğan ışık */}
          <motion.div
            className="pointer-events-none absolute top-1/2 left-1/2 h-[60vmin] w-[60vmin] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
            style={{
              background: "radial-gradient(circle, var(--sunset-3), var(--sunset-1) 40%, transparent 70%)",
            }}
            initial={{ opacity: 0, scale: 0.4 }}
            animate={{ opacity: 0.35, scale: 1 }}
            transition={{ duration: 1.8, ease: ease.out }}
          />

          <div className="relative flex flex-col items-center gap-6">
            <GunceLogo size={64} animated />
            <motion.div
              className="h-px w-40 origin-center bg-gradient-to-r from-transparent via-primary to-transparent"
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ duration: 1, delay: 1.1, ease: ease.out }}
            />
            <motion.p
              className="font-serif text-lg text-muted-foreground italic"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 1.35, ease: ease.out }}
            >
              Her gün, bir iz.
            </motion.p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** <head> içine konur: splash daha önce görüldüyse ilk boyamadan önce gizler. */
export const splashScript = `try{if(sessionStorage.getItem("${KEY}")==="1"||matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.dataset.splashSeen="1"}catch(e){}`;
