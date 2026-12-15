"use client";

import { motion } from "motion/react";
import { useId, useRef, useState } from "react";
import { Switch } from "@/components/ui/switch";
import { savePayday } from "@/features/calendar/actions";
import { MONTHS, WEEKDAYS, parseYmd, weekdayIdx, ymd } from "@/features/calendar/dates";
import { holidayOn } from "@/features/calendar/holidays";
import { DEFAULT_PAYDAY, paydayOf, type Payday } from "@/features/calendar/payday";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/stores/workspace";
import { Row } from "./parts";

/** "1'i, 2'si, 3'ü…" (yalın tamlama eki) */
function suffix(n: number) {
  const map: Record<number, string> = {
    1: "i",
    2: "si",
    3: "ü",
    4: "ü",
    5: "i",
    6: "sı",
    7: "si",
    8: "i",
    9: "u",
    0: "u",
  };
  if (n === 20) return "si";
  return map[n % 10];
}

const DAYS = Array.from({ length: 28 }, (_, i) => i + 1);

/**
 * Maaş günü (Ayarlar › Çalışma saatleri). Takvimde herkes yalnızca GÜNÜ görür; tutar hiçbir yerde yok.
 * Solda ayın günleri (1–28) küçük bir takvim yaprağı gibi; sağda sıradaki üç maaş günü ve
 * hafta sonuna/tatile denk gelen ayda neden öne çekildiği.
 */
export function PaydayRow({ initial, now }: { initial?: Payday; now: string }) {
  const toast = useWorkspace((s) => s.toast);
  const [p, setP] = useState<Payday>(initial ?? DEFAULT_PAYDAY);
  const today = now.slice(0, 10);

  const save = async (next: Payday) => {
    if (next.day === p.day && next.enabled === p.enabled) return;
    const prev = p;
    setP(next);
    const r = await savePayday(next).catch(() => ({ ok: false as const, error: "Bağlantı koptu" }));
    if (!r.ok) {
      setP(prev);
      return toast(r.error, "info");
    }
    toast(next.enabled ? "Maaş günü kaydedildi 💸" : "Maaş günü takvimden kaldırıldı", "success");
  };

  return (
    <Row
      align="start"
      label="Maaş günü"
      hint="Takvimde herkes yalnızca günü görür, tutar asla. Hafta sonuna ya da tatile denk gelirse önceki iş günü ödenir."
    >
      <div className="flex w-full flex-wrap items-start gap-x-10 gap-y-5">
        <DayPicker value={p.day} onChange={(day) => save({ ...p, day })} dim={!p.enabled} />

        <div className="min-w-0 flex-1 basis-56">
          <span className="flex items-center gap-2.5 text-sm font-medium">
            <Switch checked={p.enabled} onChange={(enabled) => save({ ...p, enabled })} label="Takvimde göster" />
            Takvimde göster
          </span>
          {p.enabled ? (
            <Upcoming p={p} today={today} />
          ) : (
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              Kapalıyken takvimde maaş mührü çıkmaz; seçtiğin gün saklı kalır.
            </p>
          )}
        </div>
      </div>
    </Row>
  );
}

/* ─── Gün seçici ─────────────────────────────────────────── */

function DayPicker({
  value,
  onChange,
  dim,
}: {
  value: Payday["day"];
  onChange: (day: Payday["day"]) => void;
  dim: boolean;
}) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  // Klavye: oklar odağı gezdirir (gün içinde ±1, hafta ±7), Enter/Boşluk seçer
  const focusAt = (n: number) => ref.current?.querySelector<HTMLButtonElement>(`[data-day="${n}"]`)?.focus();
  const onKey = (e: React.KeyboardEvent) => {
    const cur = Number((document.activeElement as HTMLElement | null)?.dataset.day);
    if (!cur) return;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!step) return;
    e.preventDefault();
    // 29 = "ayın son iş günü"
    focusAt(Math.min(29, Math.max(1, cur > 28 ? (step < 0 ? 28 : 29) : cur + step)));
  };
  const selected = value === "last" ? 29 : value;
  const pill = (
    <motion.span
      layoutId={`payday-${id}`}
      className="absolute inset-0 rounded-full bg-primary shadow-[0_6px_14px_-8px_var(--primary)]"
      transition={{ type: "spring", stiffness: 440, damping: 34 }}
    />
  );

  return (
    <div
      ref={ref}
      role="radiogroup"
      aria-label="Maaş günü"
      onKeyDown={onKey}
      className={cn("w-[15.5rem] shrink-0 transition-opacity", dim && "opacity-55")}
    >
      <div className="grid grid-cols-7 gap-1">
        {DAYS.map((n) => {
          const on = n === value;
          return (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={`Ayın ${n}'${suffix(n)}`}
              tabIndex={n === selected ? 0 : -1}
              data-day={n}
              onClick={() => onChange(n)}
              className={cn(
                "relative grid size-8 place-items-center rounded-full text-[13px] font-medium tabular-nums transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-card",
                on ? "text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {on && pill}
              <span className="relative">{n}</span>
            </button>
          );
        })}
      </div>
      <button
        type="button"
        role="radio"
        aria-checked={value === "last"}
        tabIndex={selected === 29 ? 0 : -1}
        data-day={29}
        onClick={() => onChange("last")}
        className={cn(
          "relative mt-1.5 h-8 w-full rounded-full text-[13px] font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-card",
          value === "last"
            ? "text-primary-foreground"
            : "text-muted-foreground ring-1 ring-border ring-inset hover:bg-muted hover:text-foreground",
        )}
      >
        {value === "last" && pill}
        <span className="relative">Ayın son iş günü</span>
      </button>
    </div>
  );
}

/* ─── Sıradaki maaş günleri ──────────────────────────────── */

function Upcoming({ p, today }: { p: Payday; today: string }) {
  const t = parseYmd(today);
  const list: { key: string; note?: string }[] = [];
  for (let i = 0; list.length < 3 && i < 5; i++) {
    const y = t.getFullYear();
    const m = t.getMonth() + i;
    const key = paydayOf(p, y, m);
    if (!key || key < today) continue;
    list.push({ key, note: shiftNote(p, y, m, key) });
  }

  return (
    <div className="mt-4">
      <p className="text-xs font-medium text-muted-foreground">Sıradaki maaş günleri</p>
      <ol className="mt-2 space-y-2">
        {list.map(({ key, note }, i) => {
          const d = parseYmd(key);
          return (
            <li key={key} className="flex items-baseline gap-3">
              <span
                className={cn(
                  "w-7 shrink-0 text-right font-display text-xl leading-none font-semibold tabular-nums",
                  i === 0 ? "text-primary" : "text-foreground/80",
                )}
              >
                {d.getDate()}
              </span>
              <span className="min-w-0 text-sm">
                {MONTHS[d.getMonth()]} <span className="text-muted-foreground">{WEEKDAYS[weekdayIdx(d)]}</span>
                {key === today && <span className="ml-1.5 text-xs font-medium text-primary">bugün 💸</span>}
                {note && <span className="block text-xs text-muted-foreground">{note}</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** Seçilen gün hafta sonuna/tatile denk geldiyse: "14'ü Cumartesi, öne çekildi" */
function shiftNote(p: Payday, y: number, m: number, key: string): string | undefined {
  if (p.day === "last") return undefined; // "son iş günü" zaten kendisi
  const last = new Date(y, m + 1, 0).getDate();
  const nominal = new Date(y, m, Math.min(p.day, last));
  if (ymd(nominal) === key) return undefined;
  const n = nominal.getDate();
  const why = holidayOn(ymd(nominal))?.name ?? WEEKDAYS[weekdayIdx(nominal)];
  return `${n}'${suffix(n)} ${why}, öne çekildi`;
}
