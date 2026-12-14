"use client";

import { AnimatePresence, motion } from "motion/react";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Floating } from "./floating";

const MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const DAYS = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];

type Ymd = { y: number; m: number; d: number };

const pad = (n: number) => String(n).padStart(2, "0");
const toKey = ({ y, m, d }: Ymd) => `${y}-${pad(m + 1)}-${pad(d)}`;
const parse = (v?: string): Ymd | null => {
  const r = v?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return r ? { y: +r[1], m: +r[2] - 1, d: +r[3] } : null;
};
/** Taşan günü/ayı düzelterek gerçek tarihe çevirir (ör. 32 Ocak → 1 Şubat) */
const norm = (y: number, m: number, d: number): Ymd => {
  const t = new Date(y, m, d);
  return { y: t.getFullYear(), m: t.getMonth(), d: t.getDate() };
};
const todayYmd = (): Ymd => {
  const t = new Date();
  return { y: t.getFullYear(), m: t.getMonth(), d: t.getDate() };
};

/** Alanda gösterilen metin: "14 Aralık 2026, Pzt" */
export function formatYmd(v?: string) {
  const p = parse(v);
  if (!p) return "";
  const wd = DAYS[(new Date(p.y, p.m, p.d).getDay() + 6) % 7];
  return `${p.d} ${MONTHS[p.m]} ${p.y}, ${wd}`;
}

/**
 * Tasarıma uyan tarih seçici. value / min / max: "YYYY-MM-DD".
 * Tıklayınca takvim açılır; ay başlığına dokununca ay seçimine geçer.
 * Klavye: oklar gün/hafta, PageUp/PageDown ay, Enter seç, Esc kapat.
 */
export function DatePicker({
  value,
  onChange,
  min,
  max,
  placeholder = "Tarih seç",
  invalid,
  clearable = true,
  className,
  label = "Tarih seç",
}: {
  value: string;
  onChange: (v: string) => void;
  min?: string;
  max?: string;
  placeholder?: string;
  invalid?: boolean;
  clearable?: boolean;
  className?: string;
  label?: string;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  const close = useCallback(() => setOpen(false), []);

  return (
    <>
      <div className={cn("relative", className)}>
        <button
          ref={trigger}
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-haspopup="dialog"
          aria-expanded={open}
          className={cn(
            "flex h-11 w-full items-center gap-2.5 rounded-xl border bg-card/70 pr-9 pl-3.5 text-left text-sm transition-[border-color,box-shadow] outline-none",
            "focus-visible:border-primary focus-visible:shadow-[0_0_0_4px_color-mix(in_srgb,var(--primary)_14%,transparent)]",
            open ? "border-primary shadow-[0_0_0_4px_color-mix(in_srgb,var(--primary)_14%,transparent)]" : "border-input",
            invalid && "border-destructive",
          )}
        >
          <CalendarDays className={cn("size-4 shrink-0", value ? "text-primary" : "text-muted-foreground")} />
          <span className={cn("truncate", !value && "text-muted-foreground/70")} suppressHydrationWarning>
            {value ? formatYmd(value) : placeholder}
          </span>
        </button>
        {clearable && value ? (
          <button
            type="button"
            onClick={() => onChange("")}
            aria-label="Tarihi temizle"
            className="absolute top-1/2 right-2.5 grid size-6 -translate-y-1/2 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="size-3.5" />
          </button>
        ) : (
          <ChevronDown
            className={cn(
              "pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground transition-transform",
              open && "rotate-180",
            )}
          />
        )}
      </div>
      <Floating anchor={trigger} open={open} onClose={close} label={label} width={304}>
        {open && (
          <Calendar
            value={value}
            min={min}
            max={max}
            onPick={(v) => {
              onChange(v);
              setOpen(false);
              trigger.current?.focus();
            }}
            onClear={
              clearable
                ? () => {
                    onChange("");
                    setOpen(false);
                  }
                : undefined
            }
          />
        )}
      </Floating>
    </>
  );
}

/** Takvim paneli — yalnızca açıkken çizilir (bugün hesabı istemcide yapılır). */
function Calendar({
  value,
  min,
  max,
  onPick,
  onClear,
}: {
  value: string;
  min?: string;
  max?: string;
  onPick: (v: string) => void;
  onClear?: () => void;
}) {
  const [today] = useState(todayYmd);
  const selected = parse(value);
  const [cursor, setCursor] = useState<Ymd>(() => selected ?? parse(min) ?? today);
  const [view, setView] = useState<"days" | "months">("days");
  const [dir, setDir] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  // Açılınca klavyeyle hemen gezilebilsin
  useEffect(() => root.current?.focus({ preventScroll: true }), []);

  const disabled = (k: string) => (!!min && k < min) || (!!max && k > max);
  const shiftMonth = (n: number) => {
    setDir(n);
    setCursor((c) => {
      const last = new Date(c.y, c.m + n + 1, 0).getDate();
      return norm(c.y, c.m + n, Math.min(c.d, last));
    });
  };

  // 6 haftalık ızgara, Pazartesi başlar
  const first = new Date(cursor.y, cursor.m, 1);
  const offset = (first.getDay() + 6) % 7;
  const cells = Array.from({ length: 42 }, (_, i) => norm(cursor.y, cursor.m, i - offset + 1));
  const todayKey = toKey(today);

  const onKey = (e: React.KeyboardEvent) => {
    if (view !== "days") return;
    const step: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (e.key in step) {
      e.preventDefault();
      const n = norm(cursor.y, cursor.m, cursor.d + step[e.key]);
      if (n.m !== cursor.m) setDir(n.y * 12 + n.m > cursor.y * 12 + cursor.m ? 1 : -1);
      setCursor(n);
    } else if (e.key === "PageUp" || e.key === "PageDown") {
      e.preventDefault();
      shiftMonth(e.key === "PageUp" ? -1 : 1);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const k = toKey(cursor);
      if (!disabled(k)) onPick(k);
    } else if (e.key === "Home") {
      e.preventDefault();
      setCursor(today);
    }
  };

  return (
    <div ref={root} tabIndex={0} onKeyDown={onKey} className="outline-none">
      {/* Başlık */}
      <div className="mb-2 flex items-center gap-1">
        <button
          type="button"
          onClick={() => (view === "days" ? shiftMonth(-1) : setCursor((c) => ({ ...c, y: c.y - 1 })))}
          aria-label={view === "days" ? "Önceki ay" : "Önceki yıl"}
          className="grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ChevronLeft className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => setView((v) => (v === "days" ? "months" : "days"))}
          className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full font-display text-[15px] font-semibold tracking-tight transition-colors hover:bg-muted"
          aria-label={view === "days" ? "Ay seç" : "Günlere dön"}
        >
          {view === "days" ? `${MONTHS[cursor.m]} ${cursor.y}` : cursor.y}
          <ChevronDown className={cn("size-3.5 text-muted-foreground transition-transform", view === "months" && "rotate-180")} />
        </button>
        <button
          type="button"
          onClick={() => (view === "days" ? shiftMonth(1) : setCursor((c) => ({ ...c, y: c.y + 1 })))}
          aria-label={view === "days" ? "Sonraki ay" : "Sonraki yıl"}
          className="grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>

      {view === "months" ? (
        <div className="grid grid-cols-3 gap-1.5 py-1">
          {MONTHS.map((name, m) => {
            const active = selected?.y === cursor.y && selected?.m === m;
            const current = today.y === cursor.y && today.m === m;
            return (
              <button
                key={name}
                type="button"
                onClick={() => {
                  setCursor((c) => norm(c.y, m, Math.min(c.d, new Date(c.y, m + 1, 0).getDate())));
                  setView("days");
                  setDir(0);
                }}
                className={cn(
                  "h-11 rounded-xl text-sm font-medium transition-colors",
                  active
                    ? "bg-primary text-primary-foreground"
                    : current
                      ? "bg-primary/10 text-primary"
                      : "text-foreground/80 hover:bg-muted",
                )}
              >
                {name.slice(0, 3)}
              </button>
            );
          })}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-7 pb-1">
            {DAYS.map((d, i) => (
              <span
                key={d}
                className={cn(
                  "grid h-7 place-items-center text-[11px] font-medium",
                  i >= 5 ? "text-primary/70" : "text-muted-foreground",
                )}
              >
                {d}
              </span>
            ))}
          </div>
          <div className="relative overflow-hidden">
            <AnimatePresence mode="popLayout" initial={false} custom={dir}>
              <motion.div
                key={`${cursor.y}-${cursor.m}`}
                custom={dir}
                initial={{ x: dir * 40, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: dir * -40, opacity: 0 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                className="grid grid-cols-7 gap-y-0.5"
                role="grid"
              >
                {cells.map((c, i) => {
                  const k = toKey(c);
                  const outside = c.m !== cursor.m;
                  const isSel = value === k;
                  const isToday = k === todayKey;
                  const isCursor = k === toKey(cursor);
                  const off = disabled(k);
                  const weekend = i % 7 >= 5;
                  return (
                    <button
                      key={k}
                      type="button"
                      tabIndex={-1}
                      disabled={off}
                      onClick={() => onPick(k)}
                      aria-label={formatYmd(k)}
                      aria-pressed={isSel}
                      className={cn(
                        "relative mx-auto grid size-9 place-items-center rounded-full text-sm tabular-nums transition-colors",
                        isSel
                          ? "bg-primary font-semibold text-primary-foreground shadow-[0_6px_14px_-6px_var(--primary)]"
                          : off
                            ? "cursor-not-allowed text-muted-foreground/30 line-through decoration-muted-foreground/30"
                            : cn(
                                "hover:bg-muted",
                                outside ? "text-muted-foreground/40" : weekend ? "text-primary/80" : "text-foreground",
                              ),
                        isCursor && !isSel && "ring-2 ring-primary/40",
                        isToday && !isSel && "font-semibold",
                      )}
                    >
                      {c.d}
                      {isToday && (
                        <span
                          className={cn(
                            "absolute bottom-1 size-1 rounded-full",
                            isSel ? "bg-primary-foreground" : "bg-primary",
                          )}
                        />
                      )}
                    </button>
                  );
                })}
              </motion.div>
            </AnimatePresence>
          </div>
        </>
      )}

      {/* Kısayollar */}
      <div className="mt-2 flex items-center justify-between border-t border-border pt-2.5">
        {onClear ? (
          <button
            type="button"
            onClick={onClear}
            className="h-8 rounded-full px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            Temizle
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          disabled={disabled(todayKey)}
          onClick={() => onPick(todayKey)}
          className="h-8 rounded-full bg-primary/10 px-3.5 text-xs font-semibold text-primary transition-colors hover:bg-primary/15 disabled:opacity-40"
        >
          Bugün
        </button>
      </div>
    </div>
  );
}
