"use client";

import { AnimatePresence, motion } from "motion/react";
import { RotateCcw, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { RollingNumber } from "@/components/motion/rolling-number";
import { cn } from "@/lib/utils";
import { playChime, playPop } from "../sound";
import { Confetti } from "@/components/motion/confetti";

const COLS = 6;
const ROWS = 4;
const TOTAL = COLS * ROWS;

/** Parlak, cam gibi balon: token'lardan karıştırılmış radyal gradyanlar. */
const bubbleStyle: React.CSSProperties = {
  background: [
    // üst parlama
    "radial-gradient(ellipse 34% 22% at 38% 26%, color-mix(in srgb, white 92%, transparent) 0%, transparent 100%)",
    // alt yansıma
    "radial-gradient(ellipse 40% 14% at 50% 80%, color-mix(in srgb, white 55%, transparent) 0%, transparent 100%)",
    // gövde
    "radial-gradient(circle at 45% 35%, color-mix(in srgb, var(--card) 70%, var(--muted-foreground)) 0%, color-mix(in srgb, var(--muted-foreground) 75%, var(--foreground)) 78%, color-mix(in srgb, var(--foreground) 70%, var(--muted-foreground)) 100%)",
  ].join(","),
  boxShadow:
    "inset 0 -3px 6px color-mix(in srgb, var(--foreground) 30%, transparent), inset 0 2px 3px color-mix(in srgb, white 50%, transparent), 0 4px 10px -3px rgb(var(--shadow-color) / 0.35)",
};

/** Patlamış balonun yassı kalıntısı ve çatlak çizgileri. */
const CRACKS = [
  "M8 14 l4 -3 l3 4 l4 -4 l3 3",
  "M9 10 l3 4 l3 -3 l2 5 l4 -4",
  "M7 13 l5 1 l2 -4 l4 5 l4 -3",
  "M10 9 l2 5 l4 -2 l1 5 l4 -1",
];

export function BubbleWrap({ onPop, teamTotal }: { onPop: () => void; teamTotal: number }) {
  const [popped, setPopped] = useState<boolean[]>(() => Array(TOTAL).fill(false));
  const [sheet, setSheet] = useState(0);
  const [muted, setMuted] = useState(false);
  const [celebrate, setCelebrate] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const count = popped.filter(Boolean).length;

  useEffect(() => () => clearTimeout(timer.current), []);

  const pop = (i: number) => {
    if (popped[i]) return;
    if (!muted) playPop();
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.(8);
    onPop();
    const next = popped.slice();
    next[i] = true;
    setPopped(next);
    if (next.every(Boolean)) {
      if (!muted) setTimeout(playChime, 120);
      setCelebrate((c) => c + 1);
      timer.current = setTimeout(() => {
        setPopped(Array(TOTAL).fill(false));
        setSheet((s) => s + 1);
      }, 1500);
    }
  };

  const reset = () => {
    clearTimeout(timer.current);
    setPopped(Array(TOTAL).fill(false));
    setSheet((s) => s + 1);
  };

  return (
    <div className="flex flex-col items-center">
      <div className="flex w-full max-w-md items-center justify-between gap-3">
        <p className="flex items-baseline gap-1.5 text-sm text-muted-foreground">
          <RollingNumber value={count} className="font-display text-2xl font-semibold text-foreground" />
          <span>/ {TOTAL} patladı</span>
        </p>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? "Sesi aç" : "Sesi kapat"}
            className="grid size-9 place-items-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:text-foreground"
          >
            {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
          </button>
          <button
            onClick={reset}
            className="flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <RotateCcw className="size-3.5" />
            Yenile
          </button>
        </div>
      </div>

      <div className="relative mt-4 w-full max-w-md">
        <AnimatePresence mode="popLayout">
          <motion.div
            key={sheet}
            initial={{ y: 40, opacity: 0, rotate: -2 }}
            animate={{ y: 0, opacity: 1, rotate: 0 }}
            exit={{ y: -30, opacity: 0, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 260, damping: 26 }}
            className="rounded-[1.6rem] border border-border bg-[color-mix(in_srgb,var(--muted)_75%,var(--card))] p-4 shadow-[inset_0_2px_10px_rgb(var(--shadow-color)/0.08)] sm:p-5"
          >
            <div className="flex flex-col gap-2 sm:gap-2.5">
              {Array.from({ length: ROWS }, (_, r) => (
                <div key={r} className={cn("grid grid-cols-6 gap-2 sm:gap-2.5", r % 2 === 1 ? "pl-[7%]" : "pr-[7%]")}>
                  {Array.from({ length: COLS }, (_, c) => {
                    const i = r * COLS + c;
                    const isPopped = popped[i];
                    return (
                      <button
                        key={c}
                        onPointerDown={(e) => {
                          e.preventDefault();
                          pop(i);
                        }}
                        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), pop(i))}
                        aria-label={isPopped ? "Patlamış kabarcık" : "Kabarcığı patlat"}
                        disabled={isPopped}
                        className="relative aspect-square touch-manipulation rounded-full outline-offset-2"
                      >
                        <AnimatePresence initial={false}>
                          {!isPopped ? (
                            <motion.span
                              key="b"
                              className="absolute inset-0 rounded-full"
                              style={bubbleStyle}
                              whileHover={{ scale: 1.04 }}
                              whileTap={{ scale: 0.88, scaleY: 0.8 }}
                              exit={{ scale: [1, 1.18, 0.4], opacity: [1, 1, 0], transition: { duration: 0.18 } }}
                            />
                          ) : (
                            <motion.span
                              key="p"
                              className="absolute inset-[6%] grid place-items-center rounded-full border border-border bg-[color-mix(in_srgb,var(--muted-foreground)_12%,transparent)]"
                              initial={{ scale: 0.6, opacity: 0 }}
                              animate={{ scale: 1, opacity: 1 }}
                              transition={{ type: "spring", stiffness: 500, damping: 18 }}
                            >
                              <svg viewBox="0 0 24 24" className="size-[60%] text-muted-foreground/60" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
                                <path d={CRACKS[i % CRACKS.length]} />
                                <path d={CRACKS[(i + 2) % CRACKS.length]} transform="translate(0 4) scale(0.8) translate(3 0)" opacity="0.6" />
                              </svg>
                            </motion.span>
                          )}
                        </AnimatePresence>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </motion.div>
        </AnimatePresence>
        {celebrate > 0 && <Confetti key={celebrate} seed={celebrate} />}
        <AnimatePresence>
          {count === TOTAL && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="pointer-events-none absolute inset-0 z-10 grid place-items-center"
            >
              <span className="rounded-full bg-card px-5 py-2 font-display text-lg font-semibold shadow-soft">Hepsi bitti! 🎉</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <p className="mt-4 text-center text-xs text-muted-foreground">
        Ekip bugün <span className="font-mono font-semibold text-foreground tabular-nums">{teamTotal.toLocaleString("tr-TR")}</span> kabarcık patlattı
      </p>
    </div>
  );
}
