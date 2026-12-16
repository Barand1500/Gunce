"use client";

import { motion } from "motion/react";
import { Activity, AlarmClock, ChevronRight, Eye, Flag, PauseCircle, Sparkles, Trophy, UserX } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import type { Insight } from "@/server/types";
import { ease } from "@/theme/motion";

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  "user-x": UserX,
  alarm: AlarmClock,
  pause: PauseCircle,
  trophy: Trophy,
  flag: Flag,
  eye: Eye,
  pulse: Activity,
};

const DOT: Record<Insight["tone"], string> = {
  warning: "bg-[var(--sunset-3)]",
  positive: "bg-white",
  info: "bg-white/70",
  neutral: "bg-white/50",
};

/** Asistan kartı — gün batımı zemin üzerinde kural tabanlı içgörüler. */
export function InsightsCard({ insights }: { insights: Insight[] }) {
  return (
    <div
      className="grain relative flex h-full flex-col overflow-hidden rounded-2xl p-5 text-brand-foreground shadow-soft lg:p-6"
      style={{ background: "linear-gradient(150deg, var(--sunset-4), var(--sunset-2) 60%, var(--sunset-1))" }}
    >
      {/* Durgun gün batımı ışıkları: bir kez boyanır, sürekli animasyon yok */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-1/4 -left-1/4 h-[70%] w-[70%] rounded-full opacity-40 blur-[90px]" style={{ background: "var(--sunset-1)" }} />
        <div className="absolute -bottom-1/3 left-1/5 h-[70%] w-[70%] rounded-full opacity-40 blur-[110px]" style={{ background: "var(--sunset-4)" }} />
      </div>
      <div className="relative flex items-center gap-2">
        <motion.span
          className="grid size-8 place-items-center rounded-full bg-white/15 backdrop-blur"
          initial={{ rotate: 0 }}
          animate={{ rotate: [0, 12, -8, 0] }}
          transition={{ duration: 1.2, delay: 0.6 }}
        >
          <Sparkles className="size-4" />
        </motion.span>
        <p className="font-display text-lg font-semibold tracking-tight">Asistan</p>
        <span className="ml-auto rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-medium tabular-nums">
          {insights.length} not
        </span>
      </div>

      {insights.length === 0 && (
        <p className="relative mt-6 flex-1 text-[0.9rem] leading-snug opacity-85">
          Şu an dikkat isteyen bir şey yok. Bir şey çıkarsa ilk burada söylerim.
        </p>
      )}
      <ul className="relative mt-4 flex-1 space-y-1">
        {insights.map((it, i) => {
          const Icon = ICONS[it.icon] ?? Sparkles;
          const body = (
            <>
              <span className="relative grid size-8 shrink-0 place-items-center rounded-lg bg-white/12">
                <Icon className="size-4" />
                <span className={cn("absolute -top-0.5 -right-0.5 size-2 rounded-full", DOT[it.tone])} />
              </span>
              <span className="flex-1 text-[0.9rem] leading-snug">{it.text}</span>
              {it.href && <ChevronRight className="size-4 opacity-0 transition-opacity group-hover:opacity-80" />}
            </>
          );
          return (
            <motion.li
              key={it.id}
              initial={{ opacity: 0, x: -10, filter: "blur(4px)" }}
              animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
              transition={{ delay: 0.25 + i * 0.09, duration: 0.5, ease: ease.out }}
            >
              {it.href ? (
                <Link href={it.href} className="group flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-white/10">
                  {body}
                </Link>
              ) : (
                <div className="flex items-center gap-3 px-2 py-2">{body}</div>
              )}
            </motion.li>
          );
        })}
      </ul>
    </div>
  );
}
