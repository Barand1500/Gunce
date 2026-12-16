"use client";

import { useModule } from "@/components/shell/shell-context";
import { motion } from "motion/react";
import {
  ArrowRight,
  CalendarClock,
  CheckCheck,
  FileText,
  Flame,
  FolderKanban,
  ListTodo,
  NotebookPen,
  Palmtree,
} from "lucide-react";
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { projectBg } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { DayCloseEntry } from "@/features/day-close/day-close-provider";
import { keyOf } from "@/features/desk/parse";
import { useDesk } from "@/features/desk/store";
import { GuniEmpty } from "@/features/guni/empty";
import { ProjectCard } from "@/features/projects/components/project-card";
import { KINDS } from "@/features/schedule/kinds";
import { useMergedSchedule } from "@/features/schedule/store";
import { useNow } from "@/hooks/use-now";
import { firstName, formatDate, formatTime, relativeTime } from "@/lib/format";
import { cn, greeting } from "@/lib/utils";
import type { DashboardData } from "@/server/repo";
import { useMergedReports } from "@/stores/workspace";
import { ease } from "@/theme/motion";
import { MiniBars, rise, StatTile, TaskSplit } from "./tiles";
import { doneSentence } from "@/features/projects/progress";
import { UpcomingCard } from "./upcoming-card";
import { WaitingLine } from "./waiting-line";
import { CelebrationLine } from "./celebration-line";

/**
 * Çalışanın Genel bakışı — "Bugünüm".
 * Yalnızca kişinin kendi verisi: raporu, görevleri, çizelgesi, projeleri, serisi.
 * Ekip geneli bilgiler (kim rapor girmedi, ekip istatistikleri, asistan notları) sunucudan hiç gelmez.
 */
export function PersonalDashboard({ data }: { data: DashboardData }) {
  const { stats, viewer } = data;
  const me = data.me!;
  const now = useNow(data.now, 60_000);
  const feed = useMergedReports(data.latestReports).slice(0, 4);
  const userById = (id: string) => data.users.find((u) => u.id === id);

  return (
    <div className="space-y-5 lg:space-y-6">
      {/* Başlık */}
      <motion.header
        {...rise(0)}
        className="flex flex-col gap-4 pt-2 lg:flex-row lg:items-end lg:justify-between lg:pt-0"
      >
        <div>
          <p className="text-sm font-medium text-muted-foreground" suppressHydrationWarning>
            {formatDate(data.now, { weekday: "long", day: "numeric", month: "long" })}
          </p>
          <h1
            className="mt-1 font-display text-[2rem] leading-tight font-semibold tracking-tight lg:text-[2.75rem]"
            suppressHydrationWarning
          >
            {greeting(new Date(data.now))},{" "}
            <span className="font-serif font-normal italic">{firstName(viewer.name)}</span>
          </h1>
          <CelebrationLine items={data.celebrations} viewerId={viewer.id} className="mt-2" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {me.streak > 0 && (
            <span
              className="flex h-9 items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-3.5 text-sm font-medium text-primary"
              title="Üst üste iz bıraktığın iş günü"
            >
              <Flame className="size-4" />
              {me.streak} gündür aralıksız
            </span>
          )}
          <DeskGate now={now} />
          {data.away.length > 0 && (
            <span className="flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-sm text-muted-foreground">
              <Palmtree className="size-4 text-primary" />
              Bugün izinde:{" "}
              <b className="font-medium text-foreground">
                {data.away
                  .map((a) => userById(a.userId))
                  .filter(Boolean)
                  .map((u) => firstName(u!.name))
                  .join(", ")}
              </b>
            </span>
          )}
        </div>
      </motion.header>

      {/* Seni bekleyenler: imza, düzeltme istenen rapor… (yoksa hiç görünmez) */}
      {data.waiting.length > 0 && (
        <motion.div {...rise(1)}>
          <WaitingLine items={data.waiting} dayClose={false} calm />
        </motion.div>
      )}

      {/* Bugünkü rapor: yazılmadıysa taslak, yazıldıysa ekleme */}
      <DayCloseEntry />

      {/* Kendi sayıların */}
      <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-4 lg:gap-5">
        <StatTile
          index={1}
          icon={ListTodo}
          label="Açık görevim"
          value={stats.openTasks}
          note={stats.overdue ? `${stats.overdue} görev gecikmiş` : "Geciken yok"}
          noteTone={stats.overdue ? "warning" : "success"}
        >
          <TaskSplit byStatus={stats.byStatus} total={stats.openTasks} />
        </StatTile>
        <StatTile index={2} icon={CheckCheck} label="Bu hafta kapattığım" value={stats.doneThisWeek} note="Son 7 gün">
          <MiniBars values={data.weekly.map((d) => d.tasksDone)} />
        </StatTile>
        <StatTile
          index={3}
          icon={FileText}
          label="Bu hafta raporum"
          value={data.weekly.filter((d) => d.reports > 0).length}
          suffix="/7"
          note={me.reportToday ? `Bugün ${formatTime(me.reportToday.createdAt)}'de yazdın` : "Bugünkü raporun bekliyor"}
          noteTone={me.reportToday ? "success" : "warning"}
        >
          <div className="flex gap-1">
            {data.weekly.map((d, i) => (
              <motion.span
                key={d.date}
                title={`${formatDate(d.date, { weekday: "long" })}: ${d.reports ? "rapor var" : "rapor yok"}`}
                className={cn("h-2 flex-1 rounded-full", d.reports ? "bg-success" : "bg-muted")}
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ delay: 0.4 + i * 0.05, ease: ease.out }}
              />
            ))}
          </div>
        </StatTile>
        <StatTile index={4} icon={FolderKanban} label="Projelerim" value={stats.activeProjects} note="İlerleme">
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

      {/* Görevlerim + bugünün çizelgesi */}
      <div className="grid gap-4 lg:grid-cols-12 lg:gap-5">
        <motion.div {...rise(5)} className="lg:col-span-7">
          {data.upcoming.length ? (
            <UpcomingCard data={data} />
          ) : (
            <Card className="h-full">
              <CardHeader title="Yaklaşan işlerim" icon={ListTodo} />
              <div className="px-5 pb-6">
                <GuniEmpty
                  size="sm"
                  mood="relax"
                  title="Bu hafta teslimi olan işin yok"
                  text="Görev panosunda tüm işlerini görebilirsin."
                  action={{ label: "Görevlerim", href: "/gorevler" }}
                />
              </div>
            </Card>
          )}
        </motion.div>
        <motion.div {...rise(6)} className="lg:col-span-5">
          <MyDay data={data} now={now} />
        </motion.div>
      </div>

      {/* Projelerim */}
      {data.projects.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold tracking-tight">Projelerim</h2>
            <Link href="/projeler" className="flex items-center gap-1 text-sm font-medium text-primary hover:underline">
              Tümü <ArrowRight className="size-3.5" />
            </Link>
          </div>
          <div className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 lg:mx-0 lg:grid lg:grid-cols-3 lg:overflow-visible lg:px-0">
            {data.projects.map((p, i) => (
              <div key={p.id} className="w-[78%] shrink-0 snap-start sm:w-[45%] lg:w-auto">
                <ProjectCard project={p} users={data.users} now={data.now} index={i} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Ortak akıştan son raporlar (onay durumu yok) */}
      {feed.length > 0 && (
        <motion.div {...rise(8)}>
          <Card>
            <CardHeader
              title="Akıştan"
              icon={FileText}
              action={
                <Link href="/akis" className="text-xs font-medium text-primary hover:underline">
                  Akışa git
                </Link>
              }
            />
            <ul className="divide-y divide-border px-5 pt-2 pb-2">
              {feed.map((r) => {
                const u = userById(r.userId);
                if (!u) return null;
                return (
                  <li key={r.id}>
                    <Link
                      href="/akis"
                      className="-mx-2 flex gap-3 rounded-xl px-2 py-4 transition-colors hover:bg-muted/40"
                    >
                      <Avatar name={u.name} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm">
                          <span className="font-medium">{u.id === viewer.id ? "Sen" : u.name}</span>{" "}
                          <span className="text-xs text-muted-foreground" suppressHydrationWarning>
                            · {relativeTime(r.createdAt, data.now)}
                          </span>
                        </p>
                        <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{r.content}</p>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Card>
        </motion.div>
      )}
    </div>
  );
}

/** Masam'da bugün bekleyen işler (yalnızca bu kişinin, tarayıcıda) */
function DeskChip({ now }: { now: string }) {
  const ready = useDesk((s) => s.ready);
  const todos = useDesk((s) => s.todos);
  if (!ready) return null;
  const today = keyOf(now);
  const left = todos.filter((t) => !t.doneAt && t.due && t.due <= today).length;
  return (
    <Link
      href="/masam"
      className="shadow-soft flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-sm text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
    >
      <NotebookPen className="size-4 text-primary" />
      {left ? (
        <>
          Masanda bugün <b className="font-semibold text-foreground">{left}</b> iş
        </>
      ) : (
        "Masan bugün boş"
      )}
    </Link>
  );
}

/** Masam kapalıysa (Ayarlar › Modüller) çip görünmez */
function DeskGate({ now }: { now: string }) {
  return useModule("masam") ? <DeskChip now={now} /> : null;
}

/** Bugünün çizelgesi: şu an ve sıradaki bloklar */
function MyDay({ data, now }: { data: DashboardData; now: string }) {
  const scheduleOn = useModule("cizelge");
  const blocks = useMergedSchedule(data.me!.schedule, data.now)
    .filter((b) => b.userId === data.viewer.id)
    .sort((a, b) => a.start.localeCompare(b.start));
  const t = Date.parse(now);
  const later = blocks.filter((b) => Date.parse(b.end) > t);

  return (
    <Card className="h-full">
      <CardHeader
        title="Bugünüm"
        icon={CalendarClock}
        action={
          scheduleOn && (
            <Link href="/cizelge" className="text-xs font-medium text-primary hover:underline">
              Çizelge
            </Link>
          )
        }
      />
      {later.length === 0 ? (
        <div className="px-5 pb-6">
          <GuniEmpty
            size="sm"
            mood="relax"
            title="Bugün için başka plan yok"
            text={scheduleOn ? "Çizelgene odak ya da toplantı bloğu ekleyebilirsin." : "Görevlerine göz atabilirsin."}
            action={scheduleOn ? { label: "Çizelgeye git", href: "/cizelge" } : { label: "Görevlerim", href: "/gorevler" }}
          />
        </div>
      ) : (
        <ol className="space-y-1 px-3 pb-3">
          {later.slice(0, 5).map((b, i) => {
            const k = KINDS[b.kind];
            const live = Date.parse(b.start) <= t;
            return (
              <motion.li
                key={b.id}
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3 + i * 0.05, ease: ease.out }}
                className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5", live && "bg-primary/8")}
              >
                <span className={cn("grid size-8 shrink-0 place-items-center rounded-full bg-muted", k.text)}>
                  <k.icon className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{b.title}</p>
                  <p className="text-xs text-muted-foreground" suppressHydrationWarning>
                    {formatTime(b.start)}–{formatTime(b.end)} · {k.label}
                  </p>
                </div>
                {live && (
                  <span className="flex items-center gap-1.5 rounded-full bg-primary px-2.5 py-1 text-[11px] font-semibold text-primary-foreground">
                    <span className="size-1.5 animate-pulse rounded-full bg-primary-foreground" />
                    Şimdi
                  </span>
                )}
              </motion.li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}
