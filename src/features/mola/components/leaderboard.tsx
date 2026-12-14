"use client";

import { AnimatePresence, motion } from "motion/react";
import { Trophy } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

export type Row = { userId: string; name: string; value: number; you?: boolean };

const MEDAL = [
  "bg-[linear-gradient(135deg,var(--sunset-3),var(--warning))] text-accent-foreground",
  "bg-[linear-gradient(135deg,var(--muted),var(--border))] text-foreground",
  "bg-[linear-gradient(135deg,var(--sunset-1),var(--sunset-4))] text-brand-foreground",
];

/** Oyun sıralaması — ilk üç madalyalı; senin satırın vurgulu. */
export function Leaderboard({
  title,
  rows,
  unit,
  lowerIsBetter,
  empty = "Henüz skor yok",
}: {
  title: string;
  rows: Row[];
  unit?: string;
  lowerIsBetter?: boolean;
  empty?: string;
}) {
  const sorted = [...rows].sort((a, b) => (lowerIsBetter ? a.value - b.value : b.value - a.value));

  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-soft">
      <div className="mb-3 flex items-center gap-2">
        <Trophy className="size-4 text-warning" />
        <h3 className="font-display text-[0.95rem] font-semibold tracking-tight">{title}</h3>
        {lowerIsBetter && <span className="ml-auto text-[11px] text-muted-foreground">düşük olan kazanır</span>}
      </div>
      {sorted.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">{empty}</p>}
      <ol className="space-y-1">
        <AnimatePresence initial={false}>
          {sorted.map((r, i) => (
            <motion.li
              layout
              key={r.userId}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 420, damping: 34 }}
              className={cn(
                "flex items-center gap-3 rounded-xl px-2 py-1.5",
                r.you && "bg-primary/10 ring-1 ring-primary/25",
              )}
            >
              <span
                className={cn(
                  "grid size-6 shrink-0 place-items-center rounded-full font-mono text-[11px] font-semibold",
                  i < 3 ? MEDAL[i] : "text-muted-foreground",
                )}
              >
                {i + 1}
              </span>
              <Avatar name={r.name} size="sm" />
              <span className="min-w-0 flex-1 truncate text-sm font-medium">
                {r.name.split(" ")[0]}
                {r.you && <span className="ml-1.5 text-xs font-normal text-primary">sen</span>}
              </span>
              <span className="font-mono text-sm tabular-nums">
                {r.value}
                {unit && <span className="ml-0.5 text-xs text-muted-foreground">{unit}</span>}
              </span>
            </motion.li>
          ))}
        </AnimatePresence>
      </ol>
    </div>
  );
}
