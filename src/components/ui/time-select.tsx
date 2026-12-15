"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, Clock } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

const toMin = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + (m || 0);
};
const fmt = (min: number) =>
  `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

type Props = {
  value: string;
  onChange: (v: string) => void;
  /** En erken ve en geç seçenek ("HH:MM", dahil) */
  min?: string;
  max?: string;
  /** Dakika adımı */
  step?: 15 | 30 | 60;
  label?: string;
  className?: string;
  /** Seçeneklerin yanında süre ipucu için başlangıç (ör. bitiş seçerken "1 sa 30 dk") */
  from?: string;
};

/**
 * Tasarıma uyan saat seçici (yerel <input type=time> yerine).
 * 15/30/60 dakikalık adımlı kaydırılabilir liste; ok tuşları, Home/End, Enter, Esc.
 */
export function TimeSelect({
  value,
  onChange,
  min = "00:00",
  max = "23:45",
  step = 30,
  label,
  className,
  from,
}: Props) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  // Liste pencerelerin (Sheet) içinde kırpılmasın diye body'ye çizilir; konum alanın altı/üstü
  const [pos, setPos] = useState<{ left: number; width: number; top?: number; bottom?: number } | null>(null);

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const a = trigger.current?.getBoundingClientRect();
      if (!a) return;
      const vh = window.innerHeight;
      const h = 248;
      const up = a.bottom + 6 + h > vh - 8 && a.top > vh - a.bottom;
      setPos(
        up
          ? { left: a.left, width: a.width, bottom: vh - a.top + 6 }
          : { left: a.left, width: a.width, top: a.bottom + 6 },
      );
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  const options: string[] = [];
  for (let t = toMin(min); t <= toMin(max); t += step) options.push(fmt(t));
  // Mevcut değer adım dışında kalsa da listede görünsün
  if (value && !options.includes(value)) {
    options.push(value);
    options.sort((a, b) => toMin(a) - toMin(b));
  }

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!root.current?.contains(t) && !list.current?.contains(t)) setOpen(false);
    };
    // Esc önce listeyi kapatır; içinde bulunduğu pencere (Sheet) açık kalır
    const onEsc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopImmediatePropagation();
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onEsc, true);
    list.current?.focus();
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onEsc, true);
    };
  }, [open]);

  // Vurgulanan seçenek görünür alanda kalsın
  useEffect(() => {
    if (open) document.getElementById(`${id}-opt-${hi}`)?.scrollIntoView({ block: "nearest" });
  }, [open, hi, id]);

  const show = () => {
    setHi(Math.max(0, options.indexOf(value)));
    setOpen(true);
  };
  const pick = (i: number) => {
    onChange(options[i]);
    setOpen(false);
    trigger.current?.focus();
  };

  const onListKey = (e: React.KeyboardEvent) => {
    const n = options.length;
    const moves: Record<string, (h: number) => number> = {
      ArrowDown: (h) => Math.min(n - 1, h + 1),
      ArrowUp: (h) => Math.max(0, h - 1),
      PageDown: (h) => Math.min(n - 1, h + 4),
      PageUp: (h) => Math.max(0, h - 4),
      Home: () => 0,
      End: () => n - 1,
    };
    if (moves[e.key]) {
      e.preventDefault();
      setHi(moves[e.key]);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      pick(hi);
    } else if (e.key === "Escape") {
      e.preventDefault();
      // Pencere içindeyse yalnızca liste kapansın, pencere değil
      setOpen(false);
      trigger.current?.focus();
    } else if (e.key === "Tab") setOpen(false);
  };

  const dur = (t: string) => {
    if (!from) return null;
    const d = toMin(t) - toMin(from);
    if (d <= 0) return null;
    const h = Math.floor(d / 60);
    const m = d % 60;
    return [h && `${h} sa`, m && `${m} dk`].filter(Boolean).join(" ");
  };

  return (
    <div ref={root} className={cn("relative", className)}>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-label={label}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={(e) => {
          if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
            e.preventDefault();
            show();
          }
        }}
        className={cn(
          "flex h-11 w-full min-w-[7.5rem] items-center gap-2 rounded-xl border bg-card px-3.5 text-left text-sm transition-colors outline-none",
          open ? "border-primary/60 ring-4 ring-primary/10" : "border-input hover:border-muted-foreground/40",
        )}
      >
        <Clock className="size-4 shrink-0 text-muted-foreground" />
        <span className="flex-1 font-mono tabular-nums">{value}</span>
      </button>

      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {open && pos && (
              <motion.ul
                ref={list}
                id={`${id}-list`}
                role="listbox"
                tabIndex={-1}
                aria-label={label}
                aria-activedescendant={`${id}-opt-${hi}`}
                onKeyDown={onListKey}
                initial={{ opacity: 0, y: -4, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, scale: 0.98 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                style={{
                  // Süre yazısı ("2 sa 30 dk") tek satıra sığsın; ekranın sağından taşmasın
                  width: Math.max(pos.width, from ? 196 : 148),
                  left: Math.max(8, Math.min(pos.left, window.innerWidth - Math.max(pos.width, from ? 196 : 148) - 8)),
                  top: pos.top,
                  bottom: pos.bottom,
                }}
                className="shadow-soft fixed z-[90] max-h-60 origin-top overflow-y-auto overscroll-contain rounded-xl border border-border bg-popover p-1.5 text-popover-foreground outline-none"
              >
                {options.map((o, i) => {
                  const sel = o === value;
                  const d = dur(o);
                  return (
                    <li
                      key={o}
                      id={`${id}-opt-${i}`}
                      role="option"
                      aria-selected={sel}
                      onPointerMove={() => setHi(i)}
                      onClick={() => pick(i)}
                      className={cn(
                        "flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm transition-colors",
                        hi === i && "bg-muted",
                        sel && "font-semibold text-primary",
                      )}
                    >
                      <span className="grid size-4 shrink-0 place-items-center">
                        {sel && <Check className="size-3.5" />}
                      </span>
                      <span className="flex-1 font-mono tabular-nums">{o}</span>
                      {d && <span className="text-[11px] whitespace-nowrap text-muted-foreground">{d}</span>}
                    </li>
                  );
                })}
              </motion.ul>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </div>
  );
}
