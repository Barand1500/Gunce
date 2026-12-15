"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export type SelectOption<T extends string = string> = {
  value: T;
  label: string;
  /** Sağda soluk yazı (ör. boyut) */
  hint?: string;
};

type Props<T extends string> = {
  value: T;
  onChange: (v: T) => void;
  options: SelectOption<T>[];
  label?: string;
  className?: string;
  tone?: "default" | "danger";
};

/** Tasarıma uyan açılır seçim kutusu (listbox). Ok tuşları, Enter, Esc, dışarı tıklama. */
export function Select<T extends string>({ value, onChange, options, label, className, tone = "default" }: Props<T>) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const current = options.find((o) => o.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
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

  const show = () => {
    setHi(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };
  const pick = (i: number) => {
    onChange(options[i].value);
    setOpen(false);
    trigger.current?.focus();
  };

  const onTriggerKey = (e: React.KeyboardEvent) => {
    if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
      e.preventDefault();
      show();
    }
  };

  const onListKey = (e: React.KeyboardEvent) => {
    const n = options.length;
    const moves: Record<string, (h: number) => number> = {
      ArrowDown: (h) => (h + 1) % n,
      ArrowUp: (h) => (h - 1 + n) % n,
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
        onKeyDown={onTriggerKey}
        className={cn(
          "flex h-11 w-full items-center gap-2 rounded-xl border bg-card px-3.5 text-left text-sm transition-colors outline-none",
          open ? "border-primary/60 ring-4 ring-primary/10" : "border-input hover:border-muted-foreground/40",
          tone === "danger" && open && "border-destructive/50 ring-destructive/10",
        )}
      >
        <span className="min-w-0 flex-1 truncate">{current?.label}</span>
        {current?.hint && <span className="shrink-0 font-mono text-xs text-muted-foreground">{current.hint}</span>}
        <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform duration-200", open && "rotate-180")} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.ul
            ref={list}
            id={`${id}-list`}
            role="listbox"
            tabIndex={-1}
            aria-activedescendant={`${id}-opt-${hi}`}
            onKeyDown={onListKey}
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-x-0 top-[calc(100%+0.375rem)] z-40 origin-top overflow-hidden rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-soft outline-none"
          >
            {options.map((o, i) => {
              const sel = o.value === value;
              return (
                <li
                  key={o.value}
                  id={`${id}-opt-${i}`}
                  role="option"
                  aria-selected={sel}
                  onPointerMove={() => setHi(i)}
                  onClick={() => pick(i)}
                  className={cn(
                    "flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2.5 text-sm transition-colors",
                    hi === i && "bg-muted",
                    sel && "font-medium",
                  )}
                >
                  <span className={cn("grid size-4 shrink-0 place-items-center", tone === "danger" ? "text-destructive" : "text-primary")}>
                    {sel && <Check className="size-4" />}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{o.label}</span>
                  {o.hint && <span className="shrink-0 font-mono text-xs text-muted-foreground">{o.hint}</span>}
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
