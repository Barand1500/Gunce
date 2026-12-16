"use client";

import { motion } from "motion/react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { Check } from "lucide-react";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ease } from "@/theme/motion";
import type { MilestoneProgress, ProjectProgress } from "../progress";
import { daysLeft } from "./project-card";

/**
 * Aşama çizgisi — gerçek durumlar: bitti / sıradaki / ileride / gecikti.
 * Sıradakine giden çizgi, o aşamanın görevleri bittikçe dolar.
 * `stamped`: bu oturumda tamamlanan aşamalar (mühür animasyonu; sayfa açılışında oynamaz).
 * Bir aşamaya dokununca görevler o aşamaya göre süzülür.
 */
export function MilestoneTimeline({
  pr,
  now,
  stamped,
  selected,
  onSelect,
}: {
  pr: ProjectProgress;
  now: string;
  stamped: string[];
  selected: string | null;
  onSelect: (id: string | null) => void;
}) {
  const items = pr.milestones;

  return (
    <div className="relative -mx-2 overflow-x-auto px-2 pb-1">
      <ol className="flex min-w-max items-start">
        {items.map((m, i) => {
          const next = items[i + 1];
          // Çizgi: sonraki bittiyse tam; sonraki "sıradaki" ise onun görev yüzdesi kadar
          const fill = !next
            ? 0
            : next.completed
              ? 100
              : m.completed && next.index === pr.current
                ? (next.percent ?? 0)
                : 0;
          const isStamped = stamped.includes(m.milestone.id);
          const on = selected === m.milestone.id;
          return (
            <li key={m.milestone.id} className="flex flex-1 items-start">
              <button
                type="button"
                aria-pressed={on}
                aria-label={`${i + 1}. aşama: ${m.milestone.title} — ${STATE_LABEL[m.completed ? "done" : m.state]}${m.total ? `, ${m.done}/${m.total} görev` : ""}`}
                title={on ? "Tüm görevleri göster" : "Bu aşamanın görevlerini göster"}
                onClick={() => onSelect(on ? null : m.milestone.id)}
                className="group/ms flex w-28 flex-col items-center rounded-xl pt-1 pb-1.5 text-center outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              >
                <Dot m={m} index={i} stamped={isStamped} />
                <p
                  className={cn(
                    "mt-2 max-w-full truncate px-1 text-sm font-medium decoration-(--pc) decoration-2 underline-offset-[5px]",
                    on ? "underline" : "group-hover/ms:underline group-hover/ms:decoration-border",
                    m.state === "upcoming" && !m.completed && "text-muted-foreground",
                    m.state === "overdue" && !m.completed && "text-warning",
                  )}
                >
                  {m.milestone.title}
                </p>
                <Sub m={m} now={now} />
              </button>
              {next && (
                <div className="mt-[22px] h-0.5 flex-1 overflow-hidden rounded-full bg-border">
                  <motion.div
                    className={cn("h-full", next.state === "overdue" && !next.completed ? "bg-warning" : "bg-(--pc)")}
                    initial={{ width: 0 }}
                    animate={{ width: `${fill}%` }}
                    // Mühür basıldıktan sonra çizgi bir sonrakine akar
                    transition={{ delay: isStamped ? 0.45 : 0.5 + i * 0.12, duration: 0.7, ease: ease.out }}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

const STATE_LABEL = { done: "tamamlandı", current: "sıradaki", upcoming: "ileride", overdue: "gecikti" } as const;

function Dot({ m, index, stamped }: { m: MilestoneProgress; index: number; stamped: boolean }) {
  const reduce = useReducedMotion();
  const appear = { delay: 0.3 + index * 0.12, type: "spring" as const, stiffness: 400, damping: 18 };

  if (m.completed) {
    return (
      <span className="relative grid size-9 place-items-center">
        {stamped && !reduce && (
          // Mürekkep halkası: mühür basılınca dışa yayılır
          <motion.span
            aria-hidden
            className="absolute inset-0 rounded-full border-2 border-(--pc)"
            initial={{ scale: 1, opacity: 0.7 }}
            animate={{ scale: 2.3, opacity: 0 }}
            transition={{ delay: 0.12, duration: 0.7, ease: ease.out }}
          />
        )}
        <motion.span
          key={stamped ? "stamp" : "done"}
          initial={stamped && !reduce ? { scale: 1.9, rotate: -24, opacity: 0 } : { scale: 0 }}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          transition={stamped ? { type: "spring", stiffness: 520, damping: 17 } : appear}
          className="grid size-9 place-items-center rounded-full bg-(--pc) text-white shadow-[0_6px_16px_-6px_var(--pc)]"
        >
          <motion.span
            className="grid place-items-center"
            initial={stamped && !reduce ? { scale: 0.3, rotate: -40 } : false}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ delay: 0.15, type: "spring", stiffness: 500, damping: 20 }}
          >
            <Check className="size-4" strokeWidth={3} />
          </motion.span>
        </motion.span>
      </span>
    );
  }

  const current = m.state === "current";
  const overdue = m.state === "overdue";
  // Sıradaki aşamanın görev ilerlemesi noktanın etrafında ince bir halka olarak
  const r = 16;
  const c = 2 * Math.PI * r;
  return (
    <motion.span
      initial={{ scale: 0 }}
      animate={{ scale: 1 }}
      transition={appear}
      className={cn(
        "relative grid size-9 place-items-center rounded-full border-2 bg-card text-sm font-semibold tabular-nums",
        current && "border-transparent text-(--pc)",
        overdue && "border-warning/60 bg-warning/10 text-warning",
        !current && !overdue && "border-border text-muted-foreground",
      )}
    >
      {current && (
        <>
          <span className="absolute -inset-0.5 animate-ping rounded-full border-2 border-(--pc) opacity-25" />
          <svg viewBox="0 0 36 36" className="absolute -inset-0.5 -rotate-90" aria-hidden>
            <circle cx="18" cy="18" r={r} fill="none" stroke="var(--border)" strokeWidth="2.5" />
            <motion.circle
              cx="18"
              cy="18"
              r={r}
              fill="none"
              stroke="var(--pc)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={c}
              initial={{ strokeDashoffset: c }}
              animate={{ strokeDashoffset: c * (1 - (m.percent ?? 0) / 100) }}
              transition={{ duration: 0.9, ease: ease.out }}
            />
          </svg>
        </>
      )}
      <span className="relative">{m.index + 1}</span>
    </motion.span>
  );
}

function Sub({ m, now }: { m: MilestoneProgress; now: string }) {
  if (m.completed) {
    return (
      <p className="text-xs text-muted-foreground" suppressHydrationWarning>
        {m.completedAt ? formatDate(m.completedAt) : "Tamamlandı"}
        {m.openCount > 0 && <span className="block text-warning">{m.openCount} görev açık</span>}
      </p>
    );
  }
  const late = -daysLeft(m.milestone.dueDate, now);
  return (
    <p
      className={cn("text-xs", m.state === "overdue" ? "text-warning" : "text-muted-foreground")}
      suppressHydrationWarning
    >
      {m.state === "overdue" ? `${Math.max(late, 1)} gün gecikti` : formatDate(m.milestone.dueDate)}
      {m.total > 0 && (
        <span className="block font-mono text-[11px] text-muted-foreground tabular-nums">
          {m.done}/{m.total} görev
        </span>
      )}
    </p>
  );
}
