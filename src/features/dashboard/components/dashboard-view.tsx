"use client";

import { motion } from "motion/react";
import {
  ArrowRight,
  BarChart3,
  BellRing,
  CheckCheck,
  FileText,
  FolderKanban,
  ListTodo,
  MessageCircle,
  Paperclip,
  Users,
} from "lucide-react";
import Link from "next/link";
import { RollingNumber } from "@/components/motion/rolling-number";
import { Avatar } from "@/components/ui/avatar";
import { Badge, projectBg } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { firstName, formatDate, formatTime, relativeTime } from "@/lib/format";
import { cn, greeting } from "@/lib/utils";
import type { DashboardData } from "@/server/repo";
import { useMergedReports, useWorkspace } from "@/stores/workspace";
import { ease } from "@/theme/motion";
import { ProjectCard } from "@/features/projects/components/project-card";
import { InsightsCard } from "./insights-card";
import { UpcomingCard } from "./upcoming-card";
import { DayCloseEntry } from "@/features/day-close/day-close-provider";
import { WeeklyChart } from "./weekly-chart";
import { RecapCard } from "@/features/recap/components/recap-card";

const rise = (i: number) => ({
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: 0.06 * i, duration: 0.6, ease: ease.out },
});

function StatTile({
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
function TaskSplit({ byStatus, total }: { byStatus: DashboardData["stats"]["byStatus"]; total: number }) {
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
function MiniBars({ values }: { values: number[] }) {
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

export function DashboardView({ data }: { data: DashboardData }) {
  const { stats, now, viewer } = data;
  const toast = useWorkspace((s) => s.toast);
  const reports = useMergedReports(data.latestReports).slice(0, 4);
  const patches = useWorkspace((s) => s.reportPatches);
  const pending = Math.max(0, data.pendingReview - Object.values(patches).filter((p) => p.status && p.status !== "SUBMITTED").length);
  const userById = (id: string) => data.users.find((u) => u.id === id)!;

  return (
    <div className="space-y-5 lg:space-y-6">
      {/* Başlık */}
      <motion.header
        {...rise(0)}
        className="flex flex-col gap-4 pt-2 lg:flex-row lg:items-end lg:justify-between lg:pt-0"
      >
        <div>
          <p
            className="font-mono text-[11px] tracking-[0.25em] text-muted-foreground uppercase"
            suppressHydrationWarning
          >
            {formatDate(now, { weekday: "long", day: "numeric", month: "long" })}
          </p>
          <h1
            className="mt-1.5 font-display text-[2rem] leading-tight font-semibold tracking-tight lg:text-[2.75rem]"
            suppressHydrationWarning
          >
            {greeting(new Date(now))}, <span className="font-serif font-normal italic">{firstName(viewer.name)}</span>
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {pending > 0 && (
            <Link
              href="/onay"
              className="group relative flex h-10 items-center gap-2 overflow-hidden rounded-full pr-4 pl-1.5 text-sm font-medium text-brand-foreground shadow-[0_8px_20px_-8px_var(--primary)]"
              style={{ background: "linear-gradient(135deg, var(--sunset-2), var(--sunset-1))" }}
            >
              <span className="grid size-7 place-items-center rounded-full bg-white/20 font-mono text-xs font-bold">{pending}</span>
              rapor onay bekliyor
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          )}
          <div className="flex -space-x-2">
            {data.today.map(({ user, reportedAt }) => (
              <Avatar
                key={user.id}
                name={user.name}
                size="sm"
                className={cn("ring-2 ring-background", !reportedAt && "opacity-40 grayscale")}
              />
            ))}
          </div>
          <span className="text-sm text-muted-foreground">
            <span className="font-mono font-semibold text-foreground">
              {stats.reportedToday}/{stats.teamSize}
            </span>{" "}
            bugün raporladı
          </span>
        </div>
      </motion.header>

      {/* Patron / yönetici için: Özetiniz hazır */}
      <RecapCard data={data} />

      {/* Çalışan için: Günü kapat (patron görmez) */}
      <DayCloseEntry />

      {/* Asistan + istatistikler */}
      <div className="grid gap-4 lg:grid-cols-12 lg:gap-5">
        <motion.div {...rise(1)} className="lg:col-span-5">
          <InsightsCard insights={data.insights} />
        </motion.div>
        <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 lg:col-span-7 lg:gap-5">
          <StatTile
            index={2}
            icon={FileText}
            label="Bugünkü rapor"
            value={stats.reportedToday}
            suffix={`/${stats.teamSize}`}
            note={`${stats.teamSize - stats.reportedToday} kişi bekleniyor`}
          >
            {/* Kişi başına bir segment: raporladı / bekleniyor */}
            <div className="flex gap-1">
              {data.today.map(({ user, reportedAt }, i) => (
                <motion.span
                  key={user.id}
                  title={`${user.name}: ${reportedAt ? "raporladı" : "bekleniyor"}`}
                  className={cn("h-2 flex-1 rounded-full", reportedAt ? "bg-success" : "bg-muted")}
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ delay: 0.4 + i * 0.05, ease: ease.out }}
                />
              ))}
            </div>
          </StatTile>
          <StatTile
            index={3}
            icon={ListTodo}
            label="Açık görev"
            value={stats.openTasks}
            note={stats.overdue ? `${stats.overdue} görev gecikmiş` : "Geciken yok"}
            noteTone={stats.overdue ? "warning" : "success"}
          >
            <TaskSplit byStatus={stats.byStatus} total={stats.openTasks} />
          </StatTile>
          <StatTile index={4} icon={CheckCheck} label="Bu hafta kapanan" value={stats.doneThisWeek} note="Son 7 gün">
            <MiniBars values={data.weekly.map((d) => d.tasksDone)} />
          </StatTile>
          <StatTile
            index={5}
            icon={FolderKanban}
            label="Aktif proje"
            value={stats.activeProjects}
            note="Proje ilerlemeleri"
          >
            <div className="space-y-1.5">
              {data.projects.slice(0, 4).map((p, i) => (
                <div key={p.id} className="flex items-center gap-2" title={`${p.name}: %${p.progress}`}>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                    <motion.div
                      className={cn("h-full rounded-full", !p.customColor && projectBg[p.color])}
                      style={p.customColor ? { background: p.customColor } : undefined}
                      initial={{ width: 0 }}
                      animate={{ width: `${p.progress}%` }}
                      transition={{ delay: 0.4 + i * 0.07, duration: 0.9, ease: ease.out }}
                    />
                  </div>
                  <span className="w-8 text-right font-mono text-[10px] text-muted-foreground tabular-nums">
                    %{p.progress}
                  </span>
                </div>
              ))}
            </div>
          </StatTile>
        </div>
      </div>

      {/* Grafik + bugün */}
      <div className="grid gap-4 lg:grid-cols-12 lg:gap-5">
        <motion.div {...rise(6)} className="lg:col-span-7">
          <Card className="flex h-full flex-col">
            <CardHeader
              title="Haftalık aktivite"
              icon={BarChart3}
              action={<span className="text-xs text-muted-foreground">Günlük rapor sayısı</span>}
            />
            <div className="flex min-h-64 flex-1 flex-col px-5 pt-6 pb-5">
              <WeeklyChart data={data.weekly} />
            </div>
          </Card>
        </motion.div>

        <motion.div {...rise(7)} className="lg:col-span-5">
          <Card className="h-full">
            <CardHeader
              title="Bugün"
              icon={Users}
              action={
                <Link href="/akis" className="text-xs font-medium text-primary hover:underline">
                  Akışa git
                </Link>
              }
            />
            <ul className="mt-3 px-2 pb-3">
              {data.today.map(({ user, reportedAt }, i) => (
                <motion.li
                  key={user.id}
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.4 + i * 0.05, ease: ease.out }}
                  className="flex items-center gap-3 rounded-xl px-3 py-2 transition-colors hover:bg-muted/60"
                >
                  <Avatar name={user.name} size="sm" ring={reportedAt ? "done" : "pending"} />
                  <div className="min-w-0 flex-1">
                    <Link href={`/ekip/${user.id}`} className="block truncate text-sm font-medium hover:text-primary">{user.name}</Link>
                    <p className="truncate text-xs text-muted-foreground">{user.title}</p>
                  </div>
                  {reportedAt ? (
                    <span className="font-mono text-xs text-muted-foreground tabular-nums" suppressHydrationWarning>
                      {formatTime(reportedAt)}
                    </span>
                  ) : (
                    <button
                      onClick={() => toast(`${firstName(user.name)} için hatırlatma gönderildi`)}
                      className="flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-primary hover:text-primary"
                    >
                      <BellRing className="size-3" />
                      Hatırlat
                    </button>
                  )}
                </motion.li>
              ))}
            </ul>
          </Card>
        </motion.div>
      </div>

      {/* Projeler */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold tracking-tight">Aktif projeler</h2>
          <Link href="/projeler" className="flex items-center gap-1 text-sm font-medium text-primary hover:underline">
            Tümü <ArrowRight className="size-3.5" />
          </Link>
        </div>
        <div className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 lg:mx-0 lg:grid lg:grid-cols-3 lg:overflow-visible lg:px-0 2xl:grid-cols-5">
          {data.projects.map((p, i) => (
            <div key={p.id} className="w-[78%] shrink-0 snap-start sm:w-[45%] lg:w-auto">
              <ProjectCard project={p} users={data.users} now={now} index={i} />
            </div>
          ))}
        </div>
      </section>

      {/* Son raporlar + yaklaşan işler */}
      <div className="grid gap-4 lg:grid-cols-12 lg:gap-5">
        <motion.div {...rise(8)} className="lg:col-span-7">
          <Card className="h-full">
            <CardHeader
              title="Son raporlar"
              icon={FileText}
              action={
                <Link href="/akis" className="text-xs font-medium text-primary hover:underline">
                  Tümünü gör
                </Link>
              }
            />
            <ul className="divide-y divide-border px-5 pt-2 pb-2">
              {reports.map((r) => {
                const u = userById(r.userId);
                return (
                  <li key={r.id}>
                    <Link
                      href="/akis"
                      className="-mx-2 flex gap-3 rounded-xl px-2 py-4 transition-colors hover:bg-muted/40"
                    >
                      <Avatar name={u.name} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="text-sm font-medium">{u.name}</span>
                          <span className="text-xs text-muted-foreground" suppressHydrationWarning>
                            {relativeTime(r.createdAt, now)}
                          </span>
                          {r.status === "APPROVED" && <Badge tone="success">Onaylandı</Badge>}
                          {r.status === "SUBMITTED" && <Badge tone="primary">Yeni</Badge>}
                        </div>
                        <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{r.content}</p>
                      </div>
                      <div className="hidden shrink-0 items-center gap-3 text-xs text-muted-foreground sm:flex">
                        {r.attachments.length > 0 && (
                          <span className="flex items-center gap-1">
                            <Paperclip className="size-3.5" />
                            {r.attachments.length}
                          </span>
                        )}
                        {r.comments.length > 0 && (
                          <span className="flex items-center gap-1">
                            <MessageCircle className="size-3.5" />
                            {r.comments.length}
                          </span>
                        )}
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Card>
        </motion.div>
        <motion.div {...rise(9)} className="lg:col-span-5">
          <UpcomingCard data={data} />
        </motion.div>
      </div>
    </div>
  );
}
