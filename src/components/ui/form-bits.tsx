"use client";

import { motion } from "motion/react";
import { Check, Search, X } from "lucide-react";
import { useId, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { DatePicker } from "./date-picker";

/** Formlarda küçük, üstte duran etiket */
export function Label({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn("mb-1.5 text-xs font-medium text-muted-foreground", className)}>{children}</p>;
}

/** Düz metin alanı (Field'ın yüzen etiketi yerine sade) */
export function TextInput({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      {...props}
      className={cn(
        "h-11 w-full rounded-xl border border-input bg-card/70 px-3.5 text-sm transition-[border-color,box-shadow] outline-none placeholder:text-muted-foreground/70",
        "focus:border-primary focus:shadow-[0_0_0_4px_color-mix(in_srgb,var(--primary)_14%,transparent)]",
        className,
      )}
    />
  );
}

export function TextArea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      {...props}
      className={cn(
        "min-h-20 w-full resize-none rounded-xl border border-input bg-card/70 px-3.5 py-2.5 text-sm transition-[border-color,box-shadow] outline-none placeholder:text-muted-foreground/70",
        "focus:border-primary focus:shadow-[0_0_0_4px_color-mix(in_srgb,var(--primary)_14%,transparent)]",
        className,
      )}
    />
  );
}

/** Tarih alanı — Günce takvimi (DatePicker). value: "YYYY-MM-DD" */
export function DateInput({
  value,
  onChange,
  min,
  max,
  className,
  invalid,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  min?: string;
  max?: string;
  className?: string;
  invalid?: boolean;
  placeholder?: string;
}) {
  return (
    <DatePicker
      value={value}
      onChange={onChange}
      min={min}
      max={max}
      invalid={invalid}
      placeholder={placeholder}
      className={className}
    />
  );
}

/** Parçalı seçim: öncelik, durum, rol gibi az seçenekli alanlar */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: React.ReactNode }[];
  className?: string;
}) {
  const id = useId();
  return (
    <div role="radiogroup" className={cn("flex gap-1 rounded-xl bg-muted/70 p-1", className)}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "relative flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-medium transition-colors sm:text-sm",
              active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                className="shadow-soft absolute inset-0 rounded-lg border border-border bg-card"
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
              />
            )}
            <span className="relative flex items-center gap-1.5">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

type Person = { id: string; name: string; title?: string };

/**
 * Kişi seçici: avatarlı, aramalı. `multiple` ile çoklu seçim (proje ekibi),
 * değilse tek seçim (görev ataması).
 */
export function PeoplePicker({
  people,
  value,
  onChange,
  multiple,
  aside,
}: {
  people: Person[];
  value: string[];
  onChange: (ids: string[]) => void;
  multiple?: boolean;
  /** Satırın sağında küçük bir ek (ör. görev atarken kişinin iş yükü) */
  aside?: (id: string) => React.ReactNode;
}) {
  const [q, setQ] = useState("");
  const list = people.filter((p) => p.name.toLocaleLowerCase("tr").includes(q.toLocaleLowerCase("tr")));
  const toggle = (id: string) => {
    if (!multiple) return onChange([id]);
    onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  };
  return (
    <div className="rounded-xl border border-input bg-card/70">
      {people.length > 6 && (
        <label className="flex h-10 items-center gap-2 border-b border-border px-3 text-sm">
          <Search className="size-4 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Kişi ara…"
            className="h-full flex-1 bg-transparent outline-none placeholder:text-muted-foreground/70"
          />
          {q && (
            <button type="button" onClick={() => setQ("")} aria-label="Temizle" className="text-muted-foreground">
              <X className="size-3.5" />
            </button>
          )}
        </label>
      )}
      <div className="grid max-h-56 grid-cols-1 gap-0.5 overflow-y-auto p-1.5 sm:grid-cols-2">
        {list.map((p) => {
          const active = value.includes(p.id);
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => toggle(p.id)}
              aria-pressed={active}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors",
                active ? "bg-primary/10" : "hover:bg-muted/70",
              )}
            >
              <span className="relative">
                <Avatar name={p.name} size="sm" />
                {active && (
                  <span className="absolute -right-1 -bottom-1 grid size-4 place-items-center rounded-full bg-primary text-primary-foreground ring-2 ring-card">
                    <Check className="size-2.5" strokeWidth={3.5} />
                  </span>
                )}
              </span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className={cn("block truncate text-sm", active && "font-medium")}>{p.name}</span>
                {p.title && <span className="block truncate text-[11px] text-muted-foreground">{p.title}</span>}
              </span>
              {aside?.(p.id)}
            </button>
          );
        })}
        {!list.length && (
          <p className="col-span-full px-2 py-3 text-center text-xs text-muted-foreground">Kimse bulunamadı</p>
        )}
      </div>
    </div>
  );
}

/** "YYYY-MM-DD" ↔ ISO (öğlen 12:00 yerel; saat dilimi kaymasın) */
export const dateToIso = (d: string) => (d ? new Date(`${d}T12:00:00`).toISOString() : undefined);
export const isoToDate = (iso?: string) => {
  if (!iso) return "";
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
