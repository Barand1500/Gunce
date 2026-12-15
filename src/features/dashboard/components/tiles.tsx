"use client";

import { motion } from "motion/react";
import { RollingNumber } from "@/components/motion/rolling-number";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { DashboardData } from "@/server/repo";
import { ease } from "@/theme/motion";

/** Genel bakış parçaları — patron, müdür ve çalışan panelinde ortak. */

export const rise = (i: number) => ({
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: 0.06 * i, duration: 0.6, ease: ease.out },
});

export function StatTile({
  icon: Icon,
  label,
  value,
  suffix,
  note,
  noteTone = "muted",
  index,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number;
  suffix?: string;
  note?: string;
  noteTone?: "muted" | "warning" | "success";
  index: number;
  children?: React.ReactNode;
}) {
  return (
    <motion.div {...rise(index)} className="min-w-[46%] snap-start sm:min-w-0">
      <Card className="group relative flex h-full flex-col overflow-hidden p-5">
        <div className="flex items-center justify-between text-muted-foreground">
          <span className="text-[13px] font-medium">{label}</span>
          <span className="grid size-8 place-items-center rounded-full bg-muted transition-colors group-hover:bg-primary/12 group-hover:text-primary">
            <Icon className="size-4" />
          </span>
        </div>
        <div className="mt-4 flex items-baseline gap-1">
          <RollingNumber
            value={value}
            delay={0.2 + index * 0.08}
            className="font-display text-[2.6rem] font-semibold tracking-tight"
          />
          {suffix && <span className="font-display text-xl text-muted-foreground">{suffix}</span>}
        </div>
        {note && (
          <p
            className={cn(
              "mt-1 text-xs",
              noteTone === "warning" && "font-medium text-warning",
              noteTone === "success" && "font-medium text-success",
              noteTone === "muted" && "text-muted-foreground",
            )}
          >
            {note}
          </p>
        )}
        {children && <div className="mt-auto pt-4">{children}</div>}
      </Card>
    </motion.div>
  );
}

/** Açık görevlerin duruma göre dağılımı — tek renk tonu, 2px boşluklu segmentler + açıklama. */
export function TaskSplit({ byStatus, total }: { byStatus: DashboardData["stats"]["byStatus"]; total: number }) {
  const parts = [
    { key: "TODO", label: "Yapılacak", value: byStatus.TODO, cls: "bg-primary/25" },
    { key: "IN_PROGRESS", label: "Yapılıyor", value: byStatus.IN_PROGRESS, cls: "bg-primary/60" },
    { key: "REVIEW", label: "İncelemede", value: byStatus.REVIEW, cls: "bg-primary" },
  ];
  return (
    <div>
      <div className="flex h-2 gap-0.5 overflow-hidden rounded-full">
        {parts.map((p, i) => (
          <motion.span
            key={p.key}
            className={cn("h-full first:rounded-l-full last:rounded-r-full", p.cls)}
            initial={{ width: 0 }}
            animate={{ width: `${(p.value / Math.max(total, 1)) * 100}%` }}
            transition={{ delay: 0.4 + i * 0.1, duration: 0.8, ease: ease.out }}
            title={`${p.label}: ${p.value}`}
          />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-muted-foreground">
        {parts.map((p) => (
          <span key={p.key} className="flex items-center gap-1">
            <span className={cn("size-1.5 rounded-full", p.cls)} />
            {p.label} <span className="font-mono text-foreground">{p.value}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/** 7 günlük mini çubuklar (bugün vurgulu). */
export function MiniBars({ values }: { values: number[] }) {
  const max = Math.max(...values, 1);
  return (
    <div className="flex h-10 items-end gap-1">
      {values.map((v, i) => (
        <motion.span
          key={i}
          title={`${v} görev`}
          className={cn("flex-1 rounded-t-[3px]", i === values.length - 1 ? "bg-primary" : "bg-primary/30")}
          initial={{ height: 0 }}
          animate={{ height: `${Math.max((v / max) * 100, 6)}%` }}
          transition={{ delay: 0.4 + i * 0.05, duration: 0.7, ease: ease.out }}
        />
      ))}
    </div>
  );
}
