"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { celebrationLine } from "@/lib/format";
import type { Celebration } from "../profile";

/** Kutlama cümlesi: bugünse kutlama, yaklaşıyorsa "… 2 gün sonra" */
function stickerText(c: Celebration, own: boolean, first: string) {
  if (c.inDays === 0) {
    if (own) return c.kind === "birthday" ? "İyi ki doğdun!" : `Günce'deki ${c.years}. yılın kutlu olsun!`;
    return celebrationLine(c, first);
  }
  const what =
    c.kind === "birthday" ? `Doğum günü${own ? "n" : ""}` : `Günce'deki ${c.years}. yılı${own ? "n" : ""}`;
  return `${what} ${c.inDays === 1 ? "yarın" : `${c.inDays} gün sonra`}`;
}

/**
 * Avatarın köşesine yapışık küçük çıkartma (🎂 / 🎉). Üzerine gelince ya da dokununca
 * bir balonda ne olduğu yazar; yazı satırı kalabalığı yerine tek bir tatlı dokunuş.
 */
export function CelebrationSticker({ c, own, first }: { c: Celebration; own: boolean; first: string }) {
  const [open, setOpen] = useState(false);
  const text = stickerText(c, own, first);
  return (
    <span
      className="absolute -right-1.5 -bottom-1 z-10"
      onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setOpen(false)}
    >
      <motion.button
        type="button"
        onClick={() => setOpen((v) => !v)}
        onBlur={() => setOpen(false)}
        aria-label={text}
        initial={{ scale: 0, rotate: -40 }}
        animate={{ scale: 1, rotate: 12 }}
        whileHover={{ rotate: -6, scale: 1.08 }}
        transition={{ type: "spring", stiffness: 420, damping: 14, delay: 0.35 }}
        className="grid size-9 place-items-center rounded-full bg-card text-lg leading-none shadow-[0_6px_16px_-6px_rgb(var(--shadow-color)/0.45)] ring-[3px] ring-card"
      >
        <span aria-hidden>{c.kind === "birthday" ? "🎂" : "🎉"}</span>
      </motion.button>
      <AnimatePresence>
        {open && (
          <motion.span
            role="tooltip"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.14 }}
            className="pointer-events-none absolute top-full left-1/2 mt-2 -translate-x-1/2 rounded-lg bg-foreground px-2.5 py-1.5 text-xs whitespace-nowrap text-background shadow-lg"
          >
            {text}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}
