"use client";

import { motion } from "motion/react";
import { ArrowLeft, CalendarDays, Check, Users } from "lucide-react";
import Link from "next/link";
import { Avatar, AvatarStack } from "@/components/ui/avatar";
import { Badge, projectVars } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { ProgressRing } from "@/components/ui/progress";
import { formatDate, relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ProjectData } from "@/server/repo";
import { useMergedTasks, useMergedUsers } from "@/stores/workspace";
import { ease } from "@/theme/motion";
import { taskAssignees } from "@/features/tasks/assignees";
import { TASK_COLUMNS } from "@/features/tasks/constants";
import { daysLeft, STATUS } from "./project-card";
import { AuditMini } from "@/features/audit/components/audit-mini";
import { GuniEmpty } from "@/features/guni/empty";

export function ProjectDetail({ data }: { data: ProjectData }) {
  const { project: p, now } = data;
  // İstemcide eklenen/düzenlenen görevler ve kişiler de dahil
  const users = useMergedUsers(data.users, (u) => u);
  const tasks = useMergedTasks(data.tasks).filter((t) => t.projectId === p.id);
  const members = p.memberIds.map((id) => users.find((u) => u.id === id)).filter((u) => !!u);
  const left = daysLeft(p.dueDate, now);
  const nextMilestone = p.milestones.findIndex((m) => !m.doneAt);

  return (
    <div className="space-y-5" style={projectVars(p)}>
      <Link
        href="/projeler"
        className="inline-flex items-center gap-1.5 pt-2 text-sm text-muted-foreground transition-colors hover:text-foreground lg:pt-0"
      >
        <ArrowLeft className="size-4" /> Projeler
      </Link>

      {/* Kahraman kart */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: ease.out }}
        className="shadow-soft relative overflow-hidden rounded-3xl border border-border bg-card p-6 lg:p-8"
      >
        <div
          className={cn(
            "pointer-events-none absolute -top-24 -right-24 size-80 rounded-full opacity-20 blur-3xl",
            "bg-(--pc)",
          )}
        />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={STATUS[p.status].tone}>{STATUS[p.status].label}</Badge>
              {p.client && <span className="text-sm text-muted-foreground">{p.client}</span>}
            </div>
            <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight lg:text-5xl">{p.name}</h1>
            <p className="mt-3 max-w-2xl text-muted-foreground">{p.description}</p>
            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
              <span className="flex items-center gap-2 text-muted-foreground">
                <CalendarDays className="size-4" />
                <span suppressHydrationWarning>
                  {formatDate(p.startDate)} –{" "}
                  {formatDate(p.dueDate, { day: "numeric", month: "short", year: "numeric" })}
                </span>
              </span>
              <span
                className={cn(
                  "font-medium",
                  p.status !== "DONE" && left <= 10 ? "text-warning" : "text-muted-foreground",
                )}
              >
                {p.status === "DONE" ? "Teslim edildi" : left >= 0 ? `${left} gün kaldı` : `${-left} gün gecikti`}
              </span>
              <span className="flex items-center gap-2">
                <Users className="size-4 text-muted-foreground" />
                <span className="flex -space-x-2">
                  {members.map((m) => (
                    <Avatar key={m.id} name={m.name} size="xs" className="ring-2 ring-card" />
                  ))}
                </span>
              </span>
            </div>
          </div>
          <ProgressRing value={p.progress} size={148} stroke={10} colorClassName={"text-(--pc)"}>
            <div className="text-center">
              <p className="font-display text-4xl font-semibold tracking-tight">%{p.progress}</p>
              <p className="text-xs text-muted-foreground">tamamlandı</p>
            </div>
          </ProgressRing>
        </div>

        {/* Aşamalar */}
        <div className="relative mt-8 overflow-x-auto pb-1">
          <ol className="flex min-w-max items-start">
            {p.milestones.map((m, i) => {
              const done = !!m.doneAt;
              const current = i === nextMilestone;
              return (
                <li key={m.id} className="flex flex-1 items-start">
                  <div className="flex w-28 flex-col items-center text-center">
                    <motion.span
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ delay: 0.3 + i * 0.12, type: "spring", stiffness: 400, damping: 18 }}
                      className={cn(
                        "relative grid size-9 place-items-center rounded-full border-2 text-sm font-semibold",
                        done && cn("border-transparent text-white", "bg-(--pc)"),
                        current && "border-primary bg-card text-primary",
                        !done && !current && "border-border bg-card text-muted-foreground",
                      )}
                    >
                      {current && (
                        <span className="absolute inset-0 animate-ping rounded-full border-2 border-primary opacity-40" />
                      )}
                      {done ? <Check className="size-4" strokeWidth={3} /> : i + 1}
                    </motion.span>
                    <p className={cn("mt-2 text-sm font-medium", !done && !current && "text-muted-foreground")}>
                      {m.title}
                    </p>
                    <p className="text-xs text-muted-foreground" suppressHydrationWarning>
                      {formatDate(m.doneAt ?? m.dueDate)}
                    </p>
                  </div>
                  {i < p.milestones.length - 1 && (
                    <div className="mt-[18px] h-0.5 flex-1 overflow-hidden rounded-full bg-border">
                      <motion.div
                        className={cn("h-full", "bg-(--pc)")}
                        initial={{ width: 0 }}
                        animate={{ width: done && p.milestones[i + 1]?.doneAt ? "100%" : done ? "50%" : "0%" }}
                        transition={{ delay: 0.5 + i * 0.12, duration: 0.6, ease: ease.out }}
                      />
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      </motion.div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-5">
          {/* Görevler */}
          <Card>
            <CardHeader
              title="Görevler"
              action={
                <Link href="/gorevler" className="text-xs font-medium text-primary hover:underline">
                  Panoya git
                </Link>
              }
            />
            <div className="space-y-5 p-5">
              {!tasks.length && (
                <GuniEmpty
                  size="sm"
                  mood="relax"
                  title="Henüz görev yok"
                  text="Görevler panosundan bu projeye görev ekleyebilirsin."
                  action={{ label: "Panoya git", href: "/gorevler" }}
                />
              )}
              {TASK_COLUMNS.map((col) => {
                const list = tasks.filter((t) => t.status === col.id);
                if (!list.length) return null;
                return (
                  <div key={col.id}>
                    <p className="mb-2 flex items-center gap-2 text-xs font-medium text-muted-foreground">
                      <col.icon className={cn("size-3.5", col.iconClass)} />
                      {col.label}
                      <span className="font-mono">{list.length}</span>
                    </p>
                    <ul className="space-y-1.5">
                      {list.map((t) => {
                        const team = taskAssignees(t)
                          .map((id) => users.find((u) => u.id === id))
                          .filter((u): u is NonNullable<typeof u> => !!u);
                        return (
                          <li
                            key={t.id}
                            className="flex items-center gap-3 rounded-xl border border-border px-3 py-2.5"
                          >
                            <span
                              className={cn(
                                "flex-1 text-sm",
                                t.status === "DONE" && "text-muted-foreground line-through",
                              )}
                            >
                              {t.title}
                            </span>
                            {team.length === 1 && <Avatar name={team[0].name} size="xs" />}
                            {team.length > 1 && <AvatarStack names={team.map((u) => u.name)} max={3} size="xs" />}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* İşlem geçmişinden: proje ve görevlerindeki son değişiklikler */}
          <Card>
            <CardHeader title="Son değişiklikler" />
            <AuditMini ids={[p.id, ...tasks.map((t) => t.id)]} now={now} className="p-5" />
          </Card>
        </div>

        {/* Zaman akışı */}
        <Card className="lg:col-span-7">
          <CardHeader title="Son aktiviteler" />
          <ol className="relative p-5">
            <span className="absolute top-7 bottom-7 left-[2.05rem] w-px bg-border" />
            {!data.reports.length && (
              <li className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
                Bu projeye bağlı rapor henüz yok.
              </li>
            )}
            {data.reports.map((r, i) => {
              const u = users.find((x) => x.id === r.userId);
              if (!u) return null;
              return (
                <motion.li
                  key={r.id}
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.1 + i * 0.04, ease: ease.out }}
                  className="relative flex gap-4 pb-5 last:pb-0"
                >
                  <Avatar name={u.name} size="sm" className="ring-4 ring-card" />
                  <div className="min-w-0 flex-1 pt-1">
                    <p className="text-sm">
                      <span className="font-medium">{u.name}</span>{" "}
                      <span className="text-xs text-muted-foreground" suppressHydrationWarning>
                        · {relativeTime(r.createdAt, now)}
                      </span>
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">{r.content}</p>
                  </div>
                </motion.li>
              );
            })}
          </ol>
        </Card>
      </div>
    </div>
  );
}
