"use client";

import { motion } from "motion/react";
import { SignatureInk } from "@/features/handbook/components/signature";
import { cn } from "@/lib/utils";
import { daysLabel, dayMonth, kindOf, rangeLabel, type Leave, type LeaveKind, type LeaveStatus } from "../types";

/*
 * Dilekçe: çizgili kâğıt, kısa bir metin, altta yazanın imzası, köşede durum damgası.
 * Sayfada, yazma penceresinin önizlemesinde ve onay masasında aynı kâğıt kullanılır.
 */

/** Kâğıt zemini: defter çizgileri + kırmızı kenar çizgisi (rapor defteriyle aynı aile) */
export const PAPER_BG: React.CSSProperties = {
  backgroundColor: "var(--paper)",
  color: "var(--paper-ink)",
  backgroundImage:
    "linear-gradient(90deg, transparent 2.35rem, var(--paper-margin) 2.35rem, var(--paper-margin) calc(2.35rem + 1px), transparent calc(2.35rem + 1px)), repeating-linear-gradient(180deg, transparent 0 calc(1.75rem - 1px), var(--paper-line) calc(1.75rem - 1px) 1.75rem)",
  backgroundPosition: "0 0, 0 0.9rem",
};

const VERB: Record<LeaveKind, string> = {
  ANNUAL: "yıllık iznimi kullanmak istiyorum",
  EXCUSE: "mazeret izni kullanmak istiyorum",
  SICK: "sağlık raporum nedeniyle izinli sayılmak istiyorum",
  UNPAID: "ücretsiz izin kullanmak istiyorum",
};

/** "12–14 Ocak tarihlerinde (3 iş günü) yıllık iznimi kullanmak istiyorum." */
export function petitionText(l: Pick<Leave, "kind" | "start" | "end" | "part" | "days">) {
  const when =
    l.part !== "FULL"
      ? `${dayMonth(l.start)} günü ${l.part === "AM" ? "sabah" : "öğleden sonra"}`
      : l.start === l.end
        ? `${dayMonth(l.start)} günü`
        : `${rangeLabel(l)} tarihleri arasında`;
  const count = l.part === "FULL" && l.start !== l.end ? ` (${daysLabel(l.days).replace(" gün", " iş günü")})` : "";
  return `${when}${count} ${VERB[l.kind]}.`;
}

const STAMP: Record<LeaveStatus, { label: string; cls: string }> = {
  PENDING: {
    label: "Bekliyor",
    cls: "border-dashed border-[color-mix(in_oklab,var(--paper-ink)_35%,transparent)] text-[color-mix(in_oklab,var(--paper-ink)_55%,transparent)]",
  },
  APPROVED: { label: "Onaylandı", cls: "border-success/70 text-success" },
  REJECTED: { label: "Geri çevrildi", cls: "border-warning/80 text-warning" },
  CANCELLED: {
    label: "Geri çekildi",
    cls: "border-[color-mix(in_oklab,var(--paper-ink)_35%,transparent)] text-[color-mix(in_oklab,var(--paper-ink)_55%,transparent)]",
  },
};

export function LeaveStamp({ status, fresh, className }: { status: LeaveStatus; fresh?: boolean; className?: string }) {
  const s = STAMP[status];
  return (
    <motion.span
      key={status}
      initial={fresh ? { scale: 1.9, opacity: 0, rotate: -2 } : false}
      animate={{ scale: 1, opacity: 0.92, rotate: -8 }}
      transition={{ type: "spring", stiffness: 520, damping: 22 }}
      className={cn(
        "inline-block rounded-md border-2 px-2 py-0.5 font-display text-xs font-bold tracking-wide uppercase",
        s.cls,
        className,
      )}
    >
      {s.label}
    </motion.span>
  );
}

export function Petition({
  leave,
  name,
  to,
  decidedBy,
  fresh,
  draft,
  className,
  children,
}: {
  leave: Pick<Leave, "kind" | "start" | "end" | "part" | "days" | "note" | "status" | "createdAt"> &
    Partial<Pick<Leave, "decisionNote" | "decidedAt">>;
  /** Dilekçeyi yazan */
  name: string;
  /** Hitap: kararı verecek kişi (undefined: "Sayın yöneticim" · "": karar veren yok, "Ekibin bilgisine") */
  to?: string;
  /** Karar veren (onaylandıysa imzası damganın yanına atılır) */
  decidedBy?: string;
  /** Karar az önce verildi: damga vurulur, imza çekilir */
  fresh?: boolean;
  /** Yazılırken önizleme: damga yok */
  draft?: boolean;
  className?: string;
  /** Kâğıdın altına eklenecek düğmeler */
  children?: React.ReactNode;
}) {
  const k = kindOf(leave.kind);
  return (
    <article
      style={PAPER_BG}
      className={cn(
        "relative overflow-hidden rounded-2xl border border-[var(--paper-edge)] pr-5 pb-4 pl-12 shadow-[0_18px_40px_-28px_rgb(var(--shadow-color)/0.55)]",
        leave.status === "CANCELLED" && "opacity-60",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3 pt-3">
        <p className="flex h-7 items-center gap-1.5 text-[13px] font-medium">
          <span aria-hidden>{k.emoji}</span> {k.label}
        </p>
        <p className="flex h-7 items-center text-xs opacity-60" suppressHydrationWarning>
          {dayMonth(leave.createdAt.slice(0, 10))}
        </p>
      </div>
      <p className="h-7 leading-7">{to === "" ? "Ekibin bilgisine," : to ? `Sayın ${to},` : "Sayın yöneticim,"}</p>
      <p className="leading-7 text-pretty">{petitionText(leave)}</p>
      {leave.note && <p className="leading-7 text-pretty opacity-80">{leave.note}</p>}
      <p className="h-7 leading-7">Gereğini rica ederim.</p>

      <div className="mt-1 flex items-end justify-between gap-3">
        <div className="min-h-14 min-w-0 flex-1">
          {!draft && (
            <>
              <LeaveStamp status={leave.status} fresh={fresh} />
              {leave.status === "APPROVED" && decidedBy && (
                <SignatureInk name={decidedBy} draw={fresh} className="-mt-3 ml-4 h-9 w-28 max-w-full opacity-90" />
              )}
            </>
          )}
        </div>
        <div className="flex min-w-0 shrink-0 flex-col items-end">
          <SignatureInk name={name} className="-mb-2 h-11 w-32" />
          <p className="text-[13px] font-medium">{name}</p>
          <p className="text-xs opacity-60">{daysLabel(leave.days)}</p>
        </div>
      </div>

      {leave.decisionNote && leave.status !== "PENDING" && (
        <p className="mt-2 text-sm leading-6 text-pretty">
          <span className="opacity-60">{decidedBy ? `${decidedBy.split(" ")[0]}: ` : "Not: "}</span>“
          {leave.decisionNote}”
        </p>
      )}
      {children && <div className="mt-3">{children}</div>}
    </article>
  );
}
