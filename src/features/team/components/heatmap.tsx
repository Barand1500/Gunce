"use client";

import { AnimatePresence, motion } from "motion/react";
import { useRef, useState } from "react";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

/** 0–4 seviye → tek renk (terrakota) yoğunluğu; token'lardan karışım */
export const LEVEL_BG = [
  "var(--muted)",
  "color-mix(in srgb, var(--primary) 28%, var(--muted))",
  "color-mix(in srgb, var(--primary) 50%, var(--muted))",
  "color-mix(in srgb, var(--primary) 75%, var(--muted))",
  "var(--primary)",
];

export function levelOf(v: number, max: number) {
  if (v <= 0 || max <= 0) return 0;
  return Math.min(4, Math.max(1, Math.ceil((v / max) * 4)));
}

export function Legend({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-1.5 text-[11px] text-muted-foreground", className)}>
      Az
      {LEVEL_BG.map((bg, i) => (
        <span key={i} className="size-2.5 rounded-[3px]" style={{ background: bg }} />
      ))}
      Çok
    </div>
  );
}

type Day = { date: string; count: number };
type Cell = { day: Day | null; future?: boolean };
type MonthBlock = { key: string; label: string; total: number; cols: number; cells: Cell[] };

const WD_LABELS = ["Pzt", "", "Çar", "", "Cum", "", ""];
const wdOf = (d: Date) => (d.getDay() + 6) % 7; // Pzt = 0

/** Günleri takvim aylarına böl. Baştaki yarım ay atılır; içinde bulunulan ay sonuna kadar (boş) tamamlanır. */
function toMonths(days: Day[]): MonthBlock[] {
  const groups = new Map<string, Day[]>();
  for (const d of days) {
    const dt = new Date(d.date);
    const key = `${dt.getFullYear()}-${dt.getMonth()}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(d);
  }
  const list = [...groups.entries()];
  // İlk ay 1'inden başlamıyorsa (yarım) at — tek ay kaldıysa tut
  if (list.length > 1 && new Date(list[0][1][0].date).getDate() > 1) list.shift();

  return list.map(([key, ds], i) => {
    const first = new Date(ds[0].date);
    const cells: Cell[] = Array.from({ length: wdOf(first) }, () => ({ day: null }));
    for (const d of ds) cells.push({ day: d });
    if (i === list.length - 1) {
      // Ayın kalan günleri: "ay devam ediyor" hissi için silik kareler
      const last = new Date(ds[ds.length - 1].date);
      const monthEnd = new Date(last.getFullYear(), last.getMonth() + 1, 0).getDate();
      for (let n = last.getDate() + 1; n <= monthEnd; n++) cells.push({ day: null, future: true });
    }
    return {
      key,
      label: formatDate(first.toISOString(), { month: "short" }),
      total: ds.reduce((a, d) => a + d.count, 0),
      cols: Math.ceil(cells.length / 7),
      cells,
    };
  });
}

/**
 * Günce izi — GitHub benzeri takvim, ay ay bloklar halinde.
 * Her blok bir ay (sütunlar haftalar, satırlar Pzt…Paz); aylar arasında boşluk var.
 * Harita kapsayıcının genişliğini doldurur: kare boyutu genişliğe göre ayarlanır.
 */
export function YearHeat({
  days,
  compact = false,
  animate = true,
  mobileMonths,
}: {
  days: Day[];
  /** Küçük kart: ay toplamı ve gün etiketleri gizli */
  compact?: boolean;
  animate?: boolean;
  /** Mobilde yalnızca son N ay */
  mobileMonths?: number;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<{ d: Day; x: number; y: number } | null>(null);
  const months = toMonths(days);
  const max = Math.max(1, ...days.map((d) => d.count));
  const gap = compact ? 3 : 4;

  const show = (d: Day, el: HTMLElement) => {
    const box = wrap.current?.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    if (box) setTip({ d, x: r.left - box.left + r.width / 2, y: r.top - box.top });
  };

  let n = 0;
  return (
    <div ref={wrap} className="relative" onPointerLeave={() => setTip(null)}>
      <div className="flex w-full" style={{ gap: compact ? 8 : 12 }}>
        {!compact && (
          <div className="flex shrink-0 flex-col pt-6" style={{ gap }}>
            {WD_LABELS.map((w, i) => (
              <span key={i} className="flex flex-1 items-center text-[10px] leading-none text-muted-foreground">
                {w}
              </span>
            ))}
          </div>
        )}
        {months.map((m, mi) => (
          <div
            key={m.key}
            className={cn("min-w-0", mobileMonths && mi < months.length - mobileMonths && "hidden sm:block")}
            style={{ flex: `${m.cols} 1 0` }}
          >
            <div className={cn("flex items-baseline justify-between gap-1", compact ? "mb-1.5 h-4" : "mb-2 h-4")}>
              <span className="truncate text-[11px] font-medium text-muted-foreground capitalize">{m.label}</span>
              {!compact && <span className="font-mono text-[10px] text-muted-foreground/70">{m.total}</span>}
            </div>
            <div
              className="grid grid-flow-col"
              style={{
                gap,
                gridTemplateRows: "repeat(7, auto)",
                gridTemplateColumns: `repeat(${m.cols}, minmax(0, 1fr))`,
              }}
            >
              {m.cells.map((c, ci) => {
                if (!c.day)
                  return (
                    <span
                      key={ci}
                      className={cn("aspect-square rounded-[3px]", c.future && "border border-dashed border-border")}
                    />
                  );
                const d = c.day;
                const i = n++;
                return (
                  <motion.span
                    key={ci}
                    initial={animate ? { scale: 0, opacity: 0 } : false}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{
                      delay: animate ? Math.min(i * 0.004, 0.7) : 0,
                      type: "spring",
                      stiffness: 500,
                      damping: 30,
                    }}
                    onPointerEnter={(e) => show(d, e.currentTarget)}
                    className={cn(
                      "aspect-square rounded-[3px] transition-shadow ring-inset",
                      tip?.d === d ? "ring-2 ring-foreground/50" : "ring-1 ring-foreground/[0.04]",
                    )}
                    style={{ background: LEVEL_BG[levelOf(d.count, max)] }}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Üzerine gelince ipucu */}
      <AnimatePresence>
        {tip && (
          <motion.div
            key="tip"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            className="shadow-soft pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-full rounded-lg bg-foreground px-2.5 py-1.5 text-[11px] whitespace-nowrap text-background"
            style={{ left: tip.x, top: tip.y - 6 }}
            suppressHydrationWarning
          >
            <span className="font-semibold">{tip.d.count ? `${tip.d.count} iz` : "İz yok"}</span>
            <span className="opacity-70">
              {" "}
              · {formatDate(tip.d.date, { day: "numeric", month: "long", weekday: "short" })}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const DAYS = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
const SHORT = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];

/** Verimli saatler — haftanın günü × 2 saatlik dilim (gönderilen ekran görüntüsündeki gibi). */
export function HourHeat({ hours }: { hours: number[][] }) {
  const [hover, setHover] = useState<{ d: number; b: number } | null>(null);
  const max = Math.max(...hours.flat());
  return (
    <div>
      <div className="grid gap-[5px]" style={{ gridTemplateColumns: "2.4rem repeat(12, minmax(0, 1fr))" }}>
        {hours.map((row, d) => (
          <div key={d} className="contents">
            <span className="self-center text-[11px] text-muted-foreground">{SHORT[d]}</span>
            {row.map((v, b) => (
              <motion.span
                key={b}
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: (d + b) * 0.018 }}
                onPointerEnter={() => setHover({ d, b })}
                onPointerLeave={() => setHover(null)}
                className={cn(
                  "aspect-square rounded-md ring-1 ring-foreground/5 transition-shadow ring-inset",
                  hover?.d === d && hover.b === b && "ring-2 ring-foreground/40",
                )}
                style={{ background: LEVEL_BG[levelOf(v, max)] }}
              />
            ))}
          </div>
        ))}
        <span />
        {Array.from({ length: 12 }, (_, b) => (
          <span key={b} className="pt-1 text-center font-mono text-[10px] text-muted-foreground">
            {String(b * 2).padStart(2, "0")}
          </span>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="h-4 truncate text-xs text-muted-foreground">
          {hover
            ? `${DAYS[hover.d]} ${String(hover.b * 2).padStart(2, "0")}:00–${String(hover.b * 2 + 2).padStart(2, "0")}:00 · ${hours[hover.d][hover.b]} iş`
            : ""}
        </p>
        <Legend />
      </div>
    </div>
  );
}

/** En yoğun gün + saat dilimi */
export function peakOf(hours: number[][]) {
  let best = { d: 0, b: 0, v: -1 };
  hours.forEach((row, d) => row.forEach((v, b) => v > best.v && (best = { d, b, v })));
  return `${DAYS[best.d]} ${String(best.b * 2).padStart(2, "0")}:00 civarı`;
}

/** Haritanın altındaki kısa bilgiler: en iyi ay, en yoğun gün, aktif gün ortalaması */
export function heatFacts(days: Day[]) {
  const months = toMonths(days);
  const best = months.reduce((a, m) => (m.total > a.total ? m : a), months[0]);
  const byWd = Array(7).fill(0) as number[];
  for (const d of days) byWd[wdOf(new Date(d.date))] += d.count;
  const wd = byWd.indexOf(Math.max(...byWd));
  const active = days.filter((d) => d.count > 0);
  const avg = active.length ? active.reduce((a, d) => a + d.count, 0) / active.length : 0;
  return {
    bestMonth: `${formatDate(new Date(days.find((d) => `${new Date(d.date).getFullYear()}-${new Date(d.date).getMonth()}` === best.key)!.date).toISOString(), { month: "long" })}`,
    bestTotal: best.total,
    busiestDay: DAYS[wd],
    avg: avg.toLocaleString("tr-TR", { maximumFractionDigits: 1 }),
  };
}
