"use client";

import { AnimatePresence, motion } from "motion/react";
import { RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { firstName } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Confetti } from "@/components/motion/confetti";

type Cell = "X" | "O" | null;
type Person = { id: string; name: string };

const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function winner(b: Cell[]) {
  for (const l of LINES) {
    const [a, c, d] = l;
    if (b[a] && b[a] === b[c] && b[a] === b[d]) return { mark: b[a]!, line: l };
  }
  return null;
}

/** Basit rakip: kazan → engelle → merkez → köşe → rastgele. */
function aiMove(b: Cell[]): number {
  const empty = b.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
  for (const mark of ["O", "X"] as const) {
    for (const i of empty) {
      const t = b.slice();
      t[i] = mark;
      if (winner(t)?.mark === mark) return i;
    }
  }
  if (b[4] === null && Math.random() < 0.85) return 4;
  const corners = [0, 2, 6, 8].filter((i) => b[i] === null);
  if (corners.length && Math.random() < 0.7) return corners[Math.floor(Math.random() * corners.length)];
  return empty[Math.floor(Math.random() * empty.length)];
}

/** Rakibin "düşünme" süresi */
const thinkDelay = () => 500 + Math.random() * 400;

/** Hücre merkezleri (yüzde, 0–100) — kazanan çizgi için. */
const center = (i: number) => ({ x: (i % 3) * 33.333 + 16.667, y: Math.floor(i / 3) * 33.333 + 16.667 });

export function Xox({ opponents, viewerName, onWin }: { opponents: Person[]; viewerName: string; onWin: () => void }) {
  const [opp, setOpp] = useState<Person>(opponents[0]);
  const [board, setBoard] = useState<Cell[]>(Array(9).fill(null));
  const [thinking, setThinking] = useState(false);
  const [tally, setTally] = useState({ you: 0, them: 0, draw: 0 });
  const [burst, setBurst] = useState(0);
  const [round, setRound] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const result = winner(board);
  const full = board.every(Boolean);
  const over = !!result || full;

  useEffect(() => () => clearTimeout(timer.current), []);

  const finish = (b: Cell[]) => {
    const w = winner(b);
    if (w?.mark === "X") {
      setTally((t) => ({ ...t, you: t.you + 1 }));
      setBurst((n) => n + 1);
      onWin();
    } else if (w?.mark === "O") setTally((t) => ({ ...t, them: t.them + 1 }));
    else if (b.every(Boolean)) setTally((t) => ({ ...t, draw: t.draw + 1 }));
  };

  const play = (i: number) => {
    if (board[i] || over || thinking) return;
    const b = board.slice();
    b[i] = "X";
    setBoard(b);
    if (winner(b) || b.every(Boolean)) return finish(b);
    setThinking(true);
    timer.current = setTimeout(() => {
      const nb = b.slice();
      nb[aiMove(b)] = "O";
      setBoard(nb);
      setThinking(false);
      finish(nb);
    }, thinkDelay());
  };

  const rematch = () => {
    clearTimeout(timer.current);
    setThinking(false);
    setBoard(Array(9).fill(null));
    setRound((r) => r + 1);
  };

  const pick = (p: Person) => {
    setOpp(p);
    setTally({ you: 0, them: 0, draw: 0 });
    rematch();
  };

  const status = result
    ? result.mark === "X"
      ? "Kazandın! 🎉"
      : `${firstName(opp.name)} kazandı`
    : full
      ? "Berabere"
      : thinking
        ? null
        : "Sıra sende";

  return (
    <div className="flex flex-col items-center">
      {/* Rakip seçimi */}
      <div className="scrollbar-none flex w-full max-w-md items-center gap-1.5 overflow-x-auto py-1">
        <span className="shrink-0 text-xs text-muted-foreground">Rakip</span>
        {opponents.map((p) => (
          <button
            key={p.id}
            onClick={() => pick(p)}
            aria-label={`${p.name} ile oyna`}
            aria-pressed={opp.id === p.id}
            className={cn(
              "shrink-0 rounded-full p-[3px] transition-all",
              opp.id === p.id ? "bg-primary shadow-[0_4px_12px_-4px_var(--primary)]" : "opacity-50 hover:opacity-100",
            )}
          >
            <Avatar name={p.name} size="sm" className="ring-2 ring-card" />
          </button>
        ))}
      </div>

      {/* Skor */}
      <div className="mt-4 flex w-full max-w-md items-center justify-between rounded-2xl border border-border bg-muted/40 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <Avatar name={viewerName} size="sm" />
          <div className="leading-tight">
            <p className="text-xs text-muted-foreground">Sen · X</p>
            <p className="font-display text-lg font-semibold tabular-nums">{tally.you}</p>
          </div>
        </div>
        <div className="text-center leading-tight">
          <p className="text-[11px] text-muted-foreground">berabere</p>
          <p className="font-mono text-sm tabular-nums">{tally.draw}</p>
        </div>
        <div className="flex items-center gap-2 text-right">
          <div className="leading-tight">
            <p className="text-xs text-muted-foreground">{firstName(opp.name)} · O</p>
            <p className="font-display text-lg font-semibold tabular-nums">{tally.them}</p>
          </div>
          <Avatar name={opp.name} size="sm" />
        </div>
      </div>

      {/* Tahta */}
      <div className="relative mt-4 aspect-square w-full max-w-[20rem]">
        <div key={round} className="grid size-full grid-cols-3 grid-rows-3 gap-2">
          {board.map((v, i) => (
            <button
              key={i}
              onClick={() => play(i)}
              aria-label={v ? `${v} işaretli kare` : `Kare ${i + 1}`}
              disabled={!!v || over || thinking}
              className={cn(
                "relative grid place-items-center rounded-2xl border border-border bg-card shadow-soft transition-colors",
                !v && !over && !thinking && "hover:bg-muted/60",
              )}
            >
              {v === "X" && (
                <svg viewBox="0 0 40 40" className="size-[58%] text-primary" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round">
                  <motion.path d="M10 10 L30 30" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.22 }} />
                  <motion.path d="M30 10 L10 30" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.22, delay: 0.16 }} />
                </svg>
              )}
              {v === "O" && (
                <svg viewBox="0 0 40 40" className="size-[58%] text-chart-3" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round">
                  <motion.circle cx="20" cy="20" r="11" initial={{ pathLength: 0, rotate: -90 }} animate={{ pathLength: 1 }} transition={{ duration: 0.35 }} />
                </svg>
              )}
            </button>
          ))}
        </div>
        {result && (
          <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 size-full overflow-visible">
            <motion.line
              x1={center(result.line[0]).x}
              y1={center(result.line[0]).y}
              x2={center(result.line[2]).x}
              y2={center(result.line[2]).y}
              stroke={result.mark === "X" ? "var(--primary)" : "var(--chart-3)"}
              strokeWidth="3"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0.4 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.45, delay: 0.25 }}
            />
          </svg>
        )}
        {burst > 0 && <Confetti key={burst} seed={burst + 7} />}
      </div>

      {/* Durum */}
      <div className="mt-4 flex h-10 items-center gap-3">
        <AnimatePresence mode="wait">
          {thinking ? (
            <motion.p key="t" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex items-center gap-2 text-sm text-muted-foreground">
              {firstName(opp.name)} düşünüyor
              <span className="flex gap-1">
                {[0, 1, 2].map((d) => (
                  <motion.span
                    key={d}
                    className="size-1.5 rounded-full bg-muted-foreground"
                    animate={{ y: [0, -4, 0] }}
                    transition={{ duration: 0.6, repeat: Infinity, delay: d * 0.12 }}
                  />
                ))}
              </span>
            </motion.p>
          ) : (
            <motion.p key={status} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={cn("text-sm font-medium", result?.mark === "X" && "text-primary")}>
              {status}
            </motion.p>
          )}
        </AnimatePresence>
        {over && (
          <motion.button
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            onClick={rematch}
            className="flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground"
          >
            <RotateCcw className="size-3.5" />
            Rövanş
          </motion.button>
        )}
      </div>
    </div>
  );
}
