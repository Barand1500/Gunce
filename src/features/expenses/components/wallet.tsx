"use client";

import { motion } from "motion/react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { Eye, EyeOff, Plus } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { playSlide } from "../sound";
import type { CompanyCard } from "../types";
import { CardFace } from "./bits";

/** Kutunun genişliği (yalnızca boyut değişince ölçülür; sürekli döngü yok) */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setW(el.clientWidth);
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

const PEEK = 46;
const POCKET = 128;
const SPRING = { type: "spring", stiffness: 260, damping: 21, mass: 0.9 } as const;

/**
 * Deri cüzdan: kartlar cepte üst üste durur, yalnızca üst şeritleri (ad + •••• 1234) görünür.
 * Karta dokununca yaylı bir hareketle cepten yukarı çıkar; ayrıntısı cüzdanın altında açılır.
 * Göz düğmesi tutarları gizler (yanında biri varken).
 */
export function Wallet({
  cards,
  spent,
  names,
  selected,
  onSelect,
  hidden,
  onToggleHidden,
  onAddCard,
}: {
  cards: CompanyCard[];
  spent: Record<string, number>;
  names: Record<string, string>;
  selected: string | null;
  onSelect: (id: string | null) => void;
  hidden: boolean;
  onToggleHidden: () => void;
  onAddCard?: () => void;
}) {
  const reduce = useReducedMotion();
  const [ref, width] = useWidth<HTMLDivElement>();
  const n = cards.length;
  const cardW = Math.max(0, Math.min(width - 28, 380));
  const cardH = cardW / 1.586;
  const sel = cards.findIndex((c) => c.id === selected);
  const stage = sel >= 0 ? cardH + 18 : 0;
  const slot = (i: number) => stage + 20 + i * PEEK;
  const pocketTop = slot(Math.max(n, 1)) + 2;
  const height = pocketTop + POCKET;
  const front = sel >= 0 ? cards[sel] : cards[n - 1];
  const t = reduce ? { duration: 0 } : SPRING;

  const pick = (id: string) => {
    const next = id === selected ? null : id;
    if (next) playSlide();
    onSelect(next);
  };

  // Cebin kavisli ağzı ve dikişi (ölçülen genişlikte çizilir, esnemez)
  const dip = 26;
  const mouth = `M0,0 Q${width / 2},${dip * 2} ${width},0`;

  return (
    <div ref={ref} className="relative mx-auto w-full max-w-[26rem]">
      {width > 0 && (
        <motion.div className="relative" initial={false} animate={{ height }} transition={t} style={{ height }}>
          {/* Cüzdanın iç yüzü */}
          <motion.div
            aria-hidden
            className="absolute inset-x-0 bottom-0 rounded-[26px] bg-wallet-deep"
            initial={false}
            animate={{ top: stage }}
            transition={t}
            style={{
              top: stage,
              boxShadow: "inset 0 10px 24px -12px var(--plastic-shade), 0 18px 40px -22px var(--plastic-shade)",
              backgroundImage:
                "radial-gradient(140% 70% at 50% 0%, color-mix(in oklab, var(--wallet) 70%, transparent), transparent 70%)",
            }}
          />

          {/* Kartlar */}
          <div className="absolute inset-0 overflow-hidden rounded-b-[26px]">
            {cards.map((c, i) => {
              const out = i === sel;
              const s = spent[c.id] ?? 0;
              return (
                <motion.button
                  key={c.id}
                  type="button"
                  onClick={() => pick(c.id)}
                  aria-pressed={out}
                  aria-label={`${c.name}, son dört hane ${c.last4}, ${names[c.holderId] ?? ""}${out ? " (açık)" : ""}`}
                  className="absolute left-1/2 rounded-[14px] text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-wallet-deep"
                  style={{ width: cardW, marginLeft: -cardW / 2, zIndex: out ? 40 : 10 + i, top: 0 }}
                  initial={false}
                  animate={{
                    y: out ? 0 : slot(i),
                    scale: out ? 1 : 0.985 - (n - 1 - i) * 0.006,
                    rotate: out ? -1.2 : 0,
                  }}
                  whileHover={out || reduce ? undefined : { y: slot(i) - 8 }}
                  whileTap={reduce ? undefined : { scale: 0.98 }}
                  transition={t}
                >
                  <CardFace
                    card={c}
                    holder={names[c.holderId]}
                    spent={s}
                    heat={c.monthlyLimit ? s / c.monthlyLimit : 0}
                  />
                </motion.button>
              );
            })}
          </div>

          {/* Cebin ön yüzü: kavisli ağız, kesik çizgi dikiş */}
          <motion.div
            className="pointer-events-none absolute inset-x-0 z-50"
            initial={false}
            animate={{ top: pocketTop }}
            transition={t}
            style={{ top: pocketTop, height: POCKET }}
          >
            <svg width={width} height={POCKET} className="absolute inset-0 block" aria-hidden>
              <defs>
                <linearGradient id="wallet-front" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="var(--wallet)" />
                  <stop offset="1" stopColor="color-mix(in oklab, var(--wallet) 82%, var(--wallet-deep))" />
                </linearGradient>
              </defs>
              <path
                d={`${mouth} L${width},${POCKET - 26} Q${width},${POCKET} ${width - 26},${POCKET} L26,${POCKET} Q0,${POCKET} 0,${POCKET - 26} Z`}
                fill="url(#wallet-front)"
                style={{
                  filter: "drop-shadow(0 -6px 10px color-mix(in oklab, var(--plastic-shade) 45%, transparent))",
                }}
              />
              <path
                d={`M0,1 Q${width / 2},${dip * 2 + 2} ${width},1`}
                fill="none"
                stroke="var(--wallet-deep)"
                strokeOpacity="0.35"
                strokeWidth="2"
              />
              <path
                d={`M14,${12} Q${width / 2},${dip * 2 + 12} ${width - 14},${12}`}
                fill="none"
                stroke="var(--wallet-stitch)"
                strokeOpacity="0.75"
                strokeWidth="1.6"
                strokeDasharray="7 6"
                strokeLinecap="round"
              />
              <rect
                x="12"
                y="12"
                width={width - 24}
                height={POCKET - 24}
                rx="16"
                fill="none"
                stroke="var(--wallet-stitch)"
                strokeOpacity="0.35"
                strokeWidth="1.4"
                strokeDasharray="7 6"
                style={{ clipPath: `inset(${dip + 20}px 0 0 0)` }}
              />
            </svg>
            <div className="pointer-events-auto absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 px-6 pb-5 text-wallet-ink">
              <div className="min-w-0">
                {front ? (
                  <>
                    <p className="truncate font-display text-base leading-tight font-semibold">
                      {names[front.holderId] ?? "—"}
                    </p>
                    <p className="font-mono text-xs tracking-[0.2em] opacity-75">•••• {front.last4}</p>
                  </>
                ) : (
                  <p className="text-sm opacity-80">Cüzdan boş</p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {onAddCard && (
                  <button
                    type="button"
                    onClick={onAddCard}
                    className="flex h-9 items-center gap-1 rounded-full border border-wallet-stitch/40 px-3 text-xs font-medium transition-colors hover:bg-wallet-ink/10"
                  >
                    <Plus className="size-3.5" /> Kart
                  </button>
                )}
                <button
                  type="button"
                  onClick={onToggleHidden}
                  aria-pressed={hidden}
                  aria-label={hidden ? "Tutarları göster" : "Tutarları gizle"}
                  title={hidden ? "Tutarları göster" : "Tutarları gizle"}
                  className={cn(
                    "grid size-9 place-items-center rounded-full border border-wallet-stitch/40 transition-colors hover:bg-wallet-ink/10",
                    hidden && "bg-wallet-ink/15",
                  )}
                >
                  {hidden ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </div>
  );
}
