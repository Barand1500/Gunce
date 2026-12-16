"use client";

import { AnimatePresence, motion } from "motion/react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { Hand, Timer, Zap } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

type Phase = "idle" | "wait" | "go" | "early" | "done";

/** Refleks: yeşile döndüğü an dokun. Sonuç milisaniye; düşük olan iyi. */
export function Reflex({ best, onResult, teamBest }: { best: number | null; onResult: (ms: number) => void; teamBest: number | null }) {
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState<Phase>("idle");
  const [ms, setMs] = useState<number | null>(null);
  const startAt = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const start = () => {
    setMs(null);
    setPhase("wait");
    timer.current = setTimeout(() => {
      startAt.current = performance.now();
      setPhase("go");
    }, 1500 + Math.random() * 2500);
  };

  const tap = () => {
    if (phase === "idle" || phase === "done" || phase === "early") return start();
    if (phase === "wait") {
      clearTimeout(timer.current);
      setPhase("early");
      return;
    }
    const r = Math.round(performance.now() - startAt.current);
    setMs(r);
    setPhase("done");
    onResult(r);
  };

  const isRecord = phase === "done" && ms !== null && (best === null || ms <= best);
  const beatTeam = phase === "done" && ms !== null && teamBest !== null && ms < teamBest;

  const view: Record<Phase, { title: string; sub: string; className: string; icon: React.ReactNode }> = {
    idle: {
      title: "Hazır mısın?",
      sub: "Başlamak için dokun",
      className: "bg-muted/60 text-foreground",
      icon: <Zap className="size-8 text-primary" />,
    },
    wait: {
      title: "Bekle…",
      sub: "Yeşil olunca dokun",
      className: "bg-[color-mix(in_srgb,var(--muted-foreground)_18%,var(--muted))] text-muted-foreground",
      icon: <Timer className="size-8" />,
    },
    go: {
      title: "Şimdi!",
      sub: "Dokun!",
      className: "bg-success text-brand-foreground",
      icon: <Hand className="size-9" />,
    },
    early: {
      title: "Erken!",
      sub: "Tekrar denemek için dokun",
      className: "bg-destructive/12 text-destructive",
      icon: <span className="text-3xl">🙈</span>,
    },
    done: {
      title: `${ms ?? 0} ms`,
      sub: isRecord ? "Yeni rekorun! Tekrar için dokun" : "Tekrar için dokun",
      className: "bg-card text-foreground",
      icon: <span className="text-3xl">{ms !== null && ms < 250 ? "⚡" : ms !== null && ms < 350 ? "👏" : "🐢"}</span>,
    },
  };
  const v = view[phase];

  return (
    <div className="flex flex-col items-center">
      <motion.button
        onPointerDown={(e) => {
          e.preventDefault();
          tap();
        }}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), tap())}
        whileTap={{ scale: 0.98 }}
        aria-label={v.title + ". " + v.sub}
        className={cn(
          "relative flex aspect-[4/3] w-full max-w-md touch-manipulation flex-col items-center justify-center gap-2 overflow-hidden rounded-[1.75rem] border border-border shadow-soft transition-colors duration-150 select-none",
          v.className,
        )}
      >
        {phase === "go" && !reduce && (
          <motion.span
            aria-hidden
            className="absolute inset-0 rounded-[inherit] border-4 border-white/50"
            initial={{ scale: 0.8, opacity: 1 }}
            animate={{ scale: 1.15, opacity: 0 }}
            transition={{ duration: 0.6, repeat: Infinity }}
          />
        )}
        <AnimatePresence mode="wait">
          <motion.div
            key={phase}
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.05 }}
            transition={{ duration: 0.15 }}
            className="flex flex-col items-center gap-2"
          >
            {v.icon}
            <p className="font-display text-4xl font-semibold tracking-tight tabular-nums">{v.title}</p>
            <p className="text-sm opacity-75">{v.sub}</p>
          </motion.div>
        </AnimatePresence>
        {isRecord && <span className="absolute top-4 right-4 rounded-full bg-primary px-2.5 py-0.5 text-xs font-semibold text-primary-foreground">Rekor</span>}
      </motion.button>

      <div className="mt-4 grid w-full max-w-md grid-cols-2 gap-3">
        <div className="rounded-2xl border border-border bg-muted/40 px-4 py-3">
          <p className="text-xs text-muted-foreground">En iyin</p>
          <p className="font-display text-xl font-semibold tabular-nums">{best !== null ? `${best} ms` : "—"}</p>
        </div>
        <div className="rounded-2xl border border-border bg-muted/40 px-4 py-3">
          <p className="text-xs text-muted-foreground">Ekip rekoru</p>
          <p className={cn("font-display text-xl font-semibold tabular-nums", beatTeam && "text-success")}>
            {teamBest !== null ? `${teamBest} ms` : "—"}
          </p>
        </div>
      </div>
    </div>
  );
}
