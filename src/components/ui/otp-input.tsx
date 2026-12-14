"use client";

import { motion } from "motion/react";
import { useRef } from "react";
import { cn } from "@/lib/utils";

type Props = {
  value: string;
  onChange: (v: string) => void;
  onComplete?: (v: string) => void;
  length?: number;
  error?: boolean;
  disabled?: boolean;
};

/**
 * 6 haneli kod girişi: otomatik ilerleme, geri silme, yapıştırma ve
 * telefonlarda SMS/e-posta kodu otomatik doldurma (autocomplete="one-time-code").
 */
export function OtpInput({ value, onChange, onComplete, length = 6, error, disabled }: Props) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length }, (_, i) => value[i] ?? "");

  const commit = (next: string) => {
    const clean = next.replace(/\D/g, "").slice(0, length);
    onChange(clean);
    if (clean.length === length) onComplete?.(clean);
    return clean;
  };

  const focus = (i: number) => refs.current[Math.max(0, Math.min(length - 1, i))]?.focus();

  return (
    <motion.div
      className="flex justify-between gap-2"
      animate={error ? { x: [0, -10, 9, -6, 4, 0] } : { x: 0 }}
      transition={{ duration: 0.45 }}
    >
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          aria-label={`Kod hanesi ${i + 1}`}
          disabled={disabled}
          value={d}
          maxLength={length}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => {
            const typed = e.target.value.replace(/\D/g, "");
            if (!typed) return;
            // Birden çok rakam geldiyse (otomatik doldurma) bu kutudan itibaren yay
            const next = (value.slice(0, i) + typed).slice(0, length);
            const clean = commit(next);
            focus(clean.length);
          }}
          onKeyDown={(e) => {
            if (e.key === "Backspace") {
              e.preventDefault();
              if (d) commit(value.slice(0, i) + value.slice(i + 1));
              else if (i > 0) {
                commit(value.slice(0, i - 1) + value.slice(i));
                focus(i - 1);
              }
            }
            if (e.key === "ArrowLeft") focus(i - 1);
            if (e.key === "ArrowRight") focus(i + 1);
          }}
          onPaste={(e) => {
            e.preventDefault();
            const clean = commit(e.clipboardData.getData("text"));
            focus(clean.length);
          }}
          className={cn(
            "aspect-[4/5] w-full min-w-0 rounded-xl border bg-card/70 text-center font-mono text-2xl font-medium text-foreground caret-primary outline-none transition-all duration-200",
            "focus:border-primary focus:bg-card focus:shadow-[0_0_0_4px_color-mix(in_srgb,var(--primary)_14%,transparent)]",
            d && "border-primary/50 bg-card",
            error ? "border-destructive" : "border-input",
          )}
        />
      ))}
    </motion.div>
  );
}
