"use client";

import { AnimatePresence, motion } from "motion/react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { Check } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { create } from "zustand";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { WorkHours } from "@/stores/settings";

/*
 * Ayarlar ve Hesabım'ın ortak parçaları — Günce'nin geri kalanıyla aynı dil:
 * Card + font-display başlık, Geist gövde, yuvarlak alanlar, hap düğmeler.
 */

export const DAY_NAMES = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
const DAY_LETTERS = ["P", "S", "Ç", "P", "C", "C", "P"];

/* ─── Otomatik kaydetme ──────────────────────────────────── */

/** Son kaydın zamanı — "Kaydedildi ✓" rozeti bunu dinler */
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

/** "Kaydedildi ✓" — son kayıttan sonra birkaç saniye görünen küçük rozet */
export function SavedInk({ className }: { className?: string }) {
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
    <span className={cn("inline-flex h-7 items-center", className)} aria-live="polite">
      <AnimatePresence>
        {shownAt > 0 && (
          <motion.span
            key={shownAt}
            initial={{ opacity: 0, y: 4, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 420, damping: 26 }}
            className="inline-flex h-7 items-center gap-1.5 rounded-full bg-success/12 px-3 text-xs font-medium text-success"
          >
            <motion.span
              initial={{ scale: 0, rotate: -45 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 500, damping: 18, delay: 0.08 }}
            >
              <Check className="size-3.5" strokeWidth={3} />
            </motion.span>
            Kaydedildi
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}

/* ─── Kart ve satırlar ───────────────────────────────────── */

/** Ayar kartı: diğer sayfalardaki Card + başlık düzeni */
export function Panel({
  id,
  icon: Icon,
  title,
  note,
  action,
  children,
  className,
  bodyClassName,
}: {
  id?: string;
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  note?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <Card id={id ? `set-sec-${id}` : undefined} data-section={id} className={cn("scroll-mt-28", className)}>
      <div className="flex items-start justify-between gap-4 px-5 pt-5">
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 font-display text-[1.05rem] font-semibold tracking-tight">
            {Icon && <Icon className="size-4 text-muted-foreground" />}
            {title}
          </h2>
          {note && <p className="mt-1 text-sm text-muted-foreground">{note}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className={cn("@container px-5 pt-2 pb-3", bodyClassName)}>{children}</div>
    </Card>
  );
}

/** Satır: solda etiket + küçük not, sağda denetim; satırlar ince çizgiyle ayrılır */
export function Row({
  label,
  hint,
  children,
  align = "center",
  className,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
  align?: "center" | "start";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid gap-2 border-b border-border/70 py-4 last:border-b-0 @lg:grid-cols-[minmax(150px,230px)_minmax(0,1fr)] @lg:gap-8",
        align === "center" ? "@lg:items-center" : "@lg:items-start",
        className,
      )}
    >
      <div className={cn(align === "start" && "@lg:pt-2.5")}>
        <p className="text-sm font-medium">{label}</p>
        {hint && <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{hint}</p>}
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">{children}</div>
    </div>
  );
}

/**
 * Yan yana alanlar için: etiket üstte, denetim altta. Bir Row'un yerine iki-üç alanı aynı satırda
 * göstermek için `FieldGrid` içinde kullanılır (geniş ekranda boşluk kalmasın).
 */
export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      <div>
        <p className="text-sm font-medium">{label}</p>
        {hint && <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

/** Field'ları geniş ekranda yan yana dizer; satırlar ince çizgiyle ayrılır */
export function FieldGrid({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn("grid gap-x-8 gap-y-5 border-b border-border/70 py-4 last:border-b-0 @2xl:grid-cols-2", className)}
    >
      {children}
    </div>
  );
}

/** Açık/kapalı satırı: solda etiket ve not, sağda anahtar — her genişlikte yan yana */
export function ToggleRow({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border/70 py-3.5 last:border-b-0">
      <div className="min-w-0">
        <p className="text-sm font-medium">{label}</p>
        {hint && <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

const FIELD =
  "rounded-xl border border-input bg-card/70 transition-[border-color,box-shadow] focus-within:border-primary focus-within:shadow-[0_0_0_4px_color-mix(in_srgb,var(--primary)_14%,transparent)]";

/** Uygulamanın standart alanı (TextInput ile aynı), isteğe bağlı birimle */
export function LineInput({ className, suffix, ...props }: React.ComponentProps<"input"> & { suffix?: string }) {
  return (
    <label className={cn("flex h-11 w-full items-center gap-2 px-3.5", FIELD, className)}>
      <input
        {...props}
        className="h-full w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-muted-foreground/60"
      />
      {suffix && <span className="shrink-0 text-xs font-medium text-muted-foreground">{suffix}</span>}
    </label>
  );
}

export function LineArea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      {...props}
      className={cn(
        "w-full resize-none px-3.5 py-2.5 text-sm leading-relaxed outline-none placeholder:text-muted-foreground/60",
        FIELD,
        className,
      )}
    />
  );
}

/** Küçük uyarı satırı */
export function Warn({ children }: { children: React.ReactNode }) {
  return <p className="w-full text-xs font-medium text-destructive">{children}</p>;
}

/** Hap seçenekler: kota, gün sayısı, süre gibi az seçenekli değerler */
export function Chips<T extends string | number>({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: T | null;
  onChange: (v: T) => void;
  options: { value: T; label: React.ReactNode; disabled?: boolean }[];
  label: string;
  className?: string;
}) {
  const id = useId();
  return (
    <div role="radiogroup" aria-label={label} className={cn("flex flex-wrap gap-1.5", className)}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={o.disabled}
            onClick={() => onChange(o.value)}
            className={cn(
              "relative h-9 rounded-full px-3.5 text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-40",
              on
                ? "text-primary-foreground"
                : "text-muted-foreground ring-1 ring-border ring-inset hover:bg-muted hover:text-foreground",
            )}
          >
            {on && (
              <motion.span
                layoutId={`chip-${id}`}
                className="absolute inset-0 rounded-full bg-primary shadow-[0_6px_16px_-8px_var(--primary)]"
                transition={{ type: "spring", stiffness: 440, damping: 34 }}
              />
            )}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ─── Gün harfleri ───────────────────────────────────────── */

/** P S Ç P C C P — yuvarlak gün düğmeleri */
export function WeekLetters({ value, onChange }: { value: number[]; onChange: (days: number[]) => void }) {
  return (
    <div className="flex gap-1.5" role="group" aria-label="Günler">
      {DAY_LETTERS.map((l, i) => {
        const on = value.includes(i);
        return (
          <motion.button
            key={i}
            type="button"
            whileTap={{ scale: 0.88 }}
            aria-pressed={on}
            aria-label={DAY_NAMES[i]}
            title={DAY_NAMES[i]}
            onClick={() => onChange(on ? value.filter((x) => x !== i) : [...value, i].sort())}
            className={cn(
              "grid size-9 place-items-center rounded-full text-sm font-semibold transition-colors",
              on
                ? "bg-primary text-primary-foreground shadow-[0_6px_14px_-8px_var(--primary)]"
                : "text-muted-foreground ring-1 ring-border ring-inset hover:bg-muted hover:text-foreground",
            )}
          >
            {l}
          </motion.button>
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

/** "Pzt–Cum" gibi kısa gün aralığı */
export function dayRange(days: number[]) {
  const short = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
  if (!days.length) return "—";
  if (days.length === 7) return "Her gün";
  const contiguous = days.every((d, i) => i === 0 || d === days[i - 1] + 1);
  return contiguous && days.length > 2
    ? `${short[days[0]]}–${short[days[days.length - 1]]}`
    : days.map((d) => short[d]).join(", ");
}

/* ─── Gün cetveli ────────────────────────────────────────── */

const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const R0 = 6 * 60;
const R1 = 22 * 60;
const at = (m: number) => `${((Math.min(Math.max(m, R0), R1) - R0) / (R1 - R0)) * 100}%`;

/**
 * 06:00–22:00 cetveli: mesai çubuğu, taralı öğle arası.
 * `marker` verilirse (örn. hatırlatma saati) üstünde bir iğne gösterir.
 */
export function DayRuler({ work, marker, markerLabel }: { work: WorkHours; marker?: string; markerLabel?: string }) {
  const s = toMin(work.start);
  const e = toMin(work.end);
  const ok = e > s;
  const ls = toMin(work.lunchStart);
  const hours = Array.from({ length: 17 }, (_, i) => 6 + i);

  return (
    <div className={cn("relative pb-1 select-none", marker ? "pt-10" : "pt-2")} aria-hidden>
      {marker && (
        <motion.div
          className="absolute top-0 z-10 flex -translate-x-1/2 flex-col items-center"
          initial={false}
          animate={{ left: at(toMin(marker)) }}
          transition={{ type: "spring", stiffness: 260, damping: 30 }}
        >
          <span className="rounded-full bg-primary px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap text-primary-foreground tabular-nums">
            {markerLabel ?? marker}
          </span>
          <span className="h-6 w-0.5 rounded-full bg-primary" />
        </motion.div>
      )}

      <div className="relative h-9 rounded-xl bg-muted/70">
        {hours.map((h) => (
          <span
            key={h}
            className={cn("absolute bottom-0 w-px bg-border", h % 2 === 0 ? "h-2.5" : "h-1.5")}
            style={{ left: at(h * 60) }}
          />
        ))}
        {ok && (
          <motion.span
            className="absolute top-1/2 h-4 -translate-y-1/2 rounded-full bg-primary/85"
            initial={false}
            animate={{ left: at(s), width: `calc(${at(e)} - ${at(s)})` }}
            transition={{ type: "spring", stiffness: 220, damping: 30 }}
          />
        )}
        {ok && work.lunchMin > 0 && (
          <motion.span
            className="absolute top-1/2 h-4 -translate-y-1/2 bg-[repeating-linear-gradient(135deg,var(--card)_0_2px,transparent_2px_5px)]"
            initial={false}
            animate={{ left: at(ls), width: `calc(${at(ls + work.lunchMin)} - ${at(ls)})` }}
            transition={{ type: "spring", stiffness: 220, damping: 30 }}
          />
        )}
      </div>
      <div className="relative mt-1.5 h-4 text-[10px] text-muted-foreground tabular-nums">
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

/* ─── Yörünge kahramanı ──────────────────────────────────── */

export type OrbitFact = {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  accent?: boolean;
  /** Verilirse bilgi bir kısayol olur (ör. ilgili ayar bölümüne gider) */
  onClick?: () => void;
};

/**
 * Hesabım ve Ayarlar'ın tepesi: ortada büyük yuvarlak bir yüz (avatar ya da logo),
 * etrafında yavaşça dönen kesikli bir halka; solunda ve sağında hafifçe süzülen bilgiler.
 * Mobilde bilgiler yüzün altına iki sütun hâlinde dizilir.
 */
export function OrbitHero({
  center,
  orbit,
  title,
  subtitle,
  left,
  right,
  topLeft,
  topRight,
  below,
}: {
  center: React.ReactNode;
  /** Halkanın üstünde dönen küçük şeyler (ör. ekip avatarları) */
  orbit?: React.ReactNode[];
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  left: OrbitFact[];
  right: OrbitFact[];
  topLeft?: React.ReactNode;
  topRight?: React.ReactNode;
  below?: React.ReactNode;
}) {
  return (
    <Card className="relative overflow-hidden px-5 pt-5 pb-6 lg:px-8 lg:pt-6 lg:pb-8">
      {/* Gün batımı ışığı */}
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 h-56 [mask-image:linear-gradient(to_bottom,black_30%,transparent)] opacity-90"
        style={{
          background:
            "radial-gradient(60% 100% at 50% 0%, color-mix(in srgb, var(--sunset-2) 34%, transparent), transparent 70%), linear-gradient(120deg, color-mix(in srgb, var(--sunset-1) 22%, transparent), color-mix(in srgb, var(--sunset-3) 18%, transparent))",
        }}
      />

      <div className="relative flex min-h-9 items-center justify-between gap-3">
        <div className="flex items-center gap-2">{topLeft}</div>
        <div className="flex items-center gap-2">{topRight}</div>
      </div>

      <div className="relative mt-2 grid items-center gap-y-6 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-x-10 xl:gap-x-16">
        <FactColumn facts={left} side="left" />

        <div className="flex flex-col items-center text-center">
          <Halo orbit={orbit}>{center}</Halo>
          <div className="mt-5">{title}</div>
          {subtitle && <div className="mt-1">{subtitle}</div>}
        </div>

        <FactColumn facts={right} side="right" />
      </div>

      {/* Mobil: bilgiler altta, iki sütun */}
      <div className="relative mt-6 grid grid-cols-2 gap-x-3 gap-y-4 lg:hidden">
        {[...left, ...right].map((f, i) => (
          <FactItem key={i} fact={f} side="right" index={i} />
        ))}
      </div>

      {below}
    </Card>
  );
}

function FactColumn({ facts, side }: { facts: OrbitFact[]; side: "left" | "right" }) {
  return (
    <ul className={cn("hidden flex-col gap-6 lg:flex", side === "left" ? "items-end" : "items-start")}>
      {facts.map((f, i) => (
        <li
          key={i}
          // Yüzün kavisine uysun: ortadaki bilgi biraz daha dışarıda durur
          className={cn(i === 1 && facts.length === 3 && (side === "left" ? "lg:mr-8 xl:mr-12" : "lg:ml-8 xl:ml-12"))}
        >
          <FactItem fact={f} side={side} index={i + (side === "right" ? 3 : 0)} />
        </li>
      ))}
    </ul>
  );
}

function FactItem({ fact: f, side, index }: { fact: OrbitFact; side: "left" | "right"; index: number }) {
  const reduce = useReducedMotion();
  const Icon = f.icon;
  return (
    <motion.div
      initial={{ opacity: 0, x: reduce ? 0 : side === "left" ? -14 : 14 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: 0.12 + index * 0.06, type: "spring", stiffness: 220, damping: 24 }}
      className={cn(
        "group/fact relative flex min-w-0 items-center gap-3 text-left",
        side === "left" && "lg:flex-row-reverse lg:text-right",
        f.onClick && "-m-1.5 rounded-2xl p-1.5 transition-colors hover:bg-card/70",
      )}
    >
      {f.onClick && (
        // Bütün bilgi tıklanabilir; düzeni bozmamak için üstüne serilen görünmez düğme
        <button
          type="button"
          onClick={f.onClick}
          aria-label={`${f.label} ayarlarına git`}
          className="absolute inset-0 z-10 rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-primary"
        />
      )}
      <span
        // Hafifçe süzülür (CSS: ekran kartında oynar, işlemciyi yormaz)
        style={
          reduce ? undefined : { animation: `bob ${4 + (index % 3)}s ease-in-out ${index * 0.4}s infinite backwards` }
        }
        className={cn(
          "shadow-soft grid size-9 shrink-0 place-items-center rounded-full ring-1 ring-border [--bob-scale:1] [--bob:-3px] lg:size-10",
          f.accent ? "bg-primary text-primary-foreground ring-primary" : "bg-card text-muted-foreground",
          f.onClick && !f.accent && "transition-colors group-hover/fact:text-primary",
        )}
      >
        <Icon className="size-[18px]" />
      </span>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{f.label}</p>
        <div className={cn("text-sm font-semibold break-words lg:truncate", f.accent && "text-primary")}>{f.value}</div>
        {f.sub && <div className="text-xs break-words text-muted-foreground lg:truncate">{f.sub}</div>}
      </div>
    </motion.div>
  );
}

/** Büyük yuvarlak yüzün etrafındaki ışık ve dönen halka */
function Halo({ children, orbit = [] }: { children: React.ReactNode; orbit?: React.ReactNode[] }) {
  const reduce = useReducedMotion();
  const R = 50; // yüzde: halkanın yarıçapı
  return (
    <div className="relative grid size-52 place-items-center sm:size-60">
      {/* Yumuşak ışık */}
      <span
        aria-hidden
        className="absolute inset-3 rounded-full blur-2xl"
        style={{ background: "color-mix(in srgb, var(--sunset-2) 45%, transparent)" }}
      />
      {/* Dönen kesikli halka + yörüngedekiler */}
      <motion.div
        aria-hidden={!orbit.length}
        className="absolute inset-0"
        animate={reduce ? undefined : { rotate: 360 }}
        transition={{ duration: 90, repeat: Infinity, ease: "linear" }}
      >
        <span className="absolute inset-0 rounded-full border-[1.5px] border-dashed border-primary/30" />
        {orbit.map((node, i) => {
          const a = (i / orbit.length) * Math.PI * 2 - Math.PI / 2;
          return (
            <span
              key={i}
              className="absolute -translate-x-1/2 -translate-y-1/2"
              // Yuvarlanır: Firefox uzun ondalıkları kısaltıp sunucunun yazdığıyla uyuşmazlık sayıyordu
              style={{ left: `${(50 + R * Math.cos(a)).toFixed(3)}%`, top: `${(50 + R * Math.sin(a)).toFixed(3)}%` }}
            >
              {/* Yörüngedekiler dik dursun: halkanın tersine döner */}
              <motion.span
                className="block"
                animate={reduce ? undefined : { rotate: -360 }}
                transition={{ duration: 90, repeat: Infinity, ease: "linear" }}
              >
                {node}
              </motion.span>
            </span>
          );
        })}
      </motion.div>
      {/* İç halka */}
      <span aria-hidden className="absolute inset-5 rounded-full bg-card/60 ring-1 ring-border sm:inset-6" />
      <div className="relative">{children}</div>
    </div>
  );
}
