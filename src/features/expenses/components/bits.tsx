"use client";

import { createContext, useContext } from "react";
import { Wifi } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatTRY, formatTRY0, typingAmount, type CardColor, type CompanyCard, type ExpenseStatus } from "../types";

/* ─── Tutarları gizle (yanında biri varken: cüzdandaki göz) ─── */

export const HideMoney = createContext(false);

/**
 * Tutar: gizliyse "₺ •••". `thermal`: fişlerdeki monospace yazı tipinde ₺ yok, tarayıcı başka bir yazı tipinden
 * kalın ve iri bir yedek çiziyordu; simge düz yazı tipinde, biraz küçük ve hafif yazılır.
 */
export function Money({
  kurus,
  round,
  thermal,
  className,
}: {
  kurus: number;
  round?: boolean;
  thermal?: boolean;
  className?: string;
}) {
  const hidden = useContext(HideMoney);
  const text = hidden ? "₺ •••" : round ? formatTRY0(kurus) : formatTRY(kurus);
  return (
    <span className={cn("tabular-nums", className)} aria-label={hidden ? "Tutar gizli" : undefined}>
      {thermal && text.startsWith("₺") ? (
        <>
          <span className="mr-[0.12em] font-sans text-[0.82em] font-medium opacity-75">₺</span>
          {text.slice(1)}
        </>
      ) : (
        text
      )}
    </span>
  );
}

/**
 * Tutar alanının onChange'i: yazarken binlikleri koyar ("1.223.123"), elle basılan nokta ondalık virgüle döner,
 * imleç yazılan rakamın hemen ardında kalır (biçim değişse de sona zıplamaz).
 */
export function typeAmount(e: React.ChangeEvent<HTMLInputElement>, set: (v: string) => void) {
  const el = e.target;
  let raw = el.value;
  const at = el.selectionStart ?? raw.length;
  if ((e.nativeEvent as InputEvent).data === "." && !raw.includes(",")) {
    raw = raw.slice(0, at - 1) + "," + raw.slice(at);
  }
  // İmleçten önceki anlamlı karakter (rakam ya da virgül) sayısı biçimden sonra da aynı kalmalı
  const before = raw.slice(0, at).replace(/[^\d,]/g, "").length;
  const next = typingAmount(raw);
  set(next);
  let caret = before === 0 ? 0 : next.length;
  for (let i = 0, seen = 0; i < next.length && before > 0; i++) {
    if (/[\d,]/.test(next[i])) seen++;
    if (seen === before) {
      caret = i + 1;
      break;
    }
  }
  requestAnimationFrame(() => {
    if (document.activeElement === el) el.setSelectionRange(caret, caret);
  });
}

/* ─── Kart rengi ─── */

/** Kartın ana rengi (token) */
export const cardTone = (c: CardColor) => (c === "ink" ? "var(--foreground)" : `var(--${c})`);

/** Plastik kart yüzü: rengin kendisinden gölgeli uca giden degrade */
export function cardBackground(c: CardColor) {
  const base = c === "ink" ? "var(--plastic-shade)" : `var(--${c})`;
  return {
    backgroundImage: [
      "radial-gradient(120% 90% at 100% 0%, color-mix(in oklab, var(--plastic-ink) 22%, transparent), transparent 55%)",
      `linear-gradient(135deg, color-mix(in oklab, ${base} 92%, var(--plastic-shade)), color-mix(in oklab, ${base} 48%, var(--plastic-shade)))`,
    ].join(","),
  } as React.CSSProperties;
}

/** Yonga: yalnızca süs (kartın hiçbir gerçek bilgisi yok) */
function Chip() {
  return (
    <span
      aria-hidden
      className="relative block h-6 w-8 overflow-hidden rounded-[5px] border border-plastic-ink/25"
      style={{
        background:
          "linear-gradient(135deg, color-mix(in oklab, var(--accent) 85%, var(--plastic-ink)), var(--accent))",
      }}
    >
      <span className="absolute inset-x-0 top-1/2 h-px bg-plastic-shade/30" />
      <span className="absolute inset-y-0 left-1/2 w-px bg-plastic-shade/30" />
      <span className="absolute inset-[30%] rounded-[3px] border border-plastic-shade/30" />
    </span>
  );
}

/**
 * Şirket kartının yüzü. Üst şerit (ad + •••• 1234) cüzdan cebinden görünen kısımdır.
 * SKT, CVV ya da tam numara YOK: tutulmaz, gösterilmez.
 */
export function CardFace({
  card,
  holder,
  spent,
  heat = 0,
  className,
  children,
}: {
  card: Pick<CompanyCard, "name" | "last4" | "color" | "active" | "monthlyLimit">;
  holder?: string;
  spent?: number;
  /** 0–1+: limite yaklaştıkça kart "ısınır" */
  heat?: number;
  className?: string;
  children?: React.ReactNode;
}) {
  const warm = heat >= 0.8;
  return (
    <div
      className={cn(
        "relative isolate flex aspect-[1.586] w-full flex-col overflow-hidden rounded-[14px] p-4 text-plastic-ink select-none",
        "shadow-[0_1px_0_color-mix(in_oklab,var(--plastic-ink)_25%,transparent)_inset,0_14px_30px_-14px_color-mix(in_oklab,var(--plastic-shade)_70%,transparent)]",
        !card.active && "grayscale",
        className,
      )}
      style={cardBackground(card.color)}
    >
      {/* Isınma: limite yaklaşınca sıcak bir parıltı (sürekli kısım yalnızca CSS opacity) */}
      {warm && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 animate-[breathe_2.8s_ease-in-out_infinite]"
          style={{
            ["--breathe-from" as string]: 0.55,
            ["--breathe-to" as string]: 1,
            background: `radial-gradient(70% 45% at 100% 0%, color-mix(in oklab, ${heat >= 1 ? "var(--destructive)" : "var(--warning)"} 75%, transparent), transparent 75%), radial-gradient(90% 70% at 85% 100%, color-mix(in oklab, ${heat >= 1 ? "var(--destructive)" : "var(--warning)"} 60%, transparent), transparent 70%)`,
          }}
        />
      )}
      <div className="flex h-[22px] items-center justify-between gap-3">
        <span className="truncate font-display text-[15px] font-semibold tracking-tight">{card.name}</span>
        <span className="shrink-0 font-mono text-[13px] tracking-[0.18em] opacity-90">•••• {card.last4}</span>
      </div>
      <div className="mt-auto flex items-center justify-between">
        <Chip />
        <Wifi aria-hidden className="size-5 rotate-90 opacity-70" />
      </div>
      <div className="mt-3 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] tracking-[0.14em] uppercase opacity-70">Kartı taşıyan</p>
          <p className="truncate text-sm font-medium">{holder ?? "—"}</p>
        </div>
        {spent !== undefined && (
          <div className="text-right">
            <p className="text-[10px] tracking-[0.14em] uppercase opacity-70">Bu ay</p>
            <Money kurus={spent} round className="font-display text-lg leading-none font-semibold" />
          </div>
        )}
      </div>
      {children}
      {!card.active && (
        <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-12 rounded-md border-2 border-plastic-ink/80 px-2 py-0.5 text-xs font-bold tracking-widest uppercase">
          Pasif
        </span>
      )}
    </div>
  );
}

/** Limit çubuğu: %80'de sıcak, %100'de kırmızı */
export function LimitBar({ spent, limit, className }: { spent: number; limit?: number; className?: string }) {
  if (!limit) return <p className={cn("text-xs text-muted-foreground", className)}>Limitsiz kart</p>;
  const r = spent / limit;
  return (
    <div className={className}>
      <div
        className="h-2 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(r * 100)}
        aria-label="Limit kullanımı"
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-700",
            r >= 1 ? "bg-destructive" : r >= 0.8 ? "bg-warning" : "bg-success",
          )}
          style={{ width: `${Math.min(100, r * 100)}%` }}
        />
      </div>
      <p className="mt-1.5 flex justify-between text-xs text-muted-foreground">
        <span>
          <Money kurus={spent} round /> / <Money kurus={limit} round />
        </span>
        <span className={cn("font-medium tabular-nums", r >= 1 ? "text-destructive" : r >= 0.8 ? "text-warning" : "")}>
          %{Math.round(r * 100)}
        </span>
      </p>
    </div>
  );
}

/* ─── Termal fiş kâğıdı ─── */

/** Zikzak (yırtık) kenar maskesi: conic-gradient ile üst ve alt kenar */
/** İnce bir kontur (zikzak dişleri açık zeminde de seçilsin) + masaya düşen yumuşak gölge */
export const PAPER_SHADOW: React.CSSProperties = {
  filter:
    "drop-shadow(0 0 0.6px color-mix(in oklab, var(--plastic-shade) 38%, transparent)) drop-shadow(0 8px 10px color-mix(in oklab, var(--plastic-shade) 18%, transparent))",
};

export function zigzag(z = 6, edges: "both" | "top" | "bottom" = "both"): React.CSSProperties {
  // Koni yalnızca kenar bandında (z px); ortası düz dolgu. Firefox koninin kenarını yumuşatırken uzun
  // karolarda ince aralıklar bırakıyor, bant kısa tutulunca bu görünmez.
  const top = `conic-gradient(from 135deg at top, #0000, #000 1deg 89deg, #0000 90deg) top / ${2 * z}px ${z + 0.5}px repeat-x`;
  const bottom = `conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg) bottom / ${2 * z}px ${z + 0.5}px repeat-x`;
  const middle = (cut: number, pos: string) =>
    `linear-gradient(#000 0 0) ${pos} / 100% calc(100% - ${cut}px) no-repeat`;
  const mask =
    edges === "both"
      ? `${top}, ${bottom}, ${middle(2 * z, "center")}`
      : edges === "top"
        ? `${top}, ${middle(z, "bottom")}`
        : `${bottom}, ${middle(z, "top")}`;
  return { mask, WebkitMask: mask };
}

export const STAMP: Record<ExpenseStatus, { label: string; cls: string } | null> = {
  RECORDED: null,
  SUBMITTED: { label: "Onay bekliyor", cls: "text-primary border-primary/60" },
  APPROVED: { label: "Ödenecek", cls: "text-info border-info/60" },
  REJECTED: { label: "Geri çevrildi", cls: "text-warning border-warning/70" },
  PAID: { label: "Ödendi", cls: "text-success border-success/60" },
};

/** Fişin üstüne vurulmuş durum damgası */
export function Stamp({ status, className }: { status: ExpenseStatus; className?: string }) {
  const s = STAMP[status];
  if (!s) return null;
  return (
    <span
      className={cn(
        "inline-block -rotate-6 rounded-[4px] border-[1.5px] px-1.5 py-px font-mono text-[10px] font-bold tracking-wider uppercase opacity-90",
        s.cls,
        className,
      )}
    >
      {s.label}
    </span>
  );
}
