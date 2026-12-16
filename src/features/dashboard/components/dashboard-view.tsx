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
  Palmtree,
  Paperclip,
  Users,
} from "lucide-react";
import Link from "next/link";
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
import { WeeklyChart } from "./weekly-chart";
import { useModules } from "@/components/shell/shell-context";
import { RecapCard } from "@/features/recap/components/recap-card";
import { MiniBars, rise, StatTile, TaskSplit } from "./tiles";
import { doneSentence } from "@/features/projects/progress";
import { PersonalDashboard } from "./personal-dashboard";
import { BranchPicker } from "./branch-picker";
import { CelebrationLine } from "./celebration-line";
import { WaitingLine } from "./waiting-line";

export function DashboardView({ data }: { data: DashboardData }) {
  // Çalışan: kendi günü ("Bugünüm") — ekip geneli bilgi sunucudan zaten gelmez
  if (data.mode === "personal") return <PersonalDashboard data={data} />;
  return <TeamDashboard data={data} />;
}

/** Patron (tüm ekip) ve şube müdürü (kendi şubesi) paneli */
function TeamDashboard({ data }: { data: DashboardData }) {
  const { stats, now, viewer } = data;
  const modules = useModules();
  const toast = useWorkspace((s) => s.toast);
  const reports = useMergedReports(data.latestReports).slice(0, 5);
  const userById = (id: string) => data.users.find((u) => u.id === id)!;
  // Bugün izinde olanlar rapor beklenenlerden düşer
  const away = new Set(data.away.map((a) => a.userId));
  const expected = data.today.filter((x) => !x.reportedAt && !away.has(x.user.id)).length;
  const awayCount = data.today.filter((x) => away.has(x.user.id)).length;

  return (
    <div className="space-y-5 lg:space-y-6">
      {/* Başlık: selamlama + tek uyarı satırı */}
      <motion.header
        {...rise(0)}
        className="flex flex-col gap-4 pt-2 lg:flex-row lg:items-end lg:justify-between lg:pt-0"
      >
        <div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <p className="text-sm font-medium text-muted-foreground" suppressHydrationWarning>
              {formatDate(now, { weekday: "long", day: "numeric", month: "long" })}
            </p>
            {data.branches.length > 1 && <BranchPicker branches={data.branches} value={data.branch} />}
          </div>
          <h1
            className="mt-1 font-display text-[2rem] leading-tight font-semibold tracking-tight lg:text-[2.75rem]"
            suppressHydrationWarning
          >
            {greeting(new Date(now))}, <span className="font-serif font-normal italic">{firstName(viewer.name)}</span>
          </h1>
          <CelebrationLine items={data.celebrations} viewerId={viewer.id} className="mt-2" />
        </div>
        <WaitingLine items={data.waiting} className="lg:justify-end" />
      </motion.header>

      {/* Patron / yönetici için: Özetiniz hazır (panelin tek bandı) */}
      {modules?.ozet !== false && <RecapCard data={data} />}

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
            note={
              stats.teamSize === 0
                ? "Bu şubede henüz kimse yok"
                : [expected ? `${expected} kişi bekleniyor` : "Herkes yazdı", awayCount ? `${awayCount} izinde` : ""]
                    .filter(Boolean)
                    .join(" · ")
            }
          >
            {/* Kişi başına bir segment: raporladı / bekleniyor */}
            <div className="flex gap-1">
              {data.today.map(({ user, reportedAt }, i) => (
                <motion.span
                  key={user.id}
                  title={`${user.name}: ${reportedAt ? "raporladı" : away.has(user.id) ? "izinde" : "bekleniyor"}`}
                  className={cn(
                    "h-2 flex-1 rounded-full",
                    reportedAt
                      ? "bg-success"
                      : away.has(user.id)
                        ? "bg-muted/50 outline-1 -outline-offset-1 outline-border outline-dashed"
                        : "bg-muted",
                  )}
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
                <div
                  key={p.id}
                  className="flex items-center gap-2"
                  title={`${p.name}: ${p.progress === null ? "henüz görev yok" : `%${p.progress} · ${doneSentence(p.taskDone, p.taskTotal)}`}`}
                >
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                    <motion.div
                      className={cn("h-full rounded-full", !p.customColor && projectBg[p.color])}
                      style={p.customColor ? { background: p.customColor } : undefined}
                      initial={{ width: 0 }}
                      animate={{ width: `${p.progress ?? 0}%` }}
                      transition={{ delay: 0.4 + i * 0.07, duration: 0.9, ease: ease.out }}
                    />
                  </div>
                  <span className="w-8 text-right font-mono text-[10px] text-muted-foreground tabular-nums">
                    {p.progress === null ? "—" : `%${p.progress}`}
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
            {data.today.length === 0 && (
              <p className="px-5 pt-4 pb-6 text-sm text-muted-foreground">Bu şubede henüz kimse yok.</p>
            )}
            <ul className="mt-3 px-2 pb-3">
              {data.today.map(({ user, reportedAt }, i) => (
                <motion.li
                  key={user.id}
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.4 + i * 0.05, ease: ease.out }}
                  className="flex items-center gap-3 rounded-xl px-3 py-2 transition-colors hover:bg-muted/60"
                >
                  <Avatar
                    name={user.name}
                    size="sm"
                    ring={reportedAt ? "done" : away.has(user.id) ? undefined : "pending"}
                    className={cn(!reportedAt && away.has(user.id) && "opacity-60")}
                  />
                  <div className="min-w-0 flex-1">
                    <Link href={`/ekip/${user.id}`} className="block truncate text-sm font-medium hover:text-primary">
                      {user.name}
                    </Link>
                    <p className="truncate text-xs text-muted-foreground">{user.title}</p>
                  </div>
                  {reportedAt ? (
                    <span className="font-mono text-xs text-muted-foreground tabular-nums" suppressHydrationWarning>
                      {formatTime(reportedAt)}
                    </span>
                  ) : away.has(user.id) ? (
                    <span className="flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">
                      <Palmtree className="size-3" />
                      İzinde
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
      {data.projects.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold tracking-tight">Aktif projeler</h2>
            <Link href="/projeler" className="flex items-center gap-1 text-sm font-medium text-primary hover:underline">
              Tümü <ArrowRight className="size-3.5" />
            </Link>
          </div>
          <div className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 lg:mx-0 lg:grid lg:grid-cols-3 lg:overflow-visible lg:px-0 2xl:grid-cols-5">
            {data.projects.map((p, i) => (
              <div
                key={p.id}
                className={cn(
                  "w-[78%] shrink-0 snap-start sm:w-[45%] lg:w-auto",
                  // lg–xl: 3'lü sıra · 2xl: 5'li sıra; artakalanlar "Tümü"nde
                  i >= 3 && "lg:hidden 2xl:block",
                  i >= 5 && "2xl:hidden",
                )}
              >
                <ProjectCard project={p} users={data.users} now={now} index={i} />
              </div>
            ))}
          </div>
        </section>
      )}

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
