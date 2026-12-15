"use client";

import { motion } from "motion/react";
import { GunceMark } from "@/components/brand/gunce-logo";
import { cn } from "@/lib/utils";

/**
 * Mumla mühürlenmiş zarf. `open` olunca mühür ikiye ayrılıp düşer, kapak açılır,
 * içindeki mektup yukarı kayar. Davet ekranında ve "davet gönderildi" anında kullanılır.
 * Renkler: --envelope, --envelope-shade, --seal, --seal-ink, --paper.
 */
export function Envelope({
  open = false,
  className,
  onSeal,
  sealLabel,
  pulse = false,
  stamp,
}: {
  open?: boolean;
  className?: string;
  /** Mühre dokununca (verilirse mühür bir düğme olur) */
  onSeal?: () => void;
  sealLabel?: string;
  /** Mühür hafifçe nabız atsın ("dokun" ipucu) */
  pulse?: boolean;
  /** Mühür bu gecikmeyle (sn) yukarıdan basılır */
  stamp?: number;
}) {
  return (
    <div className={cn("relative aspect-[1.55] [perspective:900px]", className)}>
      {/* Arka yüz */}
      <div
        className="absolute inset-0 rounded-[10px]"
        style={{ background: "var(--envelope-shade)", boxShadow: "0 30px 60px -28px rgb(0 0 0 / 0.55)" }}
      />

      {/* Kapak (açıkken mektubun arkasına geçer) */}
      <motion.svg
        viewBox="0 0 155 62"
        preserveAspectRatio="none"
        className="absolute inset-x-0 top-0 h-[62%] w-full origin-top overflow-visible"
        initial={false}
        animate={{ rotateX: open ? 180 : 0, zIndex: open ? 1 : 30 }}
        transition={{
          rotateX: { duration: 0.55, delay: open ? 0.25 : 0, ease: [0.65, 0, 0.35, 1] },
          zIndex: { duration: 0, delay: open ? 0.5 : 0 },
        }}
        aria-hidden
      >
        <path d="M2 0 H153 Q155 0 153.5 2 L80 59 Q77.5 61 75 59 L1.5 2 Q0 0 2 0Z" fill="var(--envelope)" />
        <path d="M2 0 L77.5 58 L153 0" fill="none" stroke="var(--envelope-shade)" strokeWidth="0.8" opacity="0.8" />
      </motion.svg>

      {/* Mektup */}
      <motion.div
        className="absolute inset-x-[7%] top-[6%] bottom-[8%] z-10 rounded-[4px] px-[9%] pt-[9%]"
        style={{ background: "var(--paper)", boxShadow: "0 1px 0 var(--paper-edge), 0 8px 18px -12px rgb(0 0 0 / 0.4)" }}
        initial={false}
        animate={{ y: open ? "-46%" : "0%" }}
        transition={{ duration: 0.7, delay: open ? 0.55 : 0, ease: [0.22, 1, 0.36, 1] }}
        aria-hidden
      >
        {/* Mektubun ilk satırları */}
        <div className="space-y-[7%]">
          <span className="block h-[3px] w-[38%] rounded-full" style={{ background: "var(--paper-ink)", opacity: 0.55 }} />
          {[92, 84, 88, 60].map((w, i) => (
            <span key={i} className="block h-[2px] rounded-full" style={{ width: `${w}%`, background: "var(--paper-line)" }} />
          ))}
        </div>
      </motion.div>

      {/* Ön cep: yanlar ve alt — mektubun önünde */}
      <svg viewBox="0 0 155 100" preserveAspectRatio="none" className="absolute inset-0 z-20 size-full" aria-hidden>
        <path
          d="M0 4 Q0 0 3 2 L77.5 57 L152 2 Q155 0 155 4 V96 Q155 100 151 100 H4 Q0 100 0 96Z"
          fill="var(--envelope)"
        />
        <path d="M1 99 L66 49 M154 99 L89 49" stroke="var(--envelope-shade)" strokeWidth="0.8" fill="none" />
      </svg>

      {/* Mühür */}
      <motion.div
        className="absolute top-[50%] left-1/2 z-40 aspect-square w-[21%] -translate-x-1/2 -translate-y-1/2"
        initial={stamp === undefined ? false : { scale: 2.4, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: stamp ?? 0, type: "spring", stiffness: 520, damping: 22 }}
      >
        {[0, 1].map((half) => (
          <motion.div
            key={half}
            className="absolute inset-0"
            style={{ clipPath: half ? "polygon(52% 0, 100% 0, 100% 100%, 46% 100%, 56% 60%, 44% 38%)" : "polygon(0 0, 52% 0, 44% 38%, 56% 60%, 46% 100%, 0 100%)" }}
            initial={false}
            animate={
              open
                ? { x: half ? 26 : -26, y: 70, rotate: half ? 38 : -42, opacity: 0 }
                : { x: 0, y: 0, rotate: 0, opacity: 1 }
            }
            transition={{ duration: open ? 0.6 : 0, ease: [0.55, 0, 1, 0.45] }}
          >
            <Seal pulse={pulse && !open} />
          </motion.div>
        ))}
        {onSeal && !open && (
          <button
            type="button"
            onClick={onSeal}
            aria-label={sealLabel ?? "Mührü kır"}
            className="absolute -inset-3 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          />
        )}
      </motion.div>
    </div>
  );
}

/** Mum mühür: dalgalı kenar, iç halka ve Günce "G"si */
function Seal({ pulse }: { pulse: boolean }) {
  return (
    <motion.div
      className="relative grid size-full place-items-center"
      animate={pulse ? { scale: [1, 1.06, 1] } : { scale: 1 }}
      transition={pulse ? { duration: 1.8, repeat: Infinity, ease: "easeInOut" } : undefined}
    >
      <svg viewBox="0 0 60 60" className="absolute inset-0 size-full drop-shadow-[0_3px_4px_rgb(0_0_0/0.35)]" aria-hidden>
        <path
          d="M30 2c4 0 5 3 8 4s6-1 9 2 1 6 3 9 5 4 5 8-3 5-4 8 1 6-2 9-6 1-9 3-4 5-8 5-5-3-8-4-6 1-9-2-1-6-3-9-5-4-5-8 3-5 4-8-1-6 2-9 6-1 9-3 4-5 8-5z"
          fill="var(--seal)"
          transform="translate(0 1)"
        />
        <circle cx="30" cy="31" r="17" fill="none" stroke="var(--seal-ink)" strokeOpacity="0.35" strokeWidth="1.4" />
        <ellipse cx="22" cy="20" rx="7" ry="3.5" fill="white" opacity="0.18" transform="rotate(-30 22 20)" />
      </svg>
      <span className="relative text-[var(--seal-ink)]" style={{ width: "46%" }}>
        <GunceMark size={64} tone="light" className="size-full" />
      </span>
    </motion.div>
  );
}
