"use client";

import { AnimatePresence, motion } from "motion/react";
import { Clock } from "lucide-react";
import { useState } from "react";
import { Select } from "@/components/ui/select";
import { TimeSelect } from "@/components/ui/time-select";
import { cn } from "@/lib/utils";
import { hoursFor, useSettings, type DayHours, type WorkHours } from "@/stores/settings";
import type { Payday } from "@/features/calendar/payday";
import { useModule } from "@/components/shell/shell-context";
import type { StaleMonths } from "@/features/handbook/types";
import { PaydayRow } from "./payday-row";
import { StaleRow } from "./stale-row";
import { Chips, DAY_NAMES, DayRuler, Field, FieldGrid, Panel, Warn, dayPhrase, useAutosave } from "./parts";

const LUNCH = [0, 30, 45, 60, 90];
const SHORT = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const span = (h: DayHours) => toMin(h.end) - toMin(h.start);
const dur = (m: number) => `${Math.floor(m / 60)} sa${m % 60 ? ` ${m % 60} dk` : ""}`;

/** Haftalık sütunlarda saat ölçeği */
const R0 = 6 * 60;
const R1 = 22 * 60;
const pct = (m: number) => ((Math.min(Math.max(m, R0), R1) - R0) / (R1 - R0)) * 100;

type DayMode = "std" | "own" | "off";
const modeOf = (w: WorkHours, i: number): DayMode => (!w.days.includes(i) ? "off" : w.exceptions?.[i] ? "own" : "std");

/** Çalışma saatleri: cetvel, standart gün (mesai + öğle yan yana) ve günlere göre hafta */
export function WorkTab({ payday, now, handbookStale }: { payday?: Payday; now: string; handbookStale?: StaleMonths }) {
  const handbookOn = useModule("elkitabi");
  const work = useSettings((s) => s.work);
  const save = useSettings((s) => s.setWork);
  const check = (w: WorkHours) => {
    if (!w.days.length) return "En az bir çalışma günü seç.";
    if (toMin(w.end) <= toMin(w.start)) return "Mesai bitişi başlangıçtan sonra olmalı.";
    if (w.lunchMin > 0 && (toMin(w.lunchStart) < toMin(w.start) || toMin(w.lunchStart) + w.lunchMin > toMin(w.end)))
      return "Öğle arası mesai saatlerinin içinde olmalı.";
    const bad = Object.entries(w.exceptions ?? {}).find(([, h]) => h && toMin(h.end) <= toMin(h.start));
    if (bad) return `${DAY_NAMES[Number(bad[0])]} için bitiş başlangıçtan sonra olmalı.`;
    return null;
  };
  const d = useAutosave<WorkHours>(work, save, { delay: 300, valid: (w) => !check(w) });
  const v = d.value;
  const problem = check(v);
  const std = { start: v.start, end: v.end };
  // Haftalık toplam: öğle arası yalnızca o günün saatlerine tamamen sığıyorsa düşülür
  const weekMin = [0, 1, 2, 3, 4, 5, 6].reduce((a, i) => {
    const h = hoursFor(v, i);
    if (!h) return a;
    const ls = toMin(v.lunchStart);
    const fits = v.lunchMin > 0 && ls >= toMin(h.start) && ls + v.lunchMin <= toMin(h.end);
    return a + Math.max(0, span(h) - (fits ? v.lunchMin : 0));
  }, 0);

  const [sel, setSel] = useState<number>(() => (work.days.includes(5) ? 5 : 0));
  const mode = modeOf(v, sel);
  const setMode = (m: DayMode) => {
    const ex = { ...(v.exceptions ?? {}) };
    let days = v.days;
    if (m === "off") {
      days = v.days.filter((x) => x !== sel);
      delete ex[sel];
    } else {
      if (!days.includes(sel)) days = [...days, sel].sort();
      if (m === "own") ex[sel] = ex[sel] ?? { start: v.start, end: sel === 5 ? "15:00" : v.end };
      else delete ex[sel];
    }
    d.set({ days, exceptions: ex });
  };
  const setOwn = (patch: Partial<DayHours>) => {
    const cur = v.exceptions?.[sel] ?? std;
    d.set({ exceptions: { ...(v.exceptions ?? {}), [sel]: { ...cur, ...patch } } });
  };

  return (
    <Panel
      id="mesai"
      icon={Clock}
      title="Çalışma saatleri"
      note={
        problem ? (
          "Çizelge, hatırlatmalar ve paydos sayacı bu saatlere göre çalışır."
        ) : (
          <>
            Ekip <span className="font-medium text-foreground">{dayPhrase(v.days)}</span> çalışıyor; haftada{" "}
            <span className="font-medium text-foreground">{dur(weekMin)}</span>.
          </>
        )
      }
    >
      <div className="pt-2 pb-3">
        <DayRuler work={v} />
      </div>

      <FieldGrid>
        <Field label="Mesai" hint="Standart gün · çizelge bir saat öncesinden başlar">
          <div className="flex flex-wrap items-center gap-2">
            <TimeSelect
              label="Mesai başlangıcı"
              value={v.start}
              onChange={(start) => d.set({ start })}
              min="05:00"
              max="13:00"
              className="w-28"
            />
            <span className="text-sm text-muted-foreground">–</span>
            <TimeSelect
              label="Mesai bitişi"
              value={v.end}
              onChange={(end) => d.set({ end })}
              min="12:00"
              max="23:30"
              from={v.start}
              className="w-28"
            />
          </div>
        </Field>
        <Field label="Öğle arası" hint="Cetvelde taralı kısım">
          <div className="flex flex-wrap items-center gap-2">
            <TimeSelect
              label="Öğle arası başlangıcı"
              value={v.lunchStart}
              onChange={(lunchStart) => d.set({ lunchStart })}
              min={v.start}
              max={v.end}
              step={15}
              className={cn("w-28", v.lunchMin === 0 && "pointer-events-none opacity-40")}
            />
            <Select
              label="Öğle arası süresi"
              value={String(v.lunchMin)}
              onChange={(m) => d.set({ lunchMin: Number(m) })}
              options={LUNCH.map((m) => ({ value: String(m), label: m ? `${m} dk` : "Yok" }))}
              className="w-28"
            />
          </div>
        </Field>
      </FieldGrid>

      {/* Hafta: her gün bir sütun; dokununca o günün saatleri değişir */}
      <div className="py-4">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="text-sm font-medium">Günler</p>
          <p className="text-xs text-muted-foreground">Bir güne dokun: standart, özel saat ya da tatil.</p>
        </div>

        <div role="radiogroup" aria-label="Gün seç" className="grid grid-cols-7 gap-1.5 sm:gap-2">
          {SHORT.map((label, i) => {
            const h = hoursFor(v, i);
            const m = modeOf(v, i);
            const on = sel === i;
            return (
              <button
                key={i}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={`${DAY_NAMES[i]}: ${h ? `${h.start}–${h.end}` : "tatil"}`}
                onClick={() => setSel(i)}
                className={cn(
                  "group relative flex flex-col items-center gap-2 rounded-2xl px-1 pt-2.5 pb-2 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary",
                  on ? "bg-muted" : "hover:bg-muted/60",
                )}
              >
                <span className={cn("text-xs font-semibold", m === "off" ? "text-muted-foreground" : "text-foreground")}>
                  {label}
                </span>
                {/* 06–22 dikey ölçek */}
                <span className="relative h-24 w-3 rounded-full bg-muted-foreground/10 sm:w-3.5">
                  {h ? (
                    <motion.span
                      className={cn("absolute inset-x-0 rounded-full", m === "own" ? "bg-chart-3" : "bg-primary/85")}
                      initial={false}
                      animate={{ top: `${pct(toMin(h.start))}%`, height: `${pct(toMin(h.end)) - pct(toMin(h.start))}%` }}
                      transition={{ type: "spring", stiffness: 260, damping: 28 }}
                    />
                  ) : (
                    <span className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-sm">☕</span>
                  )}
                </span>
                <span className="text-[10px] leading-tight text-muted-foreground tabular-nums sm:text-[11px]">
                  {h ? (
                    <>
                      {h.start}
                      <br />
                      {h.end}
                    </>
                  ) : (
                    <>
                      tatil
                      <br />
                      &nbsp;
                    </>
                  )}
                </span>
                {on && (
                  <motion.span
                    layoutId="work-day-dot"
                    className="absolute -bottom-1 size-1.5 rounded-full bg-primary"
                    transition={{ type: "spring", stiffness: 420, damping: 30 }}
                  />
                )}
              </button>
            );
          })}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={sel}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
            className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-3"
          >
            <p className="w-24 shrink-0 font-display text-base font-semibold tracking-tight">{DAY_NAMES[sel]}</p>
            <Chips
              label={`${DAY_NAMES[sel]} çalışma şekli`}
              value={mode}
              onChange={setMode}
              options={[
                { value: "std", label: `Standart · ${v.start}–${v.end}` },
                { value: "own", label: "Özel saat" },
                { value: "off", label: "Tatil" },
              ]}
            />
            <AnimatePresence initial={false}>
              {mode === "own" && (
                <motion.span
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -6 }}
                  className="flex items-center gap-2"
                >
                  <TimeSelect
                    label={`${DAY_NAMES[sel]} başlangıç`}
                    value={(v.exceptions?.[sel] ?? std).start}
                    onChange={(start) => setOwn({ start })}
                    min="05:00"
                    max="14:00"
                    className="w-28"
                  />
                  <span className="text-sm text-muted-foreground">–</span>
                  <TimeSelect
                    label={`${DAY_NAMES[sel]} bitiş`}
                    value={(v.exceptions?.[sel] ?? std).end}
                    onChange={(end) => setOwn({ end })}
                    min="09:00"
                    max="23:30"
                    from={(v.exceptions?.[sel] ?? std).start}
                    className="w-28"
                  />
                </motion.span>
              )}
            </AnimatePresence>
          </motion.div>
        </AnimatePresence>
      </div>

      {problem && (
        <div className="pb-2">
          <Warn>{problem}</Warn>
        </div>
      )}

      <div className="mt-2 border-t border-border/70">
        <PaydayRow initial={payday} now={now} />
        {handbookOn && handbookStale !== undefined && <StaleRow initial={handbookStale} />}
      </div>
    </Panel>
  );
}
