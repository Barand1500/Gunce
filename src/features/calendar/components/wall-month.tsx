"use client";

import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { animate, motion, useMotionValue, useTransform, type PanInfo } from "motion/react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { addDays, MONTHS, MONTHS_SHORT, startOfWeek, WEEKDAYS_SHORT, ymd } from "../dates";
import type { CalItem } from "../types";
import { Line, MiniSticky, PayStamp } from "./bits";

type Props = {
  year: number;
  month: number;
  items: CalItem[];
  today: string;
  selected: string;
  justAdded?: string | null;
  /** Ay şeridindeki noktalar için: kaydı olan aylar ("YYYY-MM") */
  busyMonths: Set<string>;
  onPickDay: (day: string, rect: DOMRect) => void;
  onAdd: (day: string, rect: DOMRect) => void;
  onOpenItem: (item: CalItem, rect: DOMRect) => void;
  onMonth: (delta: number) => void;
  onJump: (year: number, month: number) => void;
  onToday: () => void;
};

const RINGS = 14;
const LANE = 19;

/**
 * Duvar takvimi: üstte spiral cilt ve delikli koparma çizgisi, arkada birikmiş yapraklar.
 * Sağ alt köşeden tutup aşağı çekince yaprak cildin üstünden yırtılıp düşer, altından sonraki ay çıkar.
 * Yalnızca 2B dönüşüm (Firefox/Zen'de 3B derinlik sıralamasına güvenmez); katmanlar açık z-index'li.
 */
export function WallMonth(p: Props) {
  const reduce = useReducedMotion();
  const pull = useMotionValue(0);
  const fall = useMotionValue(0);
  const fade = useMotionValue(1);
  const rotate = useTransform(() => pull.get() * 0.075 + fall.get() * 0.03);
  const y = useTransform(() => pull.get() * 0.14 + fall.get());
  const x = useTransform(() => pull.get() * 0.05);
  const curl = useTransform(pull, [0, 220], [34, 70]);
  const [phase, setPhase] = useState<"idle" | "pulling" | "tearing">("idle");
  const [enter, setEnter] = useState<"prev" | null>(null);
  const busy = useRef(false);

  const next = new Date(p.year, p.month + 1, 1);

  // Oturumda bir kez: köşe hafifçe kalkıp iner ("beni çekebilirsin")
  useEffect(() => {
    if (reduce || sessionStorage.getItem("gunce-takvim-nudge")) return;
    sessionStorage.setItem("gunce-takvim-nudge", "1");
    const t = window.setTimeout(() => animate(pull, [0, 60, 0], { duration: 1.1, ease: "easeInOut" }), 1400);
    return () => window.clearTimeout(t);
  }, [reduce, pull]);

  const tear = () => {
    if (busy.current) return;
    if (reduce) return p.onMonth(1);
    busy.current = true;
    setPhase("tearing");
    const opts = { duration: 0.55, ease: [0.55, 0, 1, 0.45] as const };
    animate(pull, Math.max(pull.get(), 160), { duration: 0.12 });
    animate(fade, 0, { duration: 0.5, delay: 0.1 });
    animate(fall, 760, opts).then(() => {
      p.onMonth(1);
      pull.jump(0);
      fall.jump(0);
      fade.jump(1);
      setEnter(null);
      setPhase("idle");
      busy.current = false;
    });
  };

  /** Yaprağı çekme hareketi: sağ alt köşeden ya da ay başlığından aşağı çekilir */
  const pan = {
    onPanStart: () => !busy.current && setPhase("pulling"),
    onPan: (_: PointerEvent, info: PanInfo) => {
      if (busy.current) return;
      pull.set(Math.max(0, info.offset.y + Math.abs(info.offset.x) * 0.35));
    },
    onPanEnd: (_: PointerEvent, info: PanInfo) => {
      if (busy.current) return;
      if (pull.get() > 150 || info.velocity.y > 650) tear();
      else
        animate(pull, 0, { type: "spring", stiffness: 380, damping: 24 }).then(() => !busy.current && setPhase("idle"));
    },
  };

  const prev = () => {
    if (busy.current) return;
    setEnter(reduce ? null : "prev");
    p.onMonth(-1);
  };

  return (
    <section className="relative isolate pt-2 pb-3" aria-label={`${MONTHS[p.month]} ${p.year}`}>
      {/* Arkada birikmiş yapraklar */}
      <div
        aria-hidden
        className="shadow-soft absolute inset-x-4 top-6 -bottom-0.5 z-0 rotate-[0.7deg] rounded-[1.4rem] border border-paper-edge bg-paper"
      />
      <div
        aria-hidden
        className="absolute inset-x-2 top-4 bottom-1 z-[1] -rotate-[0.45deg] rounded-[1.4rem] border border-paper-edge bg-paper"
      />

      {/* Yırtılırken altta görünen sonraki ay */}
      {phase !== "idle" && (
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-2 z-[2]">
          <Face {...p} year={next.getFullYear()} month={next.getMonth()} justAdded={null} inert />
        </div>
      )}

      <motion.div
        key={`${p.year}-${p.month}`}
        className="relative z-[3]"
        initial={enter === "prev" ? { opacity: 0, y: -28, rotate: -2.5 } : false}
        animate={{ opacity: 1, y: 0, rotate: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 26 }}
        style={{ transformOrigin: "0% 0%" }}
      >
        <motion.div className="relative" style={{ rotate, y, x, opacity: fade, transformOrigin: "0% 0%" }}>
          <Face {...p} onPrev={prev} onNext={tear} pan={pan} />

          {/* Koparma köşesi */}
          <motion.div
            role="button"
            tabIndex={0}
            aria-label="Yaprağı kopar: sonraki ay"
            title="Köşeden tutup aşağı çek"
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), tear())}
            {...pan}
            onTap={() => {
              // Dokununca küçük bir kıpırtı: "beni çek"
              if (busy.current || reduce) return;
              animate(pull, [0, 46, 0], { duration: 0.6, ease: "easeInOut" });
            }}
            className="group absolute right-0 bottom-0 z-[4] cursor-grab touch-none select-none active:cursor-grabbing"
            style={{ width: curl, height: curl }}
          >
            {/* Kalkan köşenin altından bir sonraki yaprak görünür */}
            <span
              aria-hidden
              className="absolute inset-0 rounded-br-[1.4rem]"
              style={{
                clipPath: "polygon(100% 0, 100% 100%, 0 100%)",
                background: "color-mix(in srgb, var(--paper-ink) 9%, var(--paper))",
              }}
            />
            {/* Kıvrılan kâğıt (arka yüzü) */}
            <span
              aria-hidden
              className="absolute inset-0"
              style={{ filter: "drop-shadow(-2px -2px 3px rgb(0 0 0 / 0.2))" }}
            >
              <span
                className="absolute inset-0 rounded-tl-[6px] transition-[filter] group-hover:brightness-[0.97]"
                style={{
                  clipPath: "polygon(0 0, 100% 0, 0 100%)",
                  background:
                    "linear-gradient(135deg, color-mix(in srgb, var(--paper-ink) 3%, var(--paper)) 25%, color-mix(in srgb, var(--paper-ink) 17%, var(--paper)) 100%)",
                }}
              />
            </span>
          </motion.div>
        </motion.div>
      </motion.div>
    </section>
  );
}

function Face({
  year,
  month,
  items,
  today,
  selected,
  justAdded,
  busyMonths,
  onPickDay,
  onAdd,
  onOpenItem,
  onJump,
  onToday,
  onPrev,
  onNext,
  inert,
  pan,
}: Props & { onPrev?: () => void; onNext?: () => void; inert?: boolean; pan?: Record<string, unknown> }) {
  const first = new Date(year, month, 1);
  const start = startOfWeek(first);
  const weeks = Array.from({ length: 6 }, (_, w) => Array.from({ length: 7 }, (_, i) => addDays(start, w * 7 + i)));
  const isThisMonth = today.slice(0, 7) === `${year}-${String(month + 1).padStart(2, "0")}`;

  return (
    <div
      className="shadow-soft relative overflow-hidden rounded-[1.4rem] border border-paper-edge bg-paper text-paper-ink"
      {...(inert ? { inert: true } : {})}
    >
      {/* Cilt: spiral halkalar */}
      <div className="relative h-8 border-b border-paper-edge bg-desk">
        <div className="absolute inset-x-8 top-0 flex justify-between">
          {Array.from({ length: RINGS }, (_, i) => (
            <span key={i} aria-hidden className="relative block h-8 w-3">
              <span className="absolute top-[18px] left-0 size-3 rounded-full bg-background shadow-[inset_0_1px_2px_rgb(0_0_0/0.35)]" />
              <span className="absolute -top-1 left-[3px] h-[26px] w-[6px] rounded-full bg-gradient-to-r from-muted-foreground/50 via-muted-foreground/20 to-muted-foreground/60" />
            </span>
          ))}
        </div>
      </div>
      {/* Delikli koparma çizgisi */}
      <div aria-hidden className="mx-3 mt-1.5 border-t-2 border-dotted border-paper-line" />

      <motion.header
        {...(pan ?? {})}
        title={pan ? "Aşağı çekip yaprağı koparabilirsin" : undefined}
        className={cn(
          "flex flex-wrap items-end justify-between gap-3 px-6 pt-3 pb-2",
          pan && "cursor-grab touch-pan-x select-none active:cursor-grabbing",
        )}
      >
        <h2 className="font-display text-[2.3rem] leading-none font-semibold tracking-tight">
          {MONTHS[month]} <span className="font-normal text-muted-foreground">{year}</span>
        </h2>
        <div className="flex items-center gap-1">
          {!isThisMonth && (
            <button
              type="button"
              onClick={onToday}
              className="h-9 rounded-full px-3.5 text-sm font-medium text-primary transition-colors hover:bg-primary/10"
            >
              Bugün
            </button>
          )}
          <button
            type="button"
            onClick={onPrev}
            aria-label="Önceki ay"
            className="grid size-9 place-items-center rounded-full transition-colors hover:bg-[color-mix(in_srgb,var(--paper-ink)_8%,transparent)]"
          >
            <ChevronLeft className="size-5" />
          </button>
          <button
            type="button"
            onClick={onNext}
            aria-label="Sonraki ay"
            className="grid size-9 place-items-center rounded-full transition-colors hover:bg-[color-mix(in_srgb,var(--paper-ink)_8%,transparent)]"
          >
            <ChevronRight className="size-5" />
          </button>
        </div>
      </motion.header>

      {/* Ay şeridi */}
      <nav aria-label="Aylar" className="flex scrollbar-none gap-0.5 overflow-x-auto px-5 pb-3">
        {MONTHS_SHORT.map((m, i) => {
          const on = i === month;
          const key = `${year}-${String(i + 1).padStart(2, "0")}`;
          return (
            <button
              key={m}
              type="button"
              onClick={() => onJump(year, i)}
              aria-current={on ? "date" : undefined}
              className={cn(
                "relative h-7 shrink-0 rounded-full px-2.5 text-xs font-medium transition-colors",
                on
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-[color-mix(in_srgb,var(--paper-ink)_7%,transparent)] hover:text-paper-ink",
              )}
            >
              {m}
              {!on && busyMonths.has(key) && (
                <span
                  aria-hidden
                  className="absolute bottom-0.5 left-1/2 size-1 -translate-x-1/2 rounded-full bg-primary/70"
                />
              )}
            </button>
          );
        })}
      </nav>

      <div className="grid grid-cols-7 border-t border-paper-line px-0 text-xs font-medium text-muted-foreground">
        {WEEKDAYS_SHORT.map((w, i) => (
          <div key={w} className={cn("px-2.5 py-1.5", i >= 5 && "text-primary/80")}>
            {w}
          </div>
        ))}
      </div>

      <div role="grid" aria-label="Günler" className="border-t border-paper-line">
        {weeks.map((days, w) => (
          <Week
            key={w}
            days={days}
            month={month}
            items={items}
            today={today}
            selected={selected}
            justAdded={justAdded}
            onPickDay={onPickDay}
            onAdd={onAdd}
            onOpenItem={onOpenItem}
            last={w === 5}
          />
        ))}
      </div>
      <p className="px-6 py-2.5 pr-20 text-xs text-muted-foreground">
        Sonraki aya geçmek için ay adından ya da sağ alt köşeden tutup aşağı çek.
      </p>
    </div>
  );
}

function Week({
  days,
  month,
  items,
  today,
  selected,
  justAdded,
  onPickDay,
  onAdd,
  onOpenItem,
  last,
}: {
  days: Date[];
  month: number;
  items: CalItem[];
  today: string;
  selected: string;
  justAdded?: string | null;
  onPickDay: Props["onPickDay"];
  onAdd: Props["onAdd"];
  onOpenItem: Props["onOpenItem"];
  last: boolean;
}) {
  const keys = days.map(ymd);
  const from = keys[0];
  const to = keys[6];

  // Çok günlü kayıtlar: hafta boyunca uzanan şeritler (şerit yolları açgözlü yerleşir)
  const spans = items
    .filter(
      (i) => i.endDay > i.day && i.day <= to && i.endDay >= from && i.layer !== "holidays" && i.layer !== "payday",
    )
    .sort((a, b) => a.day.localeCompare(b.day) || b.endDay.localeCompare(a.endDay));
  const lanes: [number, number][][] = [];
  const placed = spans.map((i) => {
    const s = i.day < from ? 0 : keys.indexOf(i.day);
    const e = i.endDay > to ? 6 : keys.indexOf(i.endDay);
    let lane = lanes.findIndex((l) => l.every(([a, b]) => e < a || s > b));
    if (lane < 0) lane = lanes.push([]) - 1;
    lanes[lane].push([s, e]);
    return { i, s, e, lane, cutL: i.day < from, cutR: i.endDay > to };
  });
  const laneCount = Math.min(lanes.length, 3);

  return (
    <div role="row" className={cn("relative grid grid-cols-7", !last && "border-b border-paper-line")}>
      {days.map((d, c) => {
        const key = keys[c];
        const out = d.getMonth() !== month;
        const singles = items.filter((i) => i.day === key && i.endDay === key);
        const holiday = singles.find((i) => i.layer === "holidays");
        const pay = singles.some((i) => i.layer === "payday");
        const list = singles.filter((i) => i.layer !== "holidays" && i.layer !== "payday");
        const hidden = placed.filter((x) => x.lane >= 3 && x.s <= c && x.e >= c).length;
        const fits = !hidden && list.length <= 3;
        const shown = fits ? list : list.slice(0, 2);
        const more = list.length - shown.length + hidden;
        const isToday = key === today;
        return (
          <div
            key={key}
            role="gridcell"
            tabIndex={0}
            aria-label={`${d.getDate()}${holiday ? `, ${holiday.title}` : ""}${pay ? ", maaş günü" : ""}${list.length ? `, ${list.length} kayıt` : ""}`}
            aria-selected={key === selected}
            data-day={key}
            onClick={(e) => onPickDay(key, e.currentTarget.getBoundingClientRect())}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onPickDay(key, e.currentTarget.getBoundingClientRect());
              }
            }}
            className={cn(
              "group/cell relative min-h-[6rem] cursor-pointer px-1.5 pb-1.5 transition-colors outline-none",
              c > 0 && "border-l border-paper-line/70",
              c >= 5 && "bg-[color-mix(in_srgb,var(--paper-ink)_2.5%,transparent)]",
              holiday && "bg-warning/10",
              "hover:bg-[color-mix(in_srgb,var(--primary)_5%,transparent)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
              key === selected && !isToday && "bg-[color-mix(in_srgb,var(--primary)_7%,transparent)]",
            )}
            style={{ paddingTop: 30 + laneCount * LANE }}
          >
            <span
              className={cn(
                "absolute top-1.5 left-1.5 grid h-6 min-w-6 place-items-center rounded-full px-1 text-sm font-semibold tabular-nums",
                isToday && "bg-primary text-primary-foreground shadow-[0_4px_10px_-4px_var(--primary)]",
                out && !isToday && "opacity-35",
                !out && c >= 5 && !isToday && "text-primary/80",
              )}
            >
              {d.getDate()}
            </span>
            {holiday && (
              <span
                className={cn(
                  "absolute top-2 right-1.5 left-9 truncate text-right text-[10px] leading-tight font-medium text-warning",
                  out && "opacity-50",
                )}
                title={holiday.title}
              >
                {holiday.title}
              </span>
            )}
            {pay && (
              <PayStamp className={cn("absolute right-1.5", holiday ? "top-6" : "top-1.5", out && "opacity-50")} />
            )}

            <div className={cn("space-y-1", out && "opacity-55")}>
              {shown.map((i) =>
                i.layer === "personal" ? (
                  <MiniSticky key={i.id} item={i} wiggle={i.id === justAdded} onClick={(r) => onOpenItem(i, r)} />
                ) : (
                  <Line key={i.id} item={i} onClick={(r) => onOpenItem(i, r)} />
                ),
              )}
              {more > 0 && (
                <span className="block px-1 text-[11px] font-medium text-muted-foreground">+{more} daha</span>
              )}
            </div>

            <button
              type="button"
              aria-label={`${d.getDate()}'e ekle`}
              onClick={(e) => {
                e.stopPropagation();
                onAdd(key, (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect());
              }}
              className="shadow-soft absolute right-1 bottom-1 grid size-6 place-items-center rounded-full bg-primary text-primary-foreground opacity-0 transition-opacity group-hover/cell:opacity-100 focus-visible:opacity-100"
            >
              <Plus className="size-3.5" />
            </button>
          </div>
        );
      })}

      {/* Çok günlü şeritler */}
      {placed
        .filter((x) => x.lane < 3)
        .map(({ i, s, e, lane, cutL, cutR }) => (
          <button
            key={i.id}
            type="button"
            data-cal-item={i.id}
            onClick={(ev) => {
              ev.stopPropagation();
              onOpenItem(i, ev.currentTarget.getBoundingClientRect());
            }}
            className={cn(
              "absolute z-[1] flex items-center gap-1 truncate px-2 text-left text-[11px] leading-none font-semibold transition-[filter] hover:brightness-95",
              i.layer === "personal" ? "text-[var(--sticky-ink)]" : "text-paper-ink",
              cutL ? "rounded-l-none" : "rounded-l-md",
              cutR ? "rounded-r-none" : "rounded-r-md",
            )}
            style={{
              left: `calc(${(s / 7) * 100}% + ${cutL ? 0 : 4}px)`,
              width: `calc(${((e - s + 1) / 7) * 100}% - ${(cutL ? 0 : 4) + (cutR ? 0 : 4)}px)`,
              top: 30 + lane * LANE,
              height: LANE - 3,
              background: i.layer === "personal" ? i.color : `color-mix(in srgb, ${i.color} 24%, var(--paper))`,
              boxShadow: i.layer === "personal" ? undefined : `inset 3px 0 0 ${i.color}`,
            }}
          >
            {cutL && <span aria-hidden>←</span>}
            <span className="truncate">{i.title}</span>
            {cutR && (
              <span aria-hidden className="ml-auto">
                →
              </span>
            )}
          </button>
        ))}
    </div>
  );
}
