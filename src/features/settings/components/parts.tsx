"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { create } from "zustand";
import { cn } from "@/lib/utils";
import type { WorkHours } from "@/stores/settings";

/*
 * Ayarların görsel dili: kutu yok. Sayfa bir belge gibi akar —
 * serif başlıklar, ince çizgiler, solda etiket sağda denetim.
 */

export const DAY_NAMES = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
const DAY_LETTERS = ["P", "S", "Ç", "P", "C", "C", "P"];

/* ─── Otomatik kaydetme ──────────────────────────────────── */

/** Son kaydın zamanı — sekme başlığının yanındaki "Kaydedildi ✓" mürekkebi bunu dinler */
export const useSaveInk = create<{ at: number; mark: () => void }>((set) => ({
  at: 0,
  mark: () => set({ at: Date.now() }),
}));

/**
 * Değişiklikleri kısa bir duraksamadan sonra kendiliğinden kaydeder.
 * `valid` false iken kaydetmez (uyarı ekranda kalır).
 */
export function useAutosave<T extends object>(
  stored: T,
  commit: (v: T) => void,
  { delay = 700, valid = () => true }: { delay?: number; valid?: (v: T) => boolean } = {},
) {
  const [draft, setDraft] = useState<T | null>(null);
  const value = draft ?? stored;
  const mark = useSaveInk((s) => s.mark);
  const latest = useRef({ commit, valid, stored });
  useEffect(() => {
    latest.current = { commit, valid, stored };
  });

  useEffect(() => {
    if (!draft) return;
    const { valid: ok, stored: cur } = latest.current;
    if (!ok(draft) || JSON.stringify(draft) === JSON.stringify(cur)) return;
    const t = setTimeout(() => {
      latest.current.commit(draft);
      mark();
    }, delay);
    return () => clearTimeout(t);
  }, [draft, delay, mark]);

  return { value, set: (patch: Partial<T>) => setDraft({ ...value, ...patch }) };
}

/** "Kaydedildi ✓" — son kayıttan sonra birkaç saniye görünür */
export function SavedInk() {
  const at = useSaveInk((s) => s.at);
  const [shownAt, setShownAt] = useState(0);
  useEffect(() => {
    if (!at) return;
    // Kayıt anını göster; birkaç saniye sonra söner
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setShownAt(at);
    const t = setTimeout(() => setShownAt(0), 2600);
    return () => clearTimeout(t);
  }, [at]);
  return (
    <AnimatePresence>
      {shownAt > 0 && (
        <motion.span
          key={shownAt}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="inline-flex items-center gap-1 font-serif text-base text-success italic"
          aria-live="polite"
        >
          <Check className="size-3.5" strokeWidth={2.5} />
          Kaydedildi
        </motion.span>
      )}
    </AnimatePresence>
  );
}

/* ─── Belge düzeni ───────────────────────────────────────── */

/** Bölüm: ince çizgiyle ayrılır; numara + serif başlık + italik not */
export function Section({
  id,
  num,
  title,
  note,
  aside,
  children,
  className,
}: {
  id?: string;
  num: string;
  title: string;
  note?: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      id={id ? `set-sec-${id}` : undefined}
      data-section={id}
      className={cn(
        "scroll-mt-28 border-t border-border pt-8 pb-10 first-of-type:border-t-0 first-of-type:pt-0",
        className,
      )}
    >
      <header className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <p className="font-mono text-[11px] tracking-[0.2em] text-muted-foreground">{num}</p>
          <h3 className="mt-1 font-serif text-[1.9rem] leading-none tracking-tight">{title}</h3>
          {note && <p className="mt-2 font-serif text-[1.02rem] text-muted-foreground italic">{note}</p>}
        </div>
        {aside}
      </header>
      <div className="@container">{children}</div>
    </section>
  );
}

/** Belge satırı: solda etiket + küçük not, sağda denetim; satırlar ince çizgiyle ayrılır */
export function Row({
  label,
  hint,
  children,
  align = "center",
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
  align?: "center" | "start";
}) {
  return (
    <div
      className={cn(
        "grid gap-2 border-t border-border/70 py-4 @lg:grid-cols-[minmax(140px,220px)_minmax(0,1fr)] @lg:gap-10",
        align === "center" ? "@lg:items-center" : "@lg:items-start",
      )}
    >
      <div className={cn(align === "start" && "@lg:pt-2")}>
        <p className="text-sm font-medium">{label}</p>
        {hint && <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{hint}</p>}
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">{children}</div>
    </div>
  );
}

/** Belgeye yakışan alan: yalnız alt çizgi */
export function LineInput({ className, suffix, ...props }: React.ComponentProps<"input"> & { suffix?: string }) {
  return (
    <label
      className={cn(
        "group flex h-10 w-full items-center gap-2 border-b border-input transition-colors focus-within:border-primary",
        className,
      )}
    >
      <input
        {...props}
        className="h-full w-full min-w-0 bg-transparent text-[0.95rem] outline-none placeholder:text-muted-foreground/45"
      />
      {suffix && <span className="shrink-0 font-mono text-xs text-muted-foreground">{suffix}</span>}
    </label>
  );
}

export function LineArea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      {...props}
      className={cn(
        "w-full resize-none border-b border-input bg-transparent py-2 text-[0.95rem] leading-relaxed transition-colors outline-none placeholder:text-muted-foreground/45 focus:border-primary",
        className,
      )}
    />
  );
}

/** Küçük uyarı satırı (kutu değil, mürekkep) */
export function Warn({ children }: { children: React.ReactNode }) {
  return <p className="w-full font-serif text-[0.95rem] text-destructive italic">{children}</p>;
}

/* ─── Gün harfleri ───────────────────────────────────────── */

/** P S Ç P C C P — yuvarlak harf düğmeleri */
export function WeekLetters({ value, onChange }: { value: number[]; onChange: (days: number[]) => void }) {
  return (
    <div className="flex gap-1.5" role="group" aria-label="Günler">
      {DAY_LETTERS.map((l, i) => {
        const on = value.includes(i);
        return (
          <button
            key={i}
            aria-pressed={on}
            aria-label={DAY_NAMES[i]}
            title={DAY_NAMES[i]}
            onClick={() => onChange(on ? value.filter((x) => x !== i) : [...value, i].sort())}
            className={cn(
              "grid size-9 place-items-center rounded-full font-serif text-[1.05rem] transition-colors",
              on
                ? "bg-foreground text-background"
                : "text-muted-foreground ring-1 ring-border ring-inset hover:text-foreground hover:ring-foreground/40",
              i >= 5 && !on && "italic",
            )}
          >
            {l}
          </button>
        );
      })}
    </div>
  );
}

export function dayPhrase(days: number[]) {
  if (days.length === 7) return "her gün";
  if (days.join() === "0,1,2,3,4") return "hafta içi her gün";
  if (days.join() === "5,6") return "hafta sonları";
  if (!days.length) return "hiçbir gün";
  return days.map((i) => DAY_NAMES[i]).join(", ");
}

/* ─── Gün cetveli ────────────────────────────────────────── */

const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const R0 = 6 * 60;
const R1 = 22 * 60;
const at = (m: number) => `${((Math.min(Math.max(m, R0), R1) - R0) / (R1 - R0)) * 100}%`;

/**
 * 06:00–22:00 cetveli: saat çentikleri, mesai mürekkebi, taralı öğle arası.
 * `marker` verilirse (örn. hatırlatma saati) cetvelin üstünde bir iğne gösterir.
 */
export function DayRuler({ work, marker, markerLabel }: { work: WorkHours; marker?: string; markerLabel?: string }) {
  const s = toMin(work.start);
  const e = toMin(work.end);
  const ok = e > s;
  const ls = toMin(work.lunchStart);
  const hours = Array.from({ length: 17 }, (_, i) => 6 + i);

  return (
    <div className={cn("relative pb-1 select-none", marker ? "pt-10" : "pt-2")} aria-hidden>
      {/* İğne */}
      {marker && (
        <motion.div
          className="absolute top-0 z-10 flex -translate-x-1/2 flex-col items-center"
          initial={false}
          animate={{ left: at(toMin(marker)) }}
          transition={{ type: "spring", stiffness: 260, damping: 30 }}
        >
          <span className="rounded-full bg-primary px-2 py-0.5 font-mono text-[11px] whitespace-nowrap text-primary-foreground">
            {markerLabel ?? marker}
          </span>
          <span className="h-6 w-px bg-primary" />
        </motion.div>
      )}

      <div className="relative h-8">
        {hours.map((h) => (
          <span
            key={h}
            className={cn("absolute bottom-0 w-px bg-border", h % 2 === 0 ? "h-full" : "h-1/2")}
            style={{ left: at(h * 60) }}
          />
        ))}
        {ok && (
          <motion.span
            className="absolute top-1/2 h-2.5 -translate-y-1/2 rounded-full bg-foreground/85"
            initial={false}
            animate={{ left: at(s), width: `calc(${at(e)} - ${at(s)})` }}
            transition={{ type: "spring", stiffness: 220, damping: 30 }}
          />
        )}
        {ok && work.lunchMin > 0 && (
          <motion.span
            className="absolute top-1/2 h-2.5 -translate-y-1/2 bg-[repeating-linear-gradient(135deg,var(--background)_0_2px,transparent_2px_5px)]"
            initial={false}
            animate={{ left: at(ls), width: `calc(${at(ls + work.lunchMin)} - ${at(ls)})` }}
            transition={{ type: "spring", stiffness: 220, damping: 30 }}
          />
        )}
      </div>
      <div className="relative mt-1.5 h-4 font-mono text-[10px] text-muted-foreground">
        {hours
          .filter((h) => h % 2 === 0)
          .map((h) => (
            <span key={h} className="absolute -translate-x-1/2" style={{ left: at(h * 60) }}>
              {String(h).padStart(2, "0")}
            </span>
          ))}
      </div>
    </div>
  );
}
