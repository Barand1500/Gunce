"use client";

import { motion } from "motion/react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { Camera, CreditCard, ImageIcon, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";
import { shortDay, type Category, type CompanyCard, type ExpenseView } from "../types";
import { Money, PAPER_SHADOW, Stamp, zigzag } from "./bits";

/** Kimlikten küçük, sabit bir eğim: fişler masaya atılmış gibi */
function tilt(id: string) {
  let h = 0;
  for (const c of id) h = (h * 33 + c.charCodeAt(0)) >>> 0;
  return ((h % 11) - 5) / 6;
}

/**
 * Bir harcama = bir termal fiş şeridi. Kenarları yırtık (zikzak), kâğıt her temada hafif kirli beyaz,
 * yazı monospace. Fişi yoksa sağ üstte kıvrık "fiş eksik" köşesi.
 */
export function ReceiptStrip({
  e,
  card,
  category,
  person,
  fresh,
  onOpen,
  onReceipt,
}: {
  e: ExpenseView;
  card?: CompanyCard;
  category?: Category;
  /** Kendisi değilse harcamayı yapanın adı */
  person?: string;
  /** Yeni eklendi: yazıcıdan çıkar gibi açılır */
  fresh?: boolean;
  onOpen: () => void;
  onReceipt: () => void;
}) {
  const reduce = useReducedMotion();
  const dim = e.status === "REJECTED";
  return (
    <motion.li
      layout={!reduce}
      initial={fresh && !reduce ? { y: -14 } : false}
      animate={{ y: 0 }}
      transition={{ duration: fresh ? 0.9 : 0.3, ease: [0.2, 0.7, 0.2, 1] }}
      className="relative list-none"
      style={{ rotate: `${tilt(e.id)}deg` }}
    >
      {/* Gölge maskeli kâğıdın dışında: maske kendi gölgesini de keserdi, zikzak açık temada zeminde kaybolurdu */}
      <div style={PAPER_SHADOW}>
        <motion.div
          initial={fresh && !reduce ? { clipPath: "inset(0 0 100% 0)" } : false}
          animate={{ clipPath: "inset(0 0 0% 0)" }}
          transition={{ duration: fresh ? 0.9 : 0.3, ease: [0.2, 0.7, 0.2, 1] }}
        >
          <div
            className="relative bg-thermal px-4 pt-5 pb-6 font-mono text-[12.5px] leading-snug text-thermal-ink"
            style={zigzag(5)}
          >
            <button
              type="button"
              onClick={onOpen}
              className="absolute inset-0 z-0 cursor-pointer"
              aria-label={`${e.merchant} harcamasını aç`}
            />
            <div className="pointer-events-none relative z-10">
              <div
                className={cn(
                  "flex items-baseline justify-between gap-2 text-[11px] tracking-wide uppercase opacity-70",
                  !e.receipt && "pr-7",
                )}
              >
                <span>{shortDay(e.date)}</span>
                <span className="flex items-center gap-1">
                  {e.kind === "CARD" ? <CreditCard className="size-3" /> : <Wallet className="size-3" />}
                  {e.kind === "CARD" ? (card ? `${card.name.slice(0, 14)} ${card.last4}` : "Kart") : "Cepten"}
                </span>
              </div>
              <div className="my-2 border-t border-dashed border-thermal-ink/30" />
              <p className={cn("truncate text-[13.5px] font-semibold", dim && "line-through")}>{e.merchant}</p>
              <p className="mt-0.5 truncate text-[11.5px] opacity-75">
                {category ? `${category.emoji} ${category.label}` : e.category}
                {person ? ` · ${person}` : ""}
              </p>
              {e.note && <p className="mt-1 line-clamp-2 text-[11.5px] opacity-70">“{e.note}”</p>}
              {e.status === "REJECTED" && e.decisionNote && (
                <p className="mt-1 line-clamp-2 text-[11.5px] text-warning">↳ {e.decisionNote}</p>
              )}
              <div className="my-2 border-t border-dashed border-thermal-ink/30" />
              <div className="flex items-end justify-between gap-2">
                <Stamp status={e.status} />
                {e.receipt ? (
                  <button
                    type="button"
                    onClick={onReceipt}
                    className="pointer-events-auto flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10.5px] tracking-wider uppercase opacity-60 transition-opacity hover:bg-thermal-ink/8 hover:opacity-100"
                    aria-label="Fiş fotoğrafını gör"
                  >
                    <ImageIcon className="size-3" /> fiş
                  </button>
                ) : (
                  <span className="flex items-center gap-1 text-[10.5px] font-bold tracking-wider text-destructive uppercase">
                    <Camera className="size-3" /> fiş eksik
                  </span>
                )}
                <Money kurus={e.amount} thermal className="ml-auto text-base font-bold" />
              </div>
            </div>
          </div>
        </motion.div>
      </div>
      {!e.receipt && (
        // Kıvrık köşe: fişi eksik kâğıdın ucu kıvrılmış
        <span
          aria-hidden
          className="pointer-events-none absolute top-[5px] right-0 z-20 size-9"
          style={{
            background:
              "linear-gradient(225deg, var(--background) 50%, color-mix(in oklab, var(--destructive) 22%, var(--thermal)) 50%)",
            boxShadow: "-3px 3px 6px -3px color-mix(in oklab, var(--plastic-shade) 45%, transparent)",
            borderBottomLeftRadius: 4,
          }}
        />
      )}
    </motion.li>
  );
}
