"use client";

import { CalendarDays, Flag, ListChecks, MessageCircle, Paperclip, Repeat } from "lucide-react";
import { Scribble } from "@/components/motion/scribble";
import { Avatar, AvatarStack } from "@/components/ui/avatar";
import { ColorDot } from "@/components/ui/badge";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Project, Task, User } from "@/server/types";
import { PRIORITY } from "../constants";
import { taskProgress } from "../progress";
import { recurrenceLabel } from "../recurrence";

export function PriorityBars({ priority }: { priority: Task["priority"] }) {
  const p = PRIORITY[priority];
  return (
    <span className={cn("flex items-end gap-[2px]", p.className)} title={`Öncelik: ${p.label}`}>
      {[1, 2, 3, 4].map((i) => (
        <span
          key={i}
          className={cn("w-[3px] rounded-full", i <= p.bars ? "bg-current" : "bg-muted")}
          style={{ height: 4 + i * 2.5 }}
        />
      ))}
    </span>
  );
}

/** Öncelik etiketi: bayrak + ad, öncelik renginde yumuşak zemin. */
const PRIORITY_CHIP: Record<Task["priority"], string> = {
  LOW: "bg-muted text-muted-foreground",
  MEDIUM: "bg-info/12 text-info",
  HIGH: "bg-warning/15 text-warning",
  URGENT: "bg-destructive/12 text-destructive",
};

export function PriorityChip({ priority }: { priority: Task["priority"] }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium",
        PRIORITY_CHIP[priority],
      )}
    >
      <Flag className="size-3" />
      {PRIORITY[priority].label}
    </span>
  );
}

/** Küçük ilerleme halkası */
function Ring({ value }: { value: number }) {
  const r = 5.5;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 14 14" className="size-3.5 -rotate-90">
      <circle cx="7" cy="7" r={r} fill="none" strokeWidth="2" className="stroke-muted" />
      <circle
        cx="7"
        cy="7"
        r={r}
        fill="none"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - value / 100)}
        className={cn(
          "transition-[stroke-dashoffset] duration-700",
          value >= 100 ? "stroke-success" : "stroke-foreground/70",
        )}
      />
    </svg>
  );
}

const DAY = 86_400_000;

function dueInfo(t: Task, now: string) {
  if (!t.dueDate || t.status === "DONE") return null;
  const key = (iso: string) => formatDate(iso, { year: "numeric", month: "2-digit", day: "2-digit" });
  if (key(t.dueDate) === key(now)) return { label: "Bugün", className: "text-warning font-medium" };
  if (key(t.dueDate) === key(new Date(Date.parse(now) + DAY).toISOString()))
    return { label: "Yarın", className: "text-warning font-medium" };
  if (Date.parse(t.dueDate) < Date.parse(now)) return { label: "Gecikti", className: "text-destructive font-semibold" };
  return { label: formatDate(t.dueDate), className: "text-muted-foreground" };
}

export function TaskCard({
  task: t,
  project,
  assignees = [],
  now,
  dragging,
  className,
}: {
  task: Task;
  project?: Project;
  /** Atananlar (ilk eleman sorumlu) */
  assignees?: User[];
  now: string;
  dragging?: boolean;
  className?: string;
}) {
  const due = dueInfo(t, now);
  const progress = taskProgress(t);
  const checks = t.checklist ?? [];
  const checksDone = checks.filter((c) => c.done).length;
  const comments = t.comments?.length ?? 0;
  const files = t.files?.length ?? 0;

  return (
    <div
      className={cn(
        "rounded-xl border border-border bg-card p-3.5 shadow-[0_1px_2px_rgb(var(--shadow-color)/0.05)] transition-[box-shadow,transform,border-color] duration-200 hover:border-muted-foreground/25",
        dragging && "rotate-[2.5deg] shadow-[0_24px_50px_-12px_rgb(var(--shadow-color)/0.35)] ring-2 ring-primary/40",
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <PriorityChip priority={t.priority} />
        {project && (
          <span className="inline-flex max-w-full items-center gap-1.5 rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
            <ColorDot color={project.color} custom={project.customColor} className="size-1.5" />
            <span className="truncate">{project.name}</span>
          </span>
        )}
        {t.recurrence && (
          <span
            className="inline-flex items-center gap-1 rounded-md bg-info/12 px-1.5 py-0.5 text-[11px] font-medium text-info"
            title={recurrenceLabel(t.recurrence)}
          >
            <Repeat className="size-3" />
            <span className="max-w-28 truncate">{recurrenceLabel(t.recurrence)}</span>
          </span>
        )}
      </div>
      <p className="mt-2.5 text-sm leading-snug font-semibold">
        <Scribble done={t.status === "DONE"}>{t.title}</Scribble>
      </p>
      {t.description && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{t.description}</p>}
      {checks.length > 0 && (
        <div className="mt-2.5 flex items-center gap-2" title={`Kontrol listesi: ${checksDone}/${checks.length}`}>
          <ListChecks className={cn("size-3.5", checksDone === checks.length ? "text-success" : "text-muted-foreground")} />
          <span className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
            <span
              className={cn(
                "block h-full rounded-full transition-[width] duration-500",
                checksDone === checks.length ? "bg-success" : "bg-primary/70",
              )}
              style={{ width: `${(checksDone / checks.length) * 100}%` }}
            />
          </span>
          <span className="font-mono text-[11px] text-muted-foreground">
            {checksDone}/{checks.length}
          </span>
        </div>
      )}
      <div className="mt-3 flex items-center gap-3 border-t border-border/70 pt-3 text-[11px]">
        {due ? (
          <span className={cn("flex items-center gap-1", due.className)} suppressHydrationWarning>
            <CalendarDays className="size-3.5" />
            {due.label}
          </span>
        ) : t.status === "DONE" ? (
          <span className="text-success">Bitti</span>
        ) : null}
        <span className="flex items-center gap-1 font-mono text-muted-foreground">
          <Ring value={progress} />
          {progress}%
        </span>
        {comments > 0 && (
          <span className="flex items-center gap-0.5 text-muted-foreground" title={`${comments} yorum`}>
            <MessageCircle className="size-3.5" />
            {comments}
          </span>
        )}
        {files > 0 && (
          <span className="flex items-center gap-0.5 text-muted-foreground" title={`${files} ek`}>
            <Paperclip className="size-3.5" />
            {files}
          </span>
        )}
        <span className="flex-1" />
        {assignees.length === 1 && <Avatar name={assignees[0].name} size="sm" className="size-7" />}
        {assignees.length > 1 && (
          <span className="flex items-center" title={assignees.map((a) => a.name).join(", ")}>
            <AvatarStack names={assignees.map((a) => a.name)} max={3} size="xs" />
          </span>
        )}
      </div>
    </div>
  );
}
