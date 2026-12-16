"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ease } from "@/theme/motion";

type Day = { date: string; reports: number; tasksDone: number };

/**
 * Son 7 günün rapor sayısı — tek seri, tek renk (primary).
 * Bugün tam renk, geçmiş günler yumuşak; üzerine gelince ayrıntı balonu.
 * Ekran okuyucular için aynı veri gizli bir tabloda da bulunur.
 */
export function WeeklyChart({ data }: { data: Day[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(...data.map((d) => d.reports), 1);
  const top = Math.ceil(max / 2) * 2 || 2;
  const ticks = [top, top / 2, 0];
  const todayIdx = data.length - 1;

  return (
    <div className="relative flex flex-1 flex-col">
      <div className="flex min-h-52 flex-1 gap-3">
        {/* Y ekseni */}
        <div className="flex flex-col justify-between pb-7 text-right font-mono text-[10px] text-muted-foreground/70 tabular-nums">
          {ticks.map((t) => (
            <span key={t} className="-translate-y-1/2 first:translate-y-0 last:translate-y-1/2">
              {t}
            </span>
          ))}
        </div>

        <div className="relative flex-1">
          {/* Izgara */}
          <div className="absolute inset-x-0 top-0 bottom-7 flex flex-col justify-between">
            {ticks.map((t) => (
              <div key={t} className={cn("border-t", t === 0 ? "border-border" : "border-dashed border-border/70")} />
            ))}
          </div>

          {/* Çubuklar */}
          <div className="absolute inset-0 flex items-stretch gap-2 sm:gap-3">
            {data.map((d, i) => {
              const h = (d.reports / top) * 100;
              const active = hover === i;
              const isToday = i === todayIdx;
              return (
                <div
                  key={d.date}
                  className="relative flex flex-1 flex-col"
                  onPointerEnter={() => setHover(i)}
                  onPointerLeave={() => setHover(null)}
                >
                  <div className="relative flex flex-1 items-end justify-center pb-px">
                    <motion.div
                      className={cn(
                        "w-full max-w-11 rounded-t-[4px] transition-colors duration-200",
                        isToday || active ? "bg-primary" : "bg-primary/30",
                      )}
                      initial={{ height: 0 }}
                      animate={{ height: `${h}%` }}
                      transition={{ duration: 0.9, delay: 0.15 + i * 0.06, ease: ease.out }}
                    />
                    {(isToday && hover === null) || active ? (
                      <span
                        className="absolute font-mono text-xs font-semibold tabular-nums"
                        style={{ bottom: `calc(${h}% + 6px)` }}
                      >
                        {d.reports}
                      </span>
                    ) : null}
                  </div>
                  <span
                    className={cn(
                      "h-7 pt-2 text-center text-[11px] font-medium capitalize",
                      isToday ? "text-foreground" : "text-muted-foreground",
                    )}
                  >
                    {isToday ? "Bugün" : formatDate(d.date, { weekday: "short" })}
                  </span>

                  <AnimatePresence>
                    {active && (
                      <motion.div
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.15 }}
                        className="shadow-soft pointer-events-none absolute left-1/2 z-10 w-max -translate-x-1/2 rounded-xl border border-border bg-popover px-3 py-2 text-xs"
                        style={{ bottom: `calc(${h}% + 2.4rem)` }}
                      >
                        <p className="font-medium">
                          {formatDate(d.date, { day: "numeric", month: "long", weekday: "long" })}
                        </p>
                        <p className="mt-1 text-muted-foreground">
                          <span className="font-mono font-semibold text-foreground">{d.reports}</span> rapor ·{" "}
                          <span className="font-mono font-semibold text-foreground">{d.tasksDone}</span> görev kapandı
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* sr-only kapsayıcıda: Firefox tablonun başlığını (caption) tablonun kırpmasının dışına çizer */}
      <div className="sr-only">
        <table>
          <caption>Son 7 gün rapor sayısı</caption>
          <tbody>
            {data.map((d) => (
              <tr key={d.date}>
                <th>{formatDate(d.date, { day: "numeric", month: "long" })}</th>
                <td>{d.reports} rapor</td>
                <td>{d.tasksDone} görev</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
