import "server-only";
import { io } from "next/cache";
import { computeInsights } from "./assistant";
import { isDemo } from "./auth/auth";
import { demo, demoExtraUsers } from "./auth/demo";
import { securityNotifications } from "./auth/security";
import { getCurrentUser, getSession, requireRole } from "./auth/session";
import { buildMockData } from "./mock/data";
import { heatFor } from "./mock/heat";
import type { Role, User } from "./types";

/**
 * Veri erişim katmanı — sayfalar veriyi YALNIZCA buradan alır.
 *
 * Kimlik gerçek: oturumdaki kişi (src/server/auth). İçerik şimdilik örnek veriden okunur;
 * sonraki aşamalarda her fonksiyonun içi Prisma sorgusuyla değişecek, imzalar aynı kalacak.
 * `await io()` → Next.js'e "bu veri her istekte taze okunur" der.
 */
async function load() {
  await io();
  const viewer = await getCurrentUser();
  const d = buildMockData(new Date());
  // Demo modunda davetle sonradan katılanlar örnek veride yok: listeye eklenir
  const extra: User[] = isDemo
    ? demoExtraUsers().map((u) => ({
        id: String(u.id),
        name: String(u.name),
        email: String(u.email),
        role: (u.role as Role) ?? "EMPLOYEE",
        title: String(u.title ?? ""),
        branchId: String(u.branchId ?? ""),
        avatar: u.avatar ? String(u.avatar) : undefined,
      }))
    : [];
  // Kişilerin kendi kaydettiği ad / avatar / telefon (Hesabım) örnek verinin üstüne yazılır
  // TODO(Aşama 1): kişiler doğrudan User tablosundan okunacak.
  const saved = new Map(isDemo ? demo().db.user.map((r) => [String(r.id), r]) : []);
  const users = [...d.users, ...extra.filter((x) => !d.users.some((u) => u.id === x.id))].map((u) => {
    // Oturumdaki kişinin güncel bilgisi (ad/avatar) her zaman öncelikli
    if (u.id === viewer.id) return { ...u, ...viewer };
    const r = saved.get(u.id);
    return r
      ? {
          ...u,
          name: String(r.name ?? u.name),
          avatar: r.avatar ? String(r.avatar) : u.avatar,
          phone: r.phone ? String(r.phone) : u.phone,
        }
      : u;
  });
  if (!users.some((u) => u.id === viewer.id)) users.push(viewer);
  return { ...d, users, viewer };
}

const DAY = 86_400_000;

/** Oturumdaki kullanıcı (yoksa giriş ekranına yönlendirir). */
export async function getViewer(): Promise<User> {
  await io();
  return getCurrentUser();
}

export async function getShellData() {
  const d = await load();
  const viewer = d.viewer;
  const session = await getSession();
  // Bakış modu: patron bu kişinin gözünden bakıyor
  const impersonator = session?.impersonatedBy
    ? (d.users.find((u) => u.id === session.impersonatedBy) ?? { id: session.impersonatedBy, name: "Patron" })
    : null;
  const security = await securityNotifications(viewer.id);
  const notifications = [...security, ...d.notifications];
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
    unread: notifications.filter((n) => !n.read).length,
    notifications,
    impersonator: impersonator ? { id: impersonator.id, name: impersonator.name, expiresAt: session!.expiresAt } : null,
    projects: d.projects.filter((p) => p.status !== "DONE").map(({ id, name, color }) => ({ id, name, color })),
    users: d.users.map(({ id, name, title, avatar, role }) => ({ id, name, title, avatar, role })),
    presence: d.presence,
    /** Sohbette okunmamış mesaj sayısı (patron için) */
    unreadChat: d.messages.filter((m) => !m.readBy.includes(viewer.id)).length,
    /** "Günü kapat" taslağı için: bugünkü çizelge blokları ve görevler */
    dayClose: { schedule: d.schedule, tasks: d.tasks },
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
    viewer: d.viewer,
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
    /** Hızlı onayda bekleyen rapor sayısı */
    // Onay sırası yalnızca patron/müdürü ilgilendirir; çalışana gösterilmez
    pendingReview: d.viewer.role === "EMPLOYEE" ? 0 : d.reports.filter((r) => r.status === "SUBMITTED").length,
    /** Yaklaşan / geciken işler (7 gün) */
    upcoming: d.tasks
      .filter((x) => x.status !== "DONE" && x.dueDate && Date.parse(x.dueDate) - t < 7 * DAY)
      .sort((a, b) => a.dueDate!.localeCompare(b.dueDate!))
      .slice(0, 6),
  };
}

export async function getFeed() {
  const d = await load();
  return { now: d.now, users: d.users, projects: d.projects, reports: d.reports, viewer: d.viewer };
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

/** Sohbet: konuşmalar + mesajlar. */
export async function getChat() {
  const d = await load();
  const viewer = d.viewer;
  return { now: d.now, viewer, users: d.users, threads: d.threads, messages: d.messages, presence: d.presence };
}

/** Canlı takip: kim hangi ekranda + son hareketler + bugünkü çizelge. */
export async function getLive() {
  await requireRole("OWNER", "MANAGER");
  const d = await load();
  const viewer = d.viewer;
  return { now: d.now, viewer, users: d.users, presence: d.presence, activity: d.activity, schedule: d.schedule, projects: d.projects };
}

/** Çizelge: bugünün zaman blokları. */
export async function getSchedule() {
  const d = await load();
  const viewer = d.viewer;
  return { now: d.now, viewer, users: d.users.filter((u) => u.branchId === "nev"), schedule: d.schedule, projects: d.projects, tasks: d.tasks };
}

/** Dosyalar: proje klasörleri ve içerikleri. */
export async function getFiles() {
  const d = await load();
  return {
    now: d.now,
    users: d.users,
    projects: d.projects,
    files: d.files,
    /** Ayarlardaki depolama kotası (örnek) */
    quota: 20 * 1024 ** 3,
  };
}

/** Mola odası: skorlar ve odadaki kişiler. */
export async function getMola() {
  const d = await load();
  const viewer = d.viewer;
  return { now: d.now, viewer, users: d.users, scores: d.scores, presence: d.presence };
}

/** Hızlı onay: patronun/müdürün onayını bekleyen raporlar (eskiden yeniye). */
export async function getReview() {
  await requireRole("OWNER", "MANAGER");
  const d = await load();
  const viewer = d.viewer;
  return {
    now: d.now,
    viewer,
    users: d.users,
    projects: d.projects,
    reports: d.reports.filter((r) => r.status === "SUBMITTED" && r.userId !== viewer.id).reverse(),
  };
}

function startOfDay(iso: string) {
  return new Date(iso).setHours(0, 0, 0, 0);
}

/** Ekip: herkesin son 12 haftalık izi ve serisi. */
export async function getTeam() {
  const d = await load();
  const sod = startOfDay(d.now);
  const team = d.users.filter((u) => u.branchId === "nev");
  return {
    now: d.now,
    presence: d.presence,
    members: team.map((u) => {
      const h = heatFor(u.id, sod);
      return { user: u, days: h.days.slice(-84), streak: h.streak, total: h.total };
    }),
  };
}

/** Kişi profili: iz haritası, verimli saatler, son raporlar ve görevler. */
export async function getMember(id: string) {
  const d = await load();
  const user = d.users.find((u) => u.id === id);
  if (!user) return null;
  const heat = heatFor(user.id, startOfDay(d.now));
  return {
    now: d.now,
    user,
    users: d.users,
    projects: d.projects.filter((p) => p.memberIds.includes(id)),
    heat,
    presence: d.presence.find((p) => p.userId === id),
    reports: d.reports.filter((r) => r.userId === id).slice(0, 5),
    tasks: d.tasks.filter((t) => t.assigneeId === id),
  };
}

export type ReviewData = Awaited<ReturnType<typeof getReview>>;
export type TeamData = Awaited<ReturnType<typeof getTeam>>;
export type MemberData = NonNullable<Awaited<ReturnType<typeof getMember>>>;
export type ChatData = Awaited<ReturnType<typeof getChat>>;
export type LiveData = Awaited<ReturnType<typeof getLive>>;
export type ScheduleData = Awaited<ReturnType<typeof getSchedule>>;
export type FilesData = Awaited<ReturnType<typeof getFiles>>;
export type MolaData = Awaited<ReturnType<typeof getMola>>;
export type DashboardData = Awaited<ReturnType<typeof getDashboard>>;
export type FeedData = Awaited<ReturnType<typeof getFeed>>;
export type ProjectsData = Awaited<ReturnType<typeof getProjects>>;
export type ProjectData = NonNullable<Awaited<ReturnType<typeof getProject>>>;
export type BoardData = Awaited<ReturnType<typeof getBoard>>;
export type ShellData = Awaited<ReturnType<typeof getShellData>>;
