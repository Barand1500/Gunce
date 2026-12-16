"use client";

import { motion } from "motion/react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { cn } from "@/lib/utils";

/** Hücre yüksekliği (em). Büyük puntolarda glifin komşu hücreye taşmaması için 1'den büyük. */
const H = 1.25;

/** Rakamlar sayaç gibi dönerek yerine oturur (ör. günün tarihi, istatistikler). */
export function RollingNumber({
  value,
  className,
  delay = 0,
  pad = 0,
}: {
  value: number;
  className?: string;
  delay?: number;
  pad?: number;
}) {
  const reduce = useReducedMotion();
  const digits = String(value).padStart(pad, "0").split("");

  return (
    <span className={cn("inline-flex tabular-nums", className)} style={{ lineHeight: `${H}em` }} aria-label={String(value)}>
      {digits.map((d, i) => (
        <span
          key={i}
          className="relative inline-block"
          style={{
            height: `${H}em`,
            // Yalnızca dikeyde kırp: sıkı harf aralığında (tracking-tighter) rakamın yanları
            // hücre genişliğini aşar. Yan boşluk + eksi kenar boşluğu, maskenin de glifi
            // kesmemesini sağlar (maske kutunun dışını gizler).
            overflowX: "visible",
            overflowY: "clip",
            paddingInline: "0.1em",
            marginInline: "-0.1em",
            // Kenarlarda yumuşak geçiş: dönerken rakamlar kaybolarak girer/çıkar
            maskImage: "linear-gradient(transparent, black 18%, black 82%, transparent)",
          }}
          aria-hidden
        >
          <motion.span
            className="flex flex-col"
            initial={reduce ? false : { y: "0em" }}
            animate={{ y: `-${(Number(d) + 10) * H}em` }}
            transition={{ type: "spring", stiffness: 60, damping: 16, delay: delay + i * 0.12 }}
          >
            {/* İki tur 0-9: daha uzun, daha akıcı bir dönüş */}
            {Array.from({ length: 20 }, (_, n) => (
              <span key={n} className="block" style={{ height: `${H}em` }}>
                {n % 10}
              </span>
            ))}
          </motion.span>
        </span>
      ))}
    </span>
  );
}
