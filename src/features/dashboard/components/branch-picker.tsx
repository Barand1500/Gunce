"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Patronun şube seçimi (Genel bakış). Adres çubuğunda `?sube=` olarak durur: yenileyince, geri gelince
 * aynı şube açılır. Seçim yoksa tüm şubeler. Şube adları sunucudan gelir; hiçbiri koda gömülü değil.
 */
export function BranchPicker({ branches, value }: { branches: { id: string; name: string }[]; value: string | null }) {
  const options = [{ id: null as string | null, name: "Tüm şubeler" }, ...branches];
  return (
    <div
      role="radiogroup"
      aria-label="Şube"
      className="flex h-8 max-w-full items-center gap-0.5 overflow-x-auto rounded-full border border-border bg-card p-0.5"
    >
      {options.map((b) => {
        const on = value === b.id;
        return (
          <Link
            key={b.id ?? "all"}
            href={b.id ? `/panel?sube=${encodeURIComponent(b.id)}` : "/panel"}
            scroll={false}
            role="radio"
            aria-checked={on}
            className={cn(
              "flex h-full shrink-0 items-center rounded-full px-3 text-xs whitespace-nowrap transition-colors",
              on ? "bg-foreground font-medium text-background" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {b.name}
          </Link>
        );
      })}
    </div>
  );
}
