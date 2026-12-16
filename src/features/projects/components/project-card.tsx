"use client";

import { motion } from "motion/react";
import { ArrowUpRight, CalendarClock } from "lucide-react";
import Link from "next/link";
import { AvatarStack } from "@/components/ui/avatar";
import { Badge, projectVars } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ProjectStatus, ProjectWithProgress, User } from "@/server/types";
import { doneSentence, HEALTH_RULE, type Health } from "../progress";

export const STATUS: Record<ProjectStatus, { label: string; tone: "primary" | "success" | "warning" | "neutral" }> = {
  PLANNING: { label: "Planlama", tone: "neutral" },
  ACTIVE: { label: "Sürüyor", tone: "primary" },
  ON_HOLD: { label: "Beklemede", tone: "warning" },
  DONE: { label: "Tamamlandı", tone: "success" },
};

export function daysLeft(dueIso: string, nowIso: string) {
  return Math.ceil((Date.parse(dueIso) - Date.parse(nowIso)) / 86_400_000);
}

export function ProjectCard({
  project: p,
  users,
  now,
  index = 0,
  extra,
  health,
}: {
  project: ProjectWithProgress;
  users: User[];
  now: string;
  index?: number;
  extra?: React.ReactNode;
  /** Sürüyor projede gidişat etiketi (Yolunda / Geride) */
  health?: Health | null;
}) {
  const members = p.memberIds.map((id) => users.find((u) => u.id === id)?.name ?? "");
  const left = daysLeft(p.dueDate, now);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.05 * index, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -3 }}
    >
      <Link
        href={`/projeler/${p.id}`}
        style={projectVars(p)}
        className="group shadow-soft relative flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card p-5 transition-shadow hover:shadow-[0_20px_50px_-20px_rgb(var(--shadow-color)/0.3)]"
      >
        {/* Proje renginde köşe ışığı */}
        <div
          className={cn(
            "pointer-events-none absolute -top-16 -right-16 size-40 rounded-full opacity-15 blur-2xl transition-opacity group-hover:opacity-30",
            "bg-(--pc)",
          )}
        />

        <div className="relative flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate font-display text-lg font-semibold tracking-tight">{p.name}</p>
            {p.client && <p className="truncate text-xs text-muted-foreground">{p.client}</p>}
          </div>
          <span className="grid size-8 shrink-0 place-items-center rounded-full border border-border text-muted-foreground transition-all group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground">
            <ArrowUpRight className="size-4" />
          </span>
        </div>

        <div className="relative mt-5 flex items-end justify-between gap-3">
          {p.progress === null ? (
            <span className="font-display text-lg font-medium tracking-tight text-muted-foreground">
              Henüz görev yok
            </span>
          ) : (
            <span className={cn("font-display text-3xl font-semibold tracking-tight tabular-nums", "text-(--pc)")}>
              %{p.progress}
            </span>
          )}
          <Badge tone={STATUS[p.status].tone}>{STATUS[p.status].label}</Badge>
        </div>
        <Progress
          value={p.progress ?? 0}
          className="relative mt-2.5"
          barClassName={"bg-(--pc)"}
          delay={0.2 + index * 0.05}
        />
        {/* Yüzde neye göre: her kartta aynı cümle */}
        {(p.taskTotal > 0 || health) && (
          <div className="relative mt-2 flex items-center justify-between gap-3 text-xs text-muted-foreground">
            {p.taskTotal > 0 && <p>{doneSentence(p.taskDone, p.taskTotal)}</p>}
            {health && <HealthTag health={health} />}
          </div>
        )}

        <div className="relative mt-5 flex items-center justify-between gap-3">
          <AvatarStack names={members} size="xs" />
          <span
            className={cn(
              "flex items-center gap-1.5 text-xs",
              p.status !== "DONE" && left <= 7 ? "font-medium text-warning" : "text-muted-foreground",
            )}
          >
            <CalendarClock className="size-3.5" />
            {p.status === "DONE" ? "Teslim edildi" : left >= 0 ? `${left} gün kaldı` : `${-left} gün gecikti`}
          </span>
        </div>
        {extra}
        <p
          className="relative mt-3 border-t border-border pt-3 text-[11px] text-muted-foreground"
          suppressHydrationWarning
        >
          Son güncelleme {relativeTime(p.updatedAt, now)}
        </p>
      </Link>
    </motion.div>
  );
}

/** Sakin gidişat etiketi: nokta + tek kelime; nedeni üzerine gelince */
export function HealthTag({ health, className }: { health: Health; className?: string }) {
  return (
    <span
      title={`${health.reason}\n${HEALTH_RULE}`}
      className={cn(
        "flex shrink-0 items-center gap-1.5 font-medium",
        health.kind === "ok" ? "text-success" : "text-warning",
        className,
      )}
    >
      <span className="size-1.5 rounded-full bg-current" />
      {health.label}
    </span>
  );
}
