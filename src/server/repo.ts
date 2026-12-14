import "server-only";
import { io } from "next/cache";
import { computeInsights } from "./assistant";
import { buildMockData } from "./mock/data";
import type { User } from "./types";

/**
 * Veri erişim katmanı — sayfalar veriyi YALNIZCA buradan alır.
 *
 * Şu an örnek veriden okur. Aşama 1'de her fonksiyonun içi Prisma sorgusuyla
 * değiştirilecek; imzalar (ve dolayısıyla sayfalar) aynı kalacak.
 * `await io()` → Next.js'e "bu veri her istekte taze okunur" der.
 */
async function load() {
  await io();
  return buildMockData(new Date());
}

const DAY = 86_400_000;

/** Oturumdaki kullanıcı. TODO(Aşama 1): oturumdan okunacak. */
export async function getViewer(): Promise<User> {
  const d = await load();
  return d.users.find((u) => u.role === "OWNER")!;
}

export async function getShellData() {
  const d = await load();
  const viewer = d.users.find((u) => u.role === "OWNER")!;
  const sod = new Date(d.now).setHours(0, 0, 0, 0);
  const reported = new Set(d.reports.filter((r) => Date.parse(r.createdAt) >= sod).map((r) => r.userId));
  return {
    now: d.now,
    viewer,
    /** Hatırlatma modalı için: bugün rapor girmeyen ekip üyeleri */
    missingToday: d.users
      .filter((u) => u.branchId === "nev" && !reported.has(u.id))
      .map(({ id, name, title }) => ({ id, name, title })),
    viewerReportedToday: reported.has(viewer.id),
    unread: d.notifications.filter((n) => !n.read).length,
    notifications: d.notifications,
    projects: d.projects.filter((p) => p.status !== "DONE").map(({ id, name, color }) => ({ id, name, color })),
    users: d.users.map(({ id, name, title }) => ({ id, name, title })),
  };
}

export async function getDashboard() {
  const d = await load();
  const now = new Date(d.now);
  const t = now.getTime();
  const sod = new Date(now).setHours(0, 0, 0, 0);
  const team = d.users.filter((u) => u.branchId === "nev");

  const todayReports = d.reports.filter((r) => Date.parse(r.createdAt) >= sod);
  const reportedIds = new Set(todayReports.map((r) => r.userId));

  const weekly = Array.from({ length: 7 }, (_, i) => {
    const start = sod - (6 - i) * DAY;
    const end = start + DAY;
    const inDay = (iso?: string) => !!iso && Date.parse(iso) >= start && Date.parse(iso) < end;
    return {
      date: new Date(start).toISOString(),
      reports: d.reports.filter((r) => inDay(r.createdAt)).length,
      tasksDone: d.tasks.filter((x) => inDay(x.doneAt)).length,
    };
  });

  return {
    now: d.now,
    viewer: d.users.find((u) => u.role === "OWNER")!,
    users: d.users,
    stats: {
      reportedToday: reportedIds.size,
      teamSize: team.length,
      openTasks: d.tasks.filter((x) => x.status !== "DONE").length,
      byStatus: {
        TODO: d.tasks.filter((x) => x.status === "TODO").length,
        IN_PROGRESS: d.tasks.filter((x) => x.status === "IN_PROGRESS").length,
        REVIEW: d.tasks.filter((x) => x.status === "REVIEW").length,
      },
      overdue: d.tasks.filter((x) => x.status !== "DONE" && x.dueDate && Date.parse(x.dueDate) < t).length,
      doneThisWeek: d.tasks.filter((x) => x.doneAt && t - Date.parse(x.doneAt) < 7 * DAY).length,
      activeProjects: d.projects.filter((p) => p.status === "ACTIVE").length,
    },
    today: team.map((u) => {
      const r = todayReports.find((x) => x.userId === u.id);
      return { user: u, reportedAt: r?.createdAt ?? null };
    }),
    weekly,
    insights: computeInsights({ now, team, projects: d.projects, tasks: d.tasks, reports: d.reports }),
    projects: d.projects.filter((p) => p.status === "ACTIVE"),
    latestReports: d.reports.slice(0, 4),
  };
}

export async function getFeed() {
  const d = await load();
  return { now: d.now, users: d.users, projects: d.projects, reports: d.reports, viewer: d.users[0] };
}

export async function getProjects() {
  const d = await load();
  return {
    now: d.now,
    users: d.users,
    projects: d.projects.map((p) => ({
      ...p,
      openTasks: d.tasks.filter((x) => x.projectId === p.id && x.status !== "DONE").length,
      doneTasks: d.tasks.filter((x) => x.projectId === p.id && x.status === "DONE").length,
    })),
  };
}

export async function getProject(id: string) {
  const d = await load();
  const project = d.projects.find((p) => p.id === id);
  if (!project) return null;
  return {
    now: d.now,
    users: d.users,
    project,
    tasks: d.tasks.filter((x) => x.projectId === id),
    reports: d.reports.filter((r) => r.projectIds.includes(id)).slice(0, 12),
  };
}

export async function getBoard() {
  const d = await load();
  return { now: d.now, users: d.users, projects: d.projects, tasks: d.tasks };
}

export type DashboardData = Awaited<ReturnType<typeof getDashboard>>;
export type FeedData = Awaited<ReturnType<typeof getFeed>>;
export type ProjectsData = Awaited<ReturnType<typeof getProjects>>;
export type ProjectData = NonNullable<Awaited<ReturnType<typeof getProject>>>;
export type BoardData = Awaited<ReturnType<typeof getBoard>>;
export type ShellData = Awaited<ReturnType<typeof getShellData>>;
