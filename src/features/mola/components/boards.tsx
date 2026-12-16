"use client";

import { motion } from "motion/react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { COLS, ROWS, dropRow, type C4State } from "../games/connect4";
import { EDGE_COUNT, H_COUNT, N, type DotsState } from "../games/dots";
import type { Outcome, Seat } from "../games/engine";
import type { XoxState } from "../games/xox";

/**
 * Düello tahtaları — yalnızca çizer. `me`: bakan kişinin koltuğu (kendi taşların hep birincil renkte,
 * rakibinki --chart-3). `canMove`: sıra sende ve oyun sürüyor.
 */
export type BoardProps<S> = {
  state: S;
  me: Seat;
  canMove: boolean;
  outcome: Outcome | null;
  onMove: (m: number) => void;
  /** Kutu içine yazılacak baş harfler [koltuk 0, koltuk 1] */
  initials?: [string, string];
};

const MINE = "var(--primary)";
const THEIRS = "var(--chart-3)";
const tone = (seat: Seat, me: Seat) => (seat === me ? MINE : THEIRS);

/* ───────── XOX ───────── */

const xoxCenter = (i: number) => ({ x: (i % 3) * 33.333 + 16.667, y: Math.floor(i / 3) * 33.333 + 16.667 });

export function XoxBoard({ state, me, canMove, outcome, onMove }: BoardProps<XoxState>) {
  return (
    <div className="relative aspect-square w-full max-w-[20rem]">
      <div className="grid size-full grid-cols-3 grid-rows-3 gap-2">
        {state.cells.map((v, i) => (
          <button
            key={i}
            onClick={() => onMove(i)}
            aria-label={v === null ? `Kare ${i + 1}` : `${v === 0 ? "X" : "O"} işaretli kare`}
            disabled={v !== null || !canMove}
            className={cn(
              "shadow-soft relative grid place-items-center rounded-2xl border border-border bg-card transition-colors",
              v === null && canMove && "hover:bg-muted/60",
            )}
          >
            {v === 0 && (
              <svg viewBox="0 0 40 40" className="size-[58%]" fill="none" stroke={tone(0, me)} strokeWidth="5" strokeLinecap="round">
                <motion.path d="M10 10 L30 30" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.22 }} />
                <motion.path d="M30 10 L10 30" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.22, delay: 0.16 }} />
              </svg>
            )}
            {v === 1 && (
              <svg viewBox="0 0 40 40" className="size-[58%]" fill="none" stroke={tone(1, me)} strokeWidth="5" strokeLinecap="round">
                <motion.circle cx="20" cy="20" r="11" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.35 }} />
              </svg>
            )}
          </button>
        ))}
      </div>
      {outcome?.line && outcome.winner !== null && (
        <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 size-full overflow-visible">
          <motion.line
            x1={xoxCenter(outcome.line[0]).x}
            y1={xoxCenter(outcome.line[0]).y}
            x2={xoxCenter(outcome.line[2]).x}
            y2={xoxCenter(outcome.line[2]).y}
            stroke={tone(outcome.winner, me)}
            strokeWidth="3"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0.4 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.45, delay: 0.25 }}
          />
        </svg>
      )}
    </div>
  );
}

/* ───────── Dört Bağla ───────── */

export function Connect4Board({ state, me, canMove, outcome, onMove }: BoardProps<C4State>) {
  const reduce = useReducedMotion();
  const [hover, setHover] = useState<number | null>(null);
  const win = new Set(outcome?.line ?? []);

  return (
    <div className="w-full max-w-[25rem]">
      {/* Sıradaki taşın gölgesi: imlecin üstündeki sütunda bekler */}
      <div className="grid grid-cols-7 gap-1.5 px-2.5 sm:gap-2 sm:px-3">
        {Array.from({ length: COLS }, (_, c) => (
          <div key={c} className="grid aspect-square place-items-center">
            {canMove && hover === c && dropRow(state.grid, c) >= 0 && (
              <motion.span
                layoutId="c4-ghost"
                className="size-[78%] rounded-full opacity-60"
                style={{ background: MINE }}
                transition={{ type: "spring", stiffness: 600, damping: 38 }}
              />
            )}
          </div>
        ))}
      </div>
      <div
        className="shadow-soft relative grid grid-cols-7 gap-1.5 rounded-[1.4rem] border border-border bg-muted/70 p-2.5 sm:gap-2 sm:p-3"
        onPointerLeave={() => setHover(null)}
      >
        {Array.from({ length: COLS }, (_, c) => {
          const full = dropRow(state.grid, c) < 0;
          return (
            <button
              key={c}
              onClick={() => onMove(c)}
              onPointerEnter={() => setHover(c)}
              onFocus={() => setHover(c)}
              disabled={!canMove || full}
              aria-label={`${c + 1}. sütuna taş bırak`}
              className={cn(
                "group/col grid grid-rows-6 gap-1.5 rounded-full outline-none sm:gap-2",
                canMove && !full && "cursor-pointer",
                "focus-visible:ring-2 focus-visible:ring-primary",
              )}
            >
              {Array.from({ length: ROWS }, (_, r) => {
                const i = r * COLS + c;
                const v = state.grid[i];
                return (
                  <span
                    key={r}
                    className={cn(
                      "relative aspect-square rounded-full bg-background shadow-[inset_0_2px_4px_rgb(var(--shadow-color)/0.18)] transition-colors",
                      canMove && !full && hover === c && v === null && "bg-background/70",
                    )}
                  >
                    {v !== null && (
                      <motion.span
                        className="absolute inset-[7%] rounded-full shadow-[inset_0_-3px_0_rgb(0_0_0/0.14),inset_0_2px_0_rgb(255_255_255/0.25)]"
                        style={{ background: tone(v, me) }}
                        initial={reduce ? { opacity: 0 } : { y: `${-(r + 1) * 118}%` }}
                        animate={
                          win.has(i)
                            ? { y: 0, opacity: 1, scale: [1, 1.12, 1] }
                            : { y: 0, opacity: 1 }
                        }
                        transition={
                          win.has(i)
                            ? { scale: { duration: 0.9, repeat: Infinity, delay: 0.5 }, y: { type: "spring", stiffness: 520, damping: 26 } }
                            : { type: "spring", stiffness: 520, damping: 26 }
                        }
                      />
                    )}
                    {state.last === i && !win.size && (
                      <span className="absolute inset-[38%] rounded-full bg-white/50" aria-hidden />
                    )}
                  </span>
                );
              })}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ───────── Nokta Kutu ───────── */

const P = (k: number) => 8 + k * (84 / N);
/** Kenarın uçları (SVG koordinatı) */
function edgeLine(e: number) {
  if (e < H_COUNT) {
    const r = Math.floor(e / N);
    const c = e % N;
    return { x1: P(c), y1: P(r), x2: P(c + 1), y2: P(r) };
  }
  const k = e - H_COUNT;
  const r = Math.floor(k / (N + 1));
  const c = k % (N + 1);
  return { x1: P(c), y1: P(r), x2: P(c), y2: P(r + 1) };
}

export function DotsBoard({ state, me, canMove, onMove, initials = ["", ""] }: BoardProps<DotsState>) {
  const [hover, setHover] = useState<number | null>(null);
  const cell = 84 / N;

  return (
    <svg viewBox="0 0 100 100" className="w-full max-w-[24rem] touch-manipulation select-none" onPointerLeave={() => setHover(null)}>
      {/* Kapanan kutular */}
      {state.boxes.map((owner, b) => {
        if (owner === null) return null;
        const r = Math.floor(b / N);
        const c = b % N;
        return (
          <motion.g
            key={`b${b}`}
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 420, damping: 22 }}
            style={{ transformOrigin: `${P(c) + cell / 2}px ${P(r) + cell / 2}px`, transformBox: "view-box" }}
          >
            <rect x={P(c) + 1.4} y={P(r) + 1.4} width={cell - 2.8} height={cell - 2.8} rx="2.6" fill={tone(owner, me)} opacity="0.2" />
            <text
              x={P(c) + cell / 2}
              y={P(r) + cell / 2}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="7"
              fontWeight="700"
              fill={tone(owner, me)}
              className="font-display"
            >
              {initials[owner]}
            </text>
          </motion.g>
        );
      })}

      {/* Kenarlar */}
      {Array.from({ length: EDGE_COUNT }, (_, e) => {
        const l = edgeLine(e);
        const owner = state.edges[e];
        const open = owner === null;
        return (
          <g key={e}>
            {open && hover === e && canMove && (
              <line {...l} stroke={MINE} strokeWidth="1.6" strokeLinecap="round" strokeDasharray="2 2.4" opacity="0.7" />
            )}
            {!open && (
              <motion.line
                {...l}
                stroke={tone(owner, me)}
                strokeWidth={state.last === e ? 2.4 : 1.9}
                strokeLinecap="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.22 }}
              />
            )}
            {open && (
              <line
                {...l}
                stroke="transparent"
                strokeWidth="7"
                strokeLinecap="round"
                role="button"
                tabIndex={canMove ? 0 : -1}
                aria-label={`Çizgi ${e + 1}`}
                className={cn("outline-none", canMove ? "cursor-pointer" : "cursor-default")}
                onPointerEnter={() => setHover(e)}
                onFocus={() => setHover(e)}
                onClick={() => canMove && onMove(e)}
                onKeyDown={(ev) => {
                  if ((ev.key === "Enter" || ev.key === " ") && canMove) {
                    ev.preventDefault();
                    onMove(e);
                  }
                }}
              />
            )}
          </g>
        );
      })}

      {/* Noktalar (en üstte) */}
      {Array.from({ length: (N + 1) * (N + 1) }, (_, i) => (
        <circle key={i} cx={P(i % (N + 1))} cy={P(Math.floor(i / (N + 1)))} r="1.7" className="fill-foreground/80" pointerEvents="none" />
      ))}
    </svg>
  );
}
