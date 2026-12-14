"use client";

import { motion } from "motion/react";
import { useLayoutEffect, useRef, useState } from "react";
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

const WD = ["Pzt", "", "Çar", "", "Cum", "", ""];

/**
 * Günce izi — GitHub benzeri takvim. Sütunlar haftalar, satırlar Pzt…Paz.
 * Her kare o günkü rapor + tamamlanan görev sayısı.
 */
export function YearHeat({ days, size = 13, gap = 3, animate = true }: { days: { date: string; count: number }[]; size?: number; gap?: number; animate?: boolean }) {
  const scroller = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<{ date: string; count: number } | null>(null);

  // Haftaya böl: ilk günün haftanın kaçıncı günü olduğuna göre boşluk bırak
  const firstWd = (new Date(days[0].date).getDay() + 6) % 7;
  const cells: ({ date: string; count: number } | null)[] = [...Array(firstWd).fill(null), ...days];
  const weeks: (typeof cells)[] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  const max = Math.max(...days.map((d) => d.count));

  // Ay etiketleri: ayın ilk haftası
  const months = weeks.map((w, i) => {
    const d = w.find(Boolean);
    if (!d) return null;
    const m = formatDate(d.date, { month: "short" });
    const prev = i > 0 ? weeks[i - 1].find(Boolean) : null;
    return !prev || formatDate(prev.date, { month: "short" }) !== m ? m : null;
  });

  useLayoutEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, []);

  return (
    <div>
      <div ref={scroller} className="overflow-x-auto pb-1">
        <div className="inline-flex gap-2">
          <div className="flex flex-col pt-5" style={{ gap }}>
            {WD.map((w, i) => (
              <span key={i} className="text-[10px] leading-none text-muted-foreground" style={{ height: size, lineHeight: `${size}px` }}>
                {w}
              </span>
            ))}
          </div>
          <div>
            <div className="relative h-5">
              {months.map(
                (m, i) =>
                  m && (
                    <span key={i} className="absolute text-[10px] text-muted-foreground" style={{ left: i * (size + gap) }}>
                      {m}
                    </span>
                  ),
              )}
            </div>
            <div className="flex" style={{ gap }}>
              {weeks.map((w, wi) => (
                <div key={wi} className="flex flex-col" style={{ gap }}>
                  {w.map((d, di) =>
                    d ? (
                      <motion.span
                        key={di}
                        initial={animate ? { scale: 0, opacity: 0 } : false}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ delay: animate ? wi * 0.012 + di * 0.01 : 0, type: "spring", stiffness: 500, damping: 30 }}
                        onPointerEnter={() => setHover(d)}
                        onPointerLeave={() => setHover(null)}
                        className="block rounded-[3px] ring-inset hover:ring-2 hover:ring-foreground/40"
                        style={{ width: size, height: size, background: LEVEL_BG[levelOf(d.count, max)] }}
                      />
                    ) : (
                      <span key={di} style={{ width: size, height: size }} />
                    ),
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="mt-2 flex items-center justify-between gap-3">
        <p className="h-4 truncate text-xs text-muted-foreground" suppressHydrationWarning>
          {hover
            ? `${formatDate(hover.date, { day: "numeric", month: "long", weekday: "long" })} · ${hover.count ? `${hover.count} iz` : "iz yok"}`
            : ""}
        </p>
        <Legend />
      </div>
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
          {hover ? `${DAYS[hover.d]} ${String(hover.b * 2).padStart(2, "0")}:00–${String(hover.b * 2 + 2).padStart(2, "0")}:00 · ${hours[hover.d][hover.b]} iş` : ""}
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
