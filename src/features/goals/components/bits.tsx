"use client";

import { CheckCircle2, OctagonAlert, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { MOODS, type Mood } from "../types";

const MOOD_ICON = { ON: CheckCircle2, RISK: TriangleAlert, OFF: OctagonAlert } as const;

/** Gidişat: her zaman ikon + yazı (renk tek başına anlam taşımaz) */
export function MoodTag({ mood, className }: { mood: Mood; className?: string }) {
  const Icon = MOOD_ICON[mood];
  return (
    <span className={cn("inline-flex items-center gap-1 text-xs font-medium", MOODS[mood].tone, className)}>
      <Icon className="size-3.5" />
      {MOODS[mood].label}
    </span>
  );
}

export const moodOptions = (["ON", "RISK", "OFF"] as const).map((m) => {
  const Icon = MOOD_ICON[m];
  return {
    value: m,
    label: (
      <>
        <Icon className={cn("size-3.5", MOODS[m].tone)} />
        {MOODS[m].label}
      </>
    ),
  };
});

/**
 * İlerleme çubuğu + beklenen hız çentiği. Çentik: dönemin geçen kısmı (dönem sürmüyorsa yok).
 * Zirvedeki hedef başarı renginde dolar.
 */
export function PaceBar({
  percent,
  expected,
  className,
  thick,
}: {
  percent: number;
  expected: number | null;
  className?: string;
  thick?: boolean;
}) {
  return (
    <div
      className={cn("relative w-full", className)}
      role="progressbar"
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={`İlerleme yüzde ${percent}${expected !== null ? `, beklenen yüzde ${Math.round(expected * 100)}` : ""}`}
    >
      <div className={cn("overflow-hidden rounded-full bg-foreground/10", thick ? "h-2.5" : "h-1.5")}>
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-700 ease-out",
            percent >= 100 ? "bg-success" : "bg-primary",
          )}
          style={{ width: `${Math.max(percent, percent > 0 ? 3 : 0)}%` }}
        />
      </div>
      {expected !== null && expected > 0 && expected < 1 && (
        <span
          aria-hidden
          title={`Dönemin %${Math.round(expected * 100)}'i geçti`}
          className={cn(
            "absolute top-1/2 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground/55",
            thick ? "h-4" : "h-3",
          )}
          style={{ left: `${expected * 100}%` }}
        />
      )}
    </div>
  );
}

/** Dağdaki bayrakla aynı numara: küçük bir bayrak, numarası bezinde */
export function FlagNo({ n, summit, className }: { n: number; summit?: boolean; className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 28 28"
      className={cn("size-7 shrink-0", summit ? "text-success" : "text-primary", className)}
      fill="none"
    >
      <path d="M6 3v22" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M7 3.5h18l-4 6 4 6H7Z" fill="currentColor" />
      <text
        x="14.6"
        y="13.1"
        textAnchor="middle"
        fontSize="10"
        fontWeight="700"
        fill="var(--primary-foreground)"
        style={{ fontFamily: "var(--font-sans)" }}
      >
        {n}
      </text>
    </svg>
  );
}
