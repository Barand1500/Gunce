"use client";

import { AlignLeft, CircleDot, Gauge, ListChecks, Star, ThumbsUp, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { QKind } from "../types";

export const KIND_ICON: Record<QKind, LucideIcon> = {
  single: CircleDot,
  multi: ListChecks,
  yesno: ThumbsUp,
  scale: Star,
  nps: Gauge,
  text: AlignLeft,
};

/** "12 Ara" */
export function shortDate(ymdOrIso: string) {
  const d = new Date(ymdOrIso.length === 10 ? `${ymdOrIso}T12:00:00` : ymdOrIso);
  return d.toLocaleDateString("tr-TR", { day: "numeric", month: "short" });
}

/**
 * Yüz ifadesi (1 çok kötü … 5 harika). Çizgi currentColor; ağız eğrisi değere göre bükülür.
 * Emoji değil: her temada aynı ağırlıkta, token rengiyle boyanır.
 */
export function Face({ value, className }: { value: number; className?: string }) {
  // Ağız: y=16 çizgisi, kenarlar sabit, orta nokta değere göre aşağı/yukarı
  const bend = [-4.5, -2.2, 0, 2.6, 4.8][value - 1] ?? 0;
  const brow = value === 1;
  return (
    <svg viewBox="0 0 28 28" aria-hidden className={cn("size-8", className)} fill="none">
      <circle cx="14" cy="14" r="12" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="10" cy="11.5" r="1.3" fill="currentColor" />
      <circle cx="18" cy="11.5" r="1.3" fill="currentColor" />
      {brow && (
        <path
          d="M7.8 8.4 L11.2 9.4 M20.2 8.4 L16.8 9.4"
          stroke="currentColor"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
      )}
      <path
        d={`M9.2 ${17.6 - bend / 3} Q14 ${17.6 + bend} 18.8 ${17.6 - bend / 3}`}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        fill={value === 5 ? "currentColor" : "none"}
        fillOpacity={value === 5 ? 0.18 : 0}
      />
    </svg>
  );
}

export function StarGlyph({ filled, className }: { filled: boolean; className?: string }) {
  return (
    <Star
      aria-hidden
      className={cn("size-8 transition-colors", filled ? "fill-current" : "fill-transparent", className)}
      strokeWidth={1.5}
    />
  );
}

/** Klavye kısayolu ipucu: küçük, sakin bir harf */
export function KeyHint({ k, className }: { k: string; className?: string }) {
  return (
    <kbd
      aria-hidden
      className={cn(
        "hidden h-5 min-w-5 items-center justify-center rounded-md border border-border px-1 font-sans text-[11px] text-muted-foreground sm:inline-flex",
        className,
      )}
    >
      {k}
    </kbd>
  );
}

/** Mühür: yanıt gönderilince basılır (bkz. responder) */
export function Seal({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" aria-hidden className={className}>
      <defs>
        <radialGradient id="seal-shine" cx="38%" cy="32%" r="70%">
          <stop offset="0" stopColor="var(--sunset-1)" />
          <stop offset="0.6" stopColor="var(--sunset-2)" />
          <stop offset="1" stopColor="var(--sunset-4)" />
        </radialGradient>
      </defs>
      {/* Mumun dalgalı kenarı */}
      <path
        d={
          Array.from({ length: 24 }, (_, i) => {
            const a = (i / 24) * Math.PI * 2;
            const r = i % 2 ? 52 : 56;
            return `${i ? "L" : "M"}${(60 + Math.cos(a) * r).toFixed(1)} ${(60 + Math.sin(a) * r).toFixed(1)}`;
          }).join(" ") + "Z"
        }
        fill="url(#seal-shine)"
      />
      <circle
        cx="60"
        cy="60"
        r="38"
        fill="none"
        stroke="var(--brand-foreground)"
        strokeOpacity="0.55"
        strokeWidth="1.5"
      />
      <circle
        cx="60"
        cy="60"
        r="33"
        fill="none"
        stroke="var(--brand-foreground)"
        strokeOpacity="0.3"
        strokeWidth="1"
        strokeDasharray="2 3"
      />
      <path
        d="M45 61 L55 71 L76 49"
        fill="none"
        stroke="var(--brand-foreground)"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
