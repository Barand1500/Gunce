"use client";

import { Clock } from "lucide-react";
import { Select } from "@/components/ui/select";
import { TimeSelect } from "@/components/ui/time-select";
import { cn } from "@/lib/utils";
import { useSettings, type WorkHours } from "@/stores/settings";
import { DayRuler, Panel, Row, Warn, WeekLetters, dayPhrase, useAutosave } from "./parts";

const LUNCH = [0, 30, 45, 60, 90];
const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

/** Çalışma saatleri: cetvel + mesai, öğle arası, günler */
export function WorkTab() {
  const work = useSettings((s) => s.work);
  const save = useSettings((s) => s.setWork);
  const check = (w: WorkHours) => {
    if (!w.days.length) return "En az bir çalışma günü seç.";
    if (toMin(w.end) <= toMin(w.start)) return "Mesai bitişi başlangıçtan sonra olmalı.";
    if (w.lunchMin > 0 && (toMin(w.lunchStart) < toMin(w.start) || toMin(w.lunchStart) + w.lunchMin > toMin(w.end)))
      return "Öğle arası mesai saatlerinin içinde olmalı.";
    return null;
  };
  const d = useAutosave<WorkHours>(work, save, { delay: 300, valid: (w) => !check(w) });
  const v = d.value;
  const problem = check(v);
  const total = toMin(v.end) - toMin(v.start) - v.lunchMin;
  const dur = `${Math.floor(total / 60)} saat${total % 60 ? ` ${total % 60} dakika` : ""}`;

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
            Ekip <span className="font-medium text-foreground">{dayPhrase(v.days)}</span>, günde{" "}
            <span className="font-medium text-foreground">{dur}</span> çalışıyor.
          </>
        )
      }
    >
      <div className="pt-2 pb-3">
        <DayRuler work={v} />
      </div>
      <Row label="Mesai" hint="Çizelge bir saat öncesinden başlar">
        <TimeSelect
          label="Mesai başlangıcı"
          value={v.start}
          onChange={(start) => d.set({ start })}
          min="05:00"
          max="13:00"
          className="w-32"
        />
        <span className="text-sm text-muted-foreground">ile</span>
        <TimeSelect
          label="Mesai bitişi"
          value={v.end}
          onChange={(end) => d.set({ end })}
          min="12:00"
          max="23:30"
          from={v.start}
          className="w-32"
        />
        <span className="text-sm text-muted-foreground">arası</span>
      </Row>
      <Row label="Öğle arası" hint="Cetvelde taralı kısım">
        <TimeSelect
          label="Öğle arası başlangıcı"
          value={v.lunchStart}
          onChange={(lunchStart) => d.set({ lunchStart })}
          min={v.start}
          max={v.end}
          step={15}
          className={cn("w-32", v.lunchMin === 0 && "pointer-events-none opacity-40")}
        />
        <Select
          label="Öğle arası süresi"
          value={String(v.lunchMin)}
          onChange={(m) => d.set({ lunchMin: Number(m) })}
          options={LUNCH.map((m) => ({ value: String(m), label: m ? `${m} dk` : "Yok" }))}
          className="w-28"
        />
      </Row>
      <Row label="Günler" hint="Diğer günlerde çizelge boş görünür">
        <WeekLetters value={v.days} onChange={(days) => d.set({ days })} />
      </Row>
      {problem && (
        <div className="pb-2">
          <Warn>{problem}</Warn>
        </div>
      )}
    </Panel>
  );
}
