"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { useSettings, hoursFor } from "@/stores/settings";
import { parseYmd, WEEKDAYS, WEEKDAYS_SHORT, weekdayIdx, hhmm } from "../dates";
import { itemsOn } from "../layers";
import type { CalItem } from "../types";
import { Line, MiniSticky, PayStamp } from "./bits";

const HOUR = 52;
const toMin = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + (m || 0);
};

/**
 * Hafta ve Gün görünümü: saat ızgarası. Açılışta şirketin mesai başlangıcına kaydırılır,
 * mesai dışı saatler hafifçe gölgeli, bugünde "şimdi" çizgisi.
 */
export function TimeGrid({
  days,
  items,
  today,
  now,
  onOpenItem,
  onSlot,
}: {
  days: string[];
  items: CalItem[];
  today: string;
  now: Date;
  onOpenItem: (i: CalItem, rect: DOMRect) => void;
  onSlot: (day: string, time: string | undefined, rect: DOMRect) => void;
}) {
  const work = useSettings((s) => s.work);
  const scroller = useRef<HTMLDivElement>(null);
  const single = days.length === 1;
  const startMin = toMin(work.start);

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = Math.max(0, (startMin / 60 - 0.5) * HOUR);
  }, [startMin, days.length]);

  const cols = `3.5rem repeat(${days.length}, minmax(0, 1fr))`;
  const nowMin = now.getHours() * 60 + now.getMinutes();

  return (
    <div className="shadow-soft overflow-hidden rounded-[1.4rem] border border-paper-edge bg-paper text-paper-ink">
      {/* Gün başlıkları */}
      <div className="grid border-b border-paper-line" style={{ gridTemplateColumns: cols }}>
        <div />
        {days.map((day) => {
          const d = parseYmd(day);
          const on = itemsOn(items, day);
          const holiday = on.find((i) => i.layer === "holidays");
          const pay = on.some((i) => i.layer === "payday");
          const isToday = day === today;
          return (
            <div key={day} className={cn("relative border-l border-paper-line/70 px-2 pt-2.5 pb-2", single && "px-4")}>
              <div className="flex items-baseline gap-1.5">
                <span className={cn("text-xs font-medium text-muted-foreground", isToday && "text-primary")}>
                  {single ? WEEKDAYS[weekdayIdx(d)] : WEEKDAYS_SHORT[weekdayIdx(d)]}
                </span>
                <span
                  className={cn(
                    "grid h-7 min-w-7 place-items-center rounded-full px-1 font-display text-lg font-semibold tabular-nums",
                    isToday && "bg-primary text-primary-foreground",
                  )}
                >
                  {d.getDate()}
                </span>
                {pay && <PayStamp className="ml-auto" />}
              </div>
              {holiday && <p className="mt-0.5 truncate text-[10px] font-medium text-warning">{holiday.title}</p>}
            </div>
          );
        })}
      </div>

      {/* Tüm gün şeridi */}
      <div className="grid border-b border-paper-line" style={{ gridTemplateColumns: cols }}>
        <div className="px-2 py-1.5 text-right text-[10px] leading-tight text-muted-foreground">tüm gün</div>
        {days.map((day) => {
          const list = itemsOn(items, day).filter((i) => !i.time && i.layer !== "holidays" && i.layer !== "payday");
          return (
            <div
              key={day}
              className="min-h-9 cursor-pointer space-y-1 border-l border-paper-line/70 p-1"
              onClick={(e) => onSlot(day, undefined, e.currentTarget.getBoundingClientRect())}
            >
              {list.map((i) =>
                i.layer === "personal" ? (
                  <MiniSticky key={i.id} item={i} onClick={(r) => onOpenItem(i, r)} />
                ) : (
                  <Line key={i.id} item={i} onClick={(r) => onOpenItem(i, r)} />
                ),
              )}
            </div>
          );
        })}
      </div>

      {/* Saat ızgarası */}
      <div ref={scroller} className="relative max-h-[min(640px,calc(100dvh-20rem))] overflow-y-auto">
        <div className="relative grid" style={{ gridTemplateColumns: cols, height: HOUR * 24 }}>
          <div className="relative">
            {Array.from({ length: 24 }, (_, h) => (
              <span
                key={h}
                className="absolute right-2 -translate-y-1/2 text-[10px] text-muted-foreground tabular-nums"
                style={{ top: h * HOUR }}
              >
                {h ? `${String(h).padStart(2, "0")}:00` : ""}
              </span>
            ))}
          </div>
          {days.map((day) => {
            const d = parseYmd(day);
            const hours = hoursFor(work, weekdayIdx(d));
            const timed = itemsOn(items, day).filter((i) => i.time);
            const placed = layout(timed);
            const isToday = day === today;
            return (
              <div
                key={day}
                className="relative cursor-pointer border-l border-paper-line/70"
                onClick={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  const min = Math.floor(((e.clientY - r.top) / HOUR) * 4) * 15;
                  const t = `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
                  onSlot(day, t, new DOMRect(r.left, e.clientY - 20, r.width, 40));
                }}
              >
                {/* Mesai dışı gölge */}
                {hours ? (
                  <>
                    <div
                      aria-hidden
                      className="absolute inset-x-0 top-0 bg-[color-mix(in_srgb,var(--paper-ink)_3.5%,transparent)]"
                      style={{ height: (toMin(hours.start) / 60) * HOUR }}
                    />
                    <div
                      aria-hidden
                      className="absolute inset-x-0 bottom-0 bg-[color-mix(in_srgb,var(--paper-ink)_3.5%,transparent)]"
                      style={{ top: (toMin(hours.end) / 60) * HOUR }}
                    />
                  </>
                ) : (
                  <div
                    aria-hidden
                    className="absolute inset-0 bg-[color-mix(in_srgb,var(--paper-ink)_3.5%,transparent)]"
                  />
                )}
                {Array.from({ length: 23 }, (_, h) => (
                  <div
                    key={h}
                    aria-hidden
                    className="absolute inset-x-0 border-t border-paper-line/70"
                    style={{ top: (h + 1) * HOUR }}
                  />
                ))}

                {placed.map(({ i, col, cols: n }) => {
                  const s = toMin(i.time!);
                  const e = i.endTime ? Math.max(toMin(i.endTime), s + 20) : s + 30;
                  const personal = i.layer === "personal";
                  return (
                    <button
                      key={i.id}
                      type="button"
                      data-cal-item={i.id}
                      onClick={(ev) => {
                        ev.stopPropagation();
                        onOpenItem(i, ev.currentTarget.getBoundingClientRect());
                      }}
                      className={cn(
                        "absolute z-[1] overflow-hidden rounded-md px-1.5 py-1 text-left text-[11px] leading-tight transition-[filter] hover:brightness-95",
                        personal
                          ? "text-[var(--sticky-ink)] shadow-[0_2px_6px_-3px_rgb(0_0_0/0.35)]"
                          : "text-paper-ink",
                      )}
                      style={{
                        top: (s / 60) * HOUR + 1,
                        height: ((e - s) / 60) * HOUR - 2,
                        left: `calc(${(col / n) * 100}% + 2px)`,
                        width: `calc(${100 / n}% - 4px)`,
                        background: personal ? i.color : `color-mix(in srgb, ${i.color} 22%, var(--paper))`,
                        boxShadow: personal ? undefined : `inset 3px 0 0 ${i.color}`,
                      }}
                    >
                      <span className="block truncate font-semibold">
                        {i.icon && !personal ? `${i.icon} ` : ""}
                        {i.title}
                      </span>
                      <span className="block truncate tabular-nums opacity-70">
                        {i.time}
                        {i.endTime ? `–${i.endTime}` : ""}
                        {i.by ? ` · ${i.by}` : ""}
                      </span>
                    </button>
                  );
                })}

                {isToday && (
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-x-0 z-[2]"
                    style={{ top: (nowMin / 60) * HOUR }}
                  >
                    <div className="h-[2px] bg-primary" />
                    <span className="absolute -top-[5px] -left-[5px] size-3 rounded-full bg-primary ring-2 ring-paper" />
                    {single && (
                      <span className="absolute -top-2.5 right-2 rounded-full bg-primary px-1.5 text-[10px] font-semibold text-primary-foreground tabular-nums">
                        {hhmm(now)}
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** Çakışan kayıtları yan yana sütunlara böler */
function layout(items: CalItem[]) {
  const sorted = [...items].sort((a, b) => a.time!.localeCompare(b.time!));
  const out: { i: CalItem; col: number; cols: number }[] = [];
  let cluster: { i: CalItem; col: number; end: number }[] = [];
  let clusterEnd = -1;
  const flush = () => {
    const n = Math.max(1, ...cluster.map((c) => c.col + 1));
    out.push(...cluster.map((c) => ({ i: c.i, col: c.col, cols: n })));
    cluster = [];
  };
  for (const i of sorted) {
    const s = toMin(i.time!);
    const e = i.endTime ? Math.max(toMin(i.endTime), s + 20) : s + 30;
    if (s >= clusterEnd && cluster.length) flush();
    const used = new Set(cluster.filter((c) => c.end > s).map((c) => c.col));
    let col = 0;
    while (used.has(col)) col++;
    cluster.push({ i, col, end: e });
    clusterEnd = Math.max(clusterEnd, e);
  }
  if (cluster.length) flush();
  return out;
}
