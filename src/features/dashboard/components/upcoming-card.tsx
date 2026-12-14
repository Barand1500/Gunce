"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, ListTodo } from "lucide-react";
import Link from "next/link";
import { Scribble } from "@/components/motion/scribble";
import { Avatar } from "@/components/ui/avatar";
import { Card, CardHeader } from "@/components/ui/card";
import { firstName, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { DashboardData } from "@/server/repo";
import { useWorkspace } from "@/stores/workspace";

const DAY = 86_400_000;

/** Teslim rozeti: gecikti / bugün / yarın / N gün */
function dueBadge(due: string, now: string) {
  const key = (iso: string) => formatDate(iso, { year: "numeric", month: "2-digit", day: "2-digit" });
  const d = Math.round((Date.parse(due) - Date.parse(now)) / DAY);
  if (Date.parse(due) < Date.parse(now) && key(due) !== key(now)) return { label: "Gecikti", className: "bg-destructive text-destructive-foreground" };
  if (key(due) === key(now)) return { label: "Bugün", className: "bg-primary text-primary-foreground" };
  if (d <= 1) return { label: "Yarın", className: "bg-warning text-accent-foreground" };
  if (d < 7) return { label: `${d} gün`, className: "bg-info text-primary-foreground" };
  return { label: "1 hafta", className: "bg-success text-primary-foreground" };
}

/** "Yaklaşan işler" — işaretleyince karalanarak üstü çizilir ve görev panosunda da tamamlanır. */
export function UpcomingCard({ data }: { data: DashboardData }) {
  const status = useWorkspace((s) => s.taskStatus);
  const moveTask = useWorkspace((s) => s.moveTask);
  const toast = useWorkspace((s) => s.toast);
  const userOf = (id: string) => data.users.find((u) => u.id === id);
  const projectOf = (id: string) => data.projects.find((p) => p.id === id);
  const left = data.upcoming.filter((t) => (status[t.id] ?? t.status) !== "DONE").length;

  return (
    <Card className="h-full">
      <CardHeader
        title="Yaklaşan işler"
        icon={ListTodo}
        action={
          <span className="font-mono text-xs text-muted-foreground">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span key={left} initial={{ y: 8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -8, opacity: 0 }} className="inline-block">
                {left}
              </motion.span>
            </AnimatePresence>{" "}
            kaldı
          </span>
        }
      />
      <ul className="px-5 pt-1 pb-3">
        {data.upcoming.map((t, i) => {
          const done = (status[t.id] ?? t.status) === "DONE";
          const badge = dueBadge(t.dueDate!, data.now);
          const u = userOf(t.assigneeId);
          return (
            <motion.li
              key={t.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.05 * i }}
              className="flex gap-3 border-b border-border/70 py-3.5 last:border-0"
            >
              <button
                onClick={() => {
                  moveTask(t.id, done ? "IN_PROGRESS" : "DONE");
                  if (!done) toast(`Harika! “${t.title}” bitti 🎉`);
                }}
                aria-label={done ? "Geri al" : "Tamamlandı olarak işaretle"}
                className={cn(
                  "mt-0.5 grid size-[1.15rem] shrink-0 place-items-center rounded-[0.4rem] border-[1.5px] transition-colors duration-300",
                  done ? "border-foreground bg-foreground text-background" : "border-primary/60 hover:bg-primary/10",
                )}
              >
                <motion.span initial={false} animate={{ scale: done ? 1 : 0 }} transition={{ type: "spring", stiffness: 600, damping: 22 }}>
                  <Check className="size-3" strokeWidth={3.5} />
                </motion.span>
              </button>
              <div className="min-w-0 flex-1">
                <Scribble done={done} className="text-sm leading-snug font-medium">
                  {t.title}
                </Scribble>
                <div className="mt-1.5 flex items-center gap-2 text-xs text-muted-foreground">
                  {u && <Avatar name={u.name} size="xs" />}
                  <span className="truncate">
                    {u ? firstName(u.name) : ""} · {projectOf(t.projectId)?.name}
                  </span>
                </div>
              </div>
              <motion.span
                animate={{ opacity: done ? 0.35 : 1, scale: done ? 0.92 : 1 }}
                className={cn("h-fit shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold", badge.className)}
                suppressHydrationWarning
              >
                {badge.label}
              </motion.span>
            </motion.li>
          );
        })}
      </ul>
      <div className="px-5 pb-5">
        <Link href="/gorevler" className="text-xs font-medium text-primary hover:underline">
          Görev panosuna git
        </Link>
      </div>
    </Card>
  );
}
