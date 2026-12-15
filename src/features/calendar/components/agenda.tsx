"use client";

import { cn } from "@/lib/utils";
import { addDaysYmd, dayDiff, longDay } from "../dates";
import { itemsOn } from "../layers";
import type { CalItem } from "../types";
import { ItemRow } from "./bits";

/** Ajanda: seçili günden itibaren önümüzdeki günler, yalnızca dolu günler. */
export function Agenda({
  from,
  days = 60,
  items,
  today,
  onOpen,
  empty,
  className,
}: {
  from: string;
  days?: number;
  items: CalItem[];
  today: string;
  onOpen: (i: CalItem, rect: DOMRect) => void;
  empty?: React.ReactNode;
  className?: string;
}) {
  const groups = Array.from({ length: days }, (_, n) => addDaysYmd(from, n))
    // Çok günlü kayıt yalnızca ilk gününde (ya da ajandanın başında) bir kez görünür
    .map((day) => ({ day, list: itemsOn(items, day).filter((i) => i.day === day || day === from) }))
    .filter((g) => g.list.length);

  if (!groups.length)
    return (
      <div className={className}>
        {empty ?? <p className="py-10 text-center text-sm text-muted-foreground">Önümüzdeki günlerde kayıt yok.</p>}
      </div>
    );

  return (
    <div className={cn("space-y-5", className)}>
      {groups.map(({ day, list }) => {
        const diff = dayDiff(today, day);
        const rel = diff === 0 ? "Bugün" : diff === 1 ? "Yarın" : diff === -1 ? "Dün" : null;
        return (
          <section key={day}>
            <h3 className="sticky top-0 z-[1] mb-1 flex items-baseline gap-2 bg-gradient-to-b from-paper via-paper to-transparent pt-1 pb-1.5 text-sm font-semibold">
              {longDay(day)}
              {rel && (
                <span className={cn("text-xs font-medium", diff === 0 ? "text-primary" : "text-muted-foreground")}>
                  {rel}
                </span>
              )}
            </h3>
            <div className="-mx-2 space-y-0.5">
              {list.map((i) => (
                <ItemRow key={i.id} item={i} onOpen={onOpen} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
