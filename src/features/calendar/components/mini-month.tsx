"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { cn } from "@/lib/utils";
import { addDays, MONTHS, startOfWeek, WEEKDAYS_SHORT, ymd } from "../dates";
import type { CalItem, LayerId } from "../types";

const DOT_ORDER: LayerId[] = ["personal", "desk", "meetings", "company", "tasks"];

/**
 * Mobil: küçük ay. Günlerin altında renkli noktalar (notlarım, toplantı, şirket, görev),
 * maaş günü 💸, tatiller yumuşak bir zeminle. Sağa-sola kaydırınca ay değişir.
 */
export function MiniMonth({
  year,
  month,
  items,
  today,
  selected,
  onSelect,
  onMonth,
  onToday,
  dir,
}: {
  year: number;
  month: number;
  items: CalItem[];
  today: string;
  selected: string;
  onSelect: (day: string) => void;
  onMonth: (delta: number) => void;
  onToday: () => void;
  /** Son değişimin yönü (kayma animasyonu için) */
  dir: number;
}) {
  const reduce = useReducedMotion();
  const start = startOfWeek(new Date(year, month, 1));
  const weeks = Math.ceil((((new Date(year, month, 1).getDay() + 6) % 7) + new Date(year, month + 1, 0).getDate()) / 7);
  const days = Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i));
  const isThisMonth = today.slice(0, 7) === `${year}-${String(month + 1).padStart(2, "0")}`;

  return (
    <div className="shadow-soft overflow-hidden rounded-[1.4rem] border border-paper-edge bg-paper px-3 pt-3 pb-2 text-paper-ink">
      <div className="mb-2 flex items-center gap-1 px-1">
        <h2 className="font-display text-xl font-semibold tracking-tight">
          {MONTHS[month]} <span className="font-normal text-muted-foreground">{year}</span>
        </h2>
        <span className="flex-1" />
        {!isThisMonth && (
          <button type="button" onClick={onToday} className="h-8 rounded-full px-3 text-sm font-medium text-primary">
            Bugün
          </button>
        )}
        <button
          type="button"
          aria-label="Önceki ay"
          onClick={() => onMonth(-1)}
          className="grid size-9 place-items-center rounded-full active:bg-muted"
        >
          <ChevronLeft className="size-5" />
        </button>
        <button
          type="button"
          aria-label="Sonraki ay"
          onClick={() => onMonth(1)}
          className="grid size-9 place-items-center rounded-full active:bg-muted"
        >
          <ChevronRight className="size-5" />
        </button>
      </div>
      <div className="grid grid-cols-7 text-center text-[11px] font-medium text-muted-foreground">
        {WEEKDAYS_SHORT.map((w, i) => (
          <span key={w} className={cn("py-1", i >= 5 && "text-primary/80")}>
            {w}
          </span>
        ))}
      </div>
      <AnimatePresence mode="popLayout" initial={false} custom={dir}>
        <motion.div
          key={`${year}-${month}`}
          custom={dir}
          initial={reduce ? false : { x: dir * 60, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={reduce ? undefined : { x: dir * -60, opacity: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          drag="x"
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.25}
          onDragEnd={(_, info) => {
            if (info.offset.x < -50 || info.velocity.x < -400) onMonth(1);
            else if (info.offset.x > 50 || info.velocity.x > 400) onMonth(-1);
          }}
          className="grid touch-pan-y grid-cols-7 gap-y-0.5"
        >
          {days.map((d) => {
            const key = ymd(d);
            const out = d.getMonth() !== month;
            const on = items.filter((i) => i.day <= key && i.endDay >= key);
            const holiday = on.some((i) => i.layer === "holidays");
            const pay = on.some((i) => i.layer === "payday");
            const dots = DOT_ORDER.flatMap((l) => {
              const hit = on.find((i) => i.layer === l);
              return hit ? [hit.color] : [];
            });
            const isToday = key === today;
            const sel = key === selected;
            return (
              <button
                key={key}
                type="button"
                data-day={key}
                onClick={() => onSelect(key)}
                aria-label={`${d.getDate()} ${MONTHS[d.getMonth()]}${on.length ? `, ${on.length} kayıt` : ""}`}
                aria-pressed={sel}
                className={cn(
                  "relative flex h-12 flex-col items-center justify-start gap-1 rounded-xl pt-1",
                  holiday && "bg-warning/10",
                  out && "opacity-35",
                )}
              >
                <span
                  className={cn(
                    "grid size-7 place-items-center rounded-full text-sm font-semibold tabular-nums transition-colors",
                    isToday && "bg-primary text-primary-foreground",
                    sel && !isToday && "bg-foreground text-background",
                  )}
                >
                  {d.getDate()}
                </span>
                <span className="flex h-1.5 items-center gap-[3px]">
                  {dots.slice(0, 3).map((c, i) => (
                    <span key={i} className="size-1.5 rounded-full" style={{ background: c }} />
                  ))}
                </span>
                {pay && (
                  <span aria-label="Maaş günü" className="absolute -top-0.5 right-0.5 text-[11px] leading-none">
                    💸
                  </span>
                )}
              </button>
            );
          })}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
