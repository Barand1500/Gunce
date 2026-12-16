"use client";

import { ArrowRight, Check, Sunset } from "lucide-react";
import Link from "next/link";
import { useDayCloseDue } from "@/features/day-close/day-close-provider";
import { cn } from "@/lib/utils";
import type { WaitingItem } from "@/server/waiting";
import { useWorkspace } from "@/stores/workspace";

/**
 * "Seni bekleyenler" — panelin tek uyarı satırı. Onay bekleyen raporlar, izin dilekçeleri, harcamalar,
 * incelemedeki görevler, imzalanacak El kitabı sayfaları… hepsi tek satırda, her biri işin yapıldığı yere gider.
 * İlki (en sık iş) gün batımı renginde; gerisi sakin çipler. Bekleyen bir şey yoksa küçük, sakin bir "tamam".
 */
export function WaitingLine({
  items,
  dayClose: withDayClose = true,
  calm = false,
  className,
}: {
  items: WaitingItem[];
  /** Müdür: rapor yazılmadıysa "Günü kapat" da bu satırda (çalışanın panelinde büyük bant var) */
  dayClose?: boolean;
  /** Hepsi sakin çip (yakınında zaten gün batımı bandı varsa ikinci turuncu olmasın) */
  calm?: boolean;
  className?: string;
}) {
  // Bu oturumda Hızlı onay'da karar verilen raporlar sayıdan düşer (sayfa yenilenmeden)
  const decided = useWorkspace(
    (s) => Object.values(s.reportPatches).filter((p) => p.status && p.status !== "SUBMITTED").length,
  );
  const dayCloseState = useDayCloseDue();
  const dayClose = { ...dayCloseState, due: withDayClose && dayCloseState.due };
  const list = items
    .map((it) =>
      // Yalnızca karar bekleyen rapor kalemi ("rapor düzeltmesi" kişinin kendisine ait)
      it.kind === "report" && it.label === "rapor" ? { ...it, count: Math.max(0, it.count - decided) } : it,
    )
    .filter((it) => it.count > 0);

  if (!list.length && !dayClose.due)
    return (
      <p className={cn("flex h-9 items-center gap-2 text-sm text-muted-foreground", className)}>
        <span className="grid size-6 place-items-center rounded-full bg-success/12 text-success">
          <Check className="size-3.5" />
        </span>
        Seni bekleyen bir şey yok
      </p>
    );

  const first = calm ? undefined : list[0];
  const rest = calm ? list : list.slice(1);
  return (
    // Telefonda tek satır, yana kayar (üç satıra dağılmasın); geniş ekranda sarar
    <nav
      aria-label="Seni bekleyenler"
      className={cn(
        "-mx-4 flex scrollbar-none items-center gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0",
        className,
      )}
    >
      <span className="mr-0.5 shrink-0 text-sm text-muted-foreground">Seni bekleyenler</span>
      {first && (
        <Link
          href={first.href}
          title={first.title}
          className="group relative flex h-9 shrink-0 items-center gap-2 overflow-hidden rounded-full pr-3.5 pl-1 text-sm font-medium text-brand-foreground shadow-[0_8px_20px_-8px_var(--primary)]"
          style={{ background: "linear-gradient(135deg, var(--sunset-2), var(--sunset-1))" }}
        >
          <span className="grid h-7 min-w-7 place-items-center rounded-full bg-white/20 px-1.5 text-xs font-bold tabular-nums">
            {first.count}
          </span>
          {first.label}
          <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
        </Link>
      )}
      {rest.map((it) => (
        <Link
          key={`${it.kind}-${it.href}`}
          href={it.href}
          title={it.title}
          className="flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-sm text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
        >
          <b className="font-semibold text-foreground tabular-nums">{it.count}</b>
          {it.label}
        </Link>
      ))}
      {dayClose.due && (
        <button
          type="button"
          onClick={dayClose.open}
          title="Bugünkü raporunu yaz"
          className="flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-sm text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
        >
          <Sunset className="size-4 text-primary" />
          Günü kapat
        </button>
      )}
    </nav>
  );
}
