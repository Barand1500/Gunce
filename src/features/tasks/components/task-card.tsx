"use client";

import { CalendarClock } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { ColorDot } from "@/components/ui/badge";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Project, Task, User } from "@/server/types";
import { PRIORITY } from "../constants";

export function PriorityBars({ priority }: { priority: Task["priority"] }) {
  const p = PRIORITY[priority];
  return (
    <span className={cn("flex items-end gap-[2px]", p.className)} title={`Öncelik: ${p.label}`}>
      {[1, 2, 3, 4].map((i) => (
        <span key={i} className={cn("w-[3px] rounded-full", i <= p.bars ? "bg-current" : "bg-muted")} style={{ height: 4 + i * 2.5 }} />
      ))}
    </span>
  );
}

export function TaskCard({
  task: t,
  project,
  assignee,
  now,
  dragging,
  className,
}: {
  task: Task;
  project?: Project;
  assignee?: User;
  now: string;
  dragging?: boolean;
  className?: string;
}) {
  const overdue = t.status !== "DONE" && t.dueDate && Date.parse(t.dueDate) < Date.parse(now);
  const dueToday = t.dueDate && formatDate(t.dueDate, { dateStyle: "short" }) === formatDate(now, { dateStyle: "short" });

  return (
    <div
      className={cn(
        "rounded-xl border border-border bg-card p-3.5 shadow-soft transition-[box-shadow,transform] duration-200",
        dragging && "rotate-[2.5deg] shadow-[0_24px_50px_-12px_rgb(var(--shadow-color)/0.35)] ring-2 ring-primary/40",
        className,
      )}
    >
      <div className="flex items-start gap-2">
        <p className={cn("flex-1 text-sm leading-snug font-medium", t.status === "DONE" && "text-muted-foreground line-through")}>{t.title}</p>
        <PriorityBars priority={t.priority} />
      </div>
      {project && (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
          <ColorDot color={project.color} />
          {project.name}
        </p>
      )}
      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1">
          {t.tags.map((tag) => (
            <span key={tag} className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
              {tag}
            </span>
          ))}
        </div>
        <div className="flex items-center gap-2">
          {t.dueDate && t.status !== "DONE" && (
            <span
              className={cn(
                "flex items-center gap-1 text-[11px]",
                overdue ? "font-semibold text-destructive" : dueToday ? "font-medium text-warning" : "text-muted-foreground",
              )}
              suppressHydrationWarning
            >
              <CalendarClock className="size-3" />
              {overdue ? "Gecikti" : dueToday ? "Bugün" : formatDate(t.dueDate)}
            </span>
          )}
          {assignee && <Avatar name={assignee.name} size="xs" />}
        </div>
      </div>
    </div>
  );
}
