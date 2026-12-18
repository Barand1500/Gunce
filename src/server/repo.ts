import "server-only";
import { io } from "next/cache";
import { computeInsights } from "./assistant";
import { isDemo } from "./auth/auth";
import { demo, demoExtraUsers } from "./auth/demo";
import { securityNotifications } from "./auth/security";
import { getCurrentUser, getSession, requireRole } from "./auth/session";
import { branches as mockBranches, buildMockData, mockDecisions } from "./mock/data";
import { getPayday, listEvents } from "@/features/calendar/server";
import { getHolidays } from "@/features/calendar/holiday-source";
import { activePeople, scopedExpenses, toView } from "@/features/expenses/server";
import { changedUnits as hbChangedUnits } from "@/features/handbook/markup";
import { canManage as hbCanManage, reportPeople as hbReportPeople } from "@/features/handbook/rules";
import {
  getStaleMonths as hbGetStaleMonths,
  getVersion as hbGetVersion,
  listPages as hbListPages,
  listSections as hbListSections,
  listSignatures as hbListSignatures,
  notify as hbNotify,
  readsOf as hbReadsOf,
  recentVersions as hbRecentVersions,
  writePage as hbWritePage,
} from "@/features/handbook/server";
import { agoMonths as hbAgoMonths, isStale as hbIsStale } from "@/features/handbook/types";
import { isMonth, localYmd, monthOf } from "@/features/expenses/types";
import { hoursFor } from "@/features/quiet/server";
import { heatFor } from "./mock/heat";
import { canManageProject } from "./auth/permissions";
import { withProgress } from "@/features/projects/progress";
import { waitingSummary } from "./waiting";
import { awayToday } from "@/features/leave/server";
import { likesOf, likesReceived, toggleLike } from "@/features/likes/server";
import { workloadOf } from "@/features/tasks/workload";
import {
  awayBetween,
  findLeave as findLeaveById,
  holidays as leaveHolidays,
  scopedLeaves,
  teamLeaves,
} from "@/features/leave/server";
import { canSeeLeave } from "@/features/leave/rules";
import { reviewDesk } from "@/features/review/server";
import { celebrationsOf, visibleShow, type ProfilePrefs } from "@/features/team/profile";
import { profilePrefs } from "@/features/team/server";
import { getModules } from "./modules";
import { branchOfProject, buildScope, notificationsFor, teamOf } from "./scope";
import type { Role, User } from "./types";

/**
 * Veri erişim katmanı — sayfalar veriyi YALNIZCA buradan alır.
 *
 * Kimlik gerçek: oturumdaki kişi (src/server/auth). İçerik şimdilik örnek veriden okunur;
 * sonraki aşamalarda her fonksiyonun içi Prisma sorgusuyla değişecek, imzalar aynı kalacak.
 * `await io()` → Next.js'e "bu veri her istekte taze okunur" der.
 *
 * Görünürlük: her fonksiyon veriyi oturumdaki kişinin rolüne göre SUNUCUDA süzer
 * (src/server/scope.ts). Tarayıcıya kişinin göremeyeceği veri hiç gönderilmez.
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
  // Bakış modu: özel yazışmalar (DM) bu oturuma hiç gönderilmez
  const session = await getSession();
  const scope = buildScope(viewer, { ...d, users }, { viewOnly: !!session?.impersonatedBy });
  // Telefon numaraları sayfalara gitmez (kişinin kendisininki hariç). Yalnızca Ekip ve profil,
  // kişinin vitrin ayarına göre geri koyar (bkz. withPhone) — getDashboard vb. herkese numara taşımasın.
  const phones = new Map(users.map((u) => [u.id, u.phone]));
  const open = users.map((u) => (u.id === viewer.id || !u.phone ? u : { ...u, phone: undefined }));
  return { ...d, users: open, phones, viewer, scope };
}

const DAY = 86_400_000;

/** Oturumdaki kullanıcı (yoksa giriş ekranına yönlendirir). */
export async function getViewer(): Promise<User> {
  await io();
  return getCurrentUser();
}

export async function getShellData() {
  const d = await load();
  const { viewer, scope } = d;
  const session = await getSession();
  // Bakış modu: patron bu kişinin gözünden bakıyor
  const impersonator = session?.impersonatedBy
    ? (d.users.find((u) => u.id === session.impersonatedBy) ?? { id: session.impersonatedBy, name: "Patron" })
    : null;
  const security = await securityNotifications(viewer.id);
  const notifications = [...security, ...notificationsFor(scope, d.notifications, d.now)];
  const sod = new Date(d.now).setHours(0, 0, 0, 0);
  const reportedToday = (id: string) => d.reports.some((r) => r.userId === id && Date.parse(r.createdAt) >= sod);
  return {
    now: d.now,
    viewer,
    /** Hatırlatma modalı için: bugün rapor girmeyen ekip üyeleri (yalnızca patron/müdür; müdüre kendi şubesi) */
    missingToday:
      scope.level === "self"
        ? []
        : d.users
            .filter((u) => scope.team.some((t) => t.id === u.id) && scope.people.has(u.id) && u.id !== viewer.id && !reportedToday(u.id))
            .map(({ id, name, title }) => ({ id, name, title })),
    viewerReportedToday: reportedToday(viewer.id),
    unread: notifications.filter((n) => !n.read).length,
    notifications,
    impersonator: impersonator ? { id: impersonator.id, name: impersonator.name, expiresAt: session!.expiresAt } : null,
    projects: scope.projects.filter((p) => p.status !== "DONE").map(({ id, name, color }) => ({ id, name, color })),
    /** Kişi rehberi: ad, unvan, avatar herkese açık */
    users: d.users.map(({ id, name, title, avatar, role }) => ({ id, name, title, avatar, role })),
    presence: scope.presence,
    /** Sohbette okunmamış mesaj sayısı (yalnızca üyesi olunan konuşmalar) */
    unreadChat: scope.messages.filter((m) => !m.readBy.includes(viewer.id)).length,
    /** "Günü kapat" taslağı, Güni ve kenar çubuğu için: kapsamdaki çizelge ve görevler */
    dayClose: { schedule: scope.schedule, tasks: scope.tasks },
  };
}

export async function getDashboard(opts: { branch?: string } = {}) {
  const d = await load();
  const { scope, viewer } = d;
  const now = new Date(d.now);
  const t = now.getTime();
  const sod = new Date(now).setHours(0, 0, 0, 0);
  const personal = scope.level === "self";
  const modules = await getModules();
  // Patron şube seçebilir (?sube=); seçmezse tüm şubeler. Müdür ve çalışan için şube sabit.
  const branchList = mockBranches.filter((b) => b.isActive).map(({ id, name }) => ({ id, name }));
  const branch = scope.level === "all" && branchList.some((b) => b.id === opts.branch) ? opts.branch! : null;
  // Patron: tüm şubelerin ekibi (ya da seçtiği şube) · müdür: kendi şubesi · çalışan: yalnızca kendisi
  const team = personal ? [viewer] : teamOf(scope.level, viewer, d.users, branch);
  const teamIds = new Set(team.map((u) => u.id));
  const inTeam = (ids: string[]) => ids.some((id) => teamIds.has(id));
  const projectsInView = branch
    ? scope.projects.filter((p) => branchOfProject(p, d.users) === branch)
    : scope.projects;
  const projectIdsInView = new Set(projectsInView.map((p) => p.id));
  const tasks = branch
    ? scope.tasks.filter((x) => projectIdsInView.has(x.projectId) || inTeam(x.assigneeIds ?? [x.assigneeId]))
    : scope.tasks;
  const reports = branch ? scope.reports.filter((r) => teamIds.has(r.userId)) : scope.reports;

  const todayReports = reports.filter((r) => Date.parse(r.createdAt) >= sod);
  const reportedIds = new Set(todayReports.map((r) => r.userId));

  const weekly = Array.from({ length: 7 }, (_, i) => {
    const start = sod - (6 - i) * DAY;
    const end = start + DAY;
    const inDay = (iso?: string) => !!iso && Date.parse(iso) >= start && Date.parse(iso) < end;
    return {
      date: new Date(start).toISOString(),
      reports: reports.filter((r) => inDay(r.createdAt)).length,
      tasksDone: tasks.filter((x) => inDay(x.doneAt)).length,
    };
  });

  // Bugün izinde olanlar (onaylı; kapsamındaki kişiler, seçili şube): rapor beklenmez, asistan sormaz
  const away = modules.izinler
    ? (await awayToday({ id: viewer.id, role: viewer.role, branchId: viewer.branchId }, localYmd(now)))
        .filter((a) => a.userId !== viewer.id && (personal || teamIds.has(a.userId)))
        .map((a) => ({ userId: a.userId, part: a.part }))
    : [];
  const awayIds = new Set(away.map((a) => a.userId));

  // Bugünün kutlamaları: kişinin ekibi (çalışana kendi şubesi) + kendisi; yalnızca kişi açtıysa
  const celebrants = [viewer, ...(personal ? scope.team : team).filter((u) => u.id !== viewer.id)];
  const celebPrefs = await profilePrefs(celebrants.map((u) => u.id));
  const celebrations = celebrants.flatMap((u) => {
    const p = celebPrefs.get(u.id)!;
    return celebrationsOf({ birthday: p.birthday, joinedAt: d.joined[u.id], show: p.show }, d.now, 0).map((c) => ({
      userId: u.id,
      name: u.name,
      kind: c.kind,
      years: c.years,
    }));
  });

  const open = tasks.filter((x) => x.status !== "DONE");
  const active = projectsInView
    .filter((p) => p.status === "ACTIVE")
    .map((p) => withProgress(p, scope.tasksOfProject(p.id), d.now));

  return {
    /** company: patron · branch: şube müdürü · personal: çalışan ("Bugünüm") */
    mode: (scope.level === "all" ? "company" : scope.level === "branch" ? "branch" : "personal") as
      "company" | "branch" | "personal",
    now: d.now,
    viewer,
    users: d.users,
    stats: {
      // Yalnızca ekipteki kişiler sayılır (patronun kendi raporu "5/7"yi bozmasın)
      reportedToday: team.filter((u) => reportedIds.has(u.id)).length,
      teamSize: team.length,
      openTasks: open.length,
      byStatus: {
        TODO: open.filter((x) => x.status === "TODO").length,
        IN_PROGRESS: open.filter((x) => x.status === "IN_PROGRESS").length,
        REVIEW: open.filter((x) => x.status === "REVIEW").length,
      },
      overdue: open.filter((x) => x.dueDate && Date.parse(x.dueDate) < t).length,
      doneThisWeek: tasks.filter((x) => x.doneAt && t - Date.parse(x.doneAt) < 7 * DAY).length,
      activeProjects: active.length,
    },
    today: personal
      ? []
      : team.map((u) => ({ user: u, reportedAt: todayReports.find((x) => x.userId === u.id)?.createdAt ?? null })),
    weekly,
    // Asistan notları ekip geneli: çalışana gönderilmez
    // Panelde "Seni bekleyenler" satırı ve Bugünkü rapor kartıyla tekrar eden notlar (rapor oranı,
    // incelemedeki görevler) asistandan çıkar
    insights: personal
      ? []
      : computeInsights({
          now,
          team: team.filter((u) => !awayIds.has(u.id)),
          projects: projectsInView.map((p) => withProgress(p, scope.tasksOfProject(p.id), d.now)),
          tasks,
          projectTasks: projectsInView.flatMap((p) => scope.tasksOfProject(p.id)),
          reports,
        }).filter((x) => x.id !== "rate" && x.id !== "review"),
    projects: active,
    latestReports: personal ? scope.feed.slice(0, 5) : reports.slice(0, 5),
    /** Hızlı onayda bekleyen rapor sayısı (yalnızca patron/müdür, kendi kapsamı) */
    pendingReview: personal ? 0 : reports.filter((r) => r.status === "SUBMITTED" && r.userId !== viewer.id).length,
    /** Seni bekleyenler: onay, imza, düzeltme… (bkz. src/server/waiting.ts) */
    waiting: await waitingSummary({ viewer, scope, modules, now: d.now }),
    /** Bugün izinde olanlar (onaylı; kapsamındaki kişiler, seçili şube) */
    away,
    /** Bugünün doğum günleri ve Günce yıldönümleri (yalnızca kişinin açtıkları) */
    celebrations,
    /** Patron için şube seçimi */
    branches: scope.level === "all" ? branchList : [],
    branch,
    /** Yaklaşan / geciken işler (7 gün) */
    upcoming: open
      .filter((x) => x.dueDate && Date.parse(x.dueDate) - t < 7 * DAY)
      .sort((a, b) => a.dueDate!.localeCompare(b.dueDate!))
      .slice(0, 6),
    /** Çalışanın kendi günü ("Bugünüm") */
    me: personal
      ? {
          reportToday: todayReports.find((r) => r.userId === viewer.id) ?? null,
          streak: heatFor(viewer.id, sod).streak,
          myTasks: open
            .slice()
            .sort((a, b) => (a.dueDate ?? "9").localeCompare(b.dueDate ?? "9"))
            .slice(0, 6),
          schedule: scope.schedule.filter((b) => b.userId === viewer.id).sort((a, b) => a.start.localeCompare(b.start)),
        }
      : null,
  };
}

/** Ortak akış: patron hepsi, müdür şubesi, çalışan şubesinin akışı (başkasının onay durumu gizli). */
export async function getFeed() {
  const d = await load();
  const { scope } = d;
  const likes = await likesOf(scope.feed, d.users);
  return {
    now: d.now,
    users: d.users,
    // Akıştaki etiketler için yalnızca görülebilen projeler
    projects: scope.projects,
    // Beğeniler sunucudan: sayı = beğenen sayısı (örnek verideki rastgele "reactions" yerine)
    reports: scope.feed.map((r) => {
      const likedBy = likes.get(r.id) ?? [];
      return { ...r, likedBy, reactions: likedBy.length };
    }),
    /** Yan paneldeki ekip: patron tüm şubeler · müdür ve çalışan kendi şubesi */
    team: scope.team.map((u) => u.id),
    viewer: d.viewer,
  };
}

export async function getProjects() {
  const d = await load();
  const { scope } = d;
  return {
    now: d.now,
    users: d.users,
    /** Yeni proje oluşturabilir mi (patron / müdür) */
    canCreate: d.viewer.role !== "EMPLOYEE",
    projects: scope.projects.map((p) => withProgress(p, scope.tasksOfProject(p.id), d.now)),
    /** Görünen projelerin tüm görevleri: kartlardaki yüzde, istemcide yapılan değişikliklerle canlı hesaplanır */
    tasks: scope.projects.flatMap((p) => scope.tasksOfProject(p.id)),
  };
}

/** Proje sayfası — görülemeyen proje "yok" sayılır (varlığı da sızmasın). */
export async function getProject(id: string) {
  const d = await load();
  const { scope } = d;
  const project = scope.projects.find((p) => p.id === id);
  if (!project) return null;
  return {
    now: d.now,
    users: d.users,
    project,
    /** Aşama ekleme/sıralama/tamamlama: patron, şubesinin müdürü (sunucuda karar verilir) */
    canManage: canManageProject(d.viewer, project, branchOfProject(project, d.users)),
    // Çalışan: projesinin tüm görevlerini görür (salt okunur), düzenlemeyi yalnızca kendi görevinde yapar
    tasks: scope.tasksOfProject(id),
    reports: scope.feed.filter((r) => r.projectIds.includes(id)).slice(0, 12),
    /** Karar defteri: bu projeye mühürlenmiş kararlar (proje görülebiliyorsa) */
    decisions: mockDecisions(new Date(d.now)).filter((x) => x.projectId === id),
    /** Görev atarken kişilerin açık iş yükü: yalnızca patron/müdür, yalnızca kapsamındaki kişiler */
    load:
      scope.level === "self"
        ? undefined
        : Object.fromEntries(Object.entries(workloadOf(scope.tasks, d.now)).filter(([uid]) => scope.people.has(uid))),
  };
}

export async function getBoard() {
  const d = await load();
  const { scope } = d;
  return { now: d.now, users: d.users, projects: scope.projects, tasks: scope.tasks };
}

/** Sohbet: yalnızca üyesi olunan konuşmalar ve mesajları. */
export async function getChat() {
  const d = await load();
  const { scope, viewer } = d;
  return {
    now: d.now,
    viewer,
    users: d.users,
    threads: scope.threads,
    messages: scope.messages,
    presence: scope.presence,
    /** Sessiz saatler: herkesin mesai saatleri */
    hours: hoursFor(d.users.map((u) => u.id)),
    /** Karar mühürlerken seçilebilecek projeler (yalnızca görülebilenler) */
    projects: scope.projects.map((p) => ({ id: p.id, name: p.name, color: p.color, customColor: p.customColor })),
    /** Görülebilen konuşmalardaki mühürlü kararlar */
    decisions: mockDecisions(new Date(d.now)).filter((x) => x.threadId && scope.threads.some((t) => t.id === x.threadId)),
  };
}

/** Canlı takip: kim hangi ekranda + son hareketler + bugünkü çizelge. */
export async function getLive() {
  await requireRole("OWNER", "MANAGER");
  const d = await load();
  const { scope, viewer } = d;
  const inScope = (id: string) => scope.people.has(id);
  return {
    now: d.now,
    viewer,
    users: d.users.filter((u) => inScope(u.id)),
    presence: d.presence.filter((p) => inScope(p.userId)),
    activity: d.activity.filter((a) => inScope(a.userId)),
    /** Ekip kartları ve çizelge: patron tüm şubeler · müdür kendi şubesi */
    team: scope.team.filter((u) => inScope(u.id)).map((u) => u.id),
    schedule: scope.schedule,
    projects: scope.projects,
  };
}

/** Çizelge: bugünün zaman blokları (çalışan yalnızca kendini görür). */
export async function getSchedule() {
  const d = await load();
  const { scope, viewer } = d;
  return {
    now: d.now,
    viewer,
    users: scope.scheduleUsers,
    schedule: scope.schedule,
    projects: scope.projects,
    tasks: scope.tasks,
  };
}

/** Dosyalar: görülebilen projelerin klasörleri, kişinin kendi yüklemeleri. */
export async function getFiles() {
  const d = await load();
  const { scope } = d;
  return {
    now: d.now,
    users: d.users,
    projects: scope.projects,
    files: scope.files,
    /** Ayarlardaki depolama kotası (örnek) */
    quota: 20 * 1024 ** 3,
  };
}

/** Mola odası: skorlar ve odadaki kişiler. */
export async function getMola() {
  const d = await load();
  const { scope, viewer } = d;
  return { now: d.now, viewer, users: d.users, scores: d.scores, presence: scope.presence };
}

/** Hızlı onay: patronun/müdürün onayını bekleyen raporlar (eskiden yeniye; müdüre kendi şubesi). */
export async function getReview() {
  await requireRole("OWNER", "MANAGER");
  const d = await load();
  const { scope, viewer } = d;
  return {
    now: d.now,
    viewer,
    users: d.users,
    projects: scope.projects,
    reports: scope.reports.filter((r) => r.status === "SUBMITTED" && r.userId !== viewer.id).reverse(),
    /** Onay masası: görev teslimleri, cepten harcamalar, izin dilekçeleri (bkz. features/review/server.ts) */
    ...(await reviewDesk(viewer, scope, await getModules())),
  };
}

/**
 * İzinler: kişinin dilekçeleri, karar bekleyenler, gün kumbaraları ve "kim yok" (sunucuda süzülür:
 * çalışana başkasının izin türü ya da notu gitmez).
 */
/**
 * Kendi sunucu dosyası olan sayfalar için ortak bağlam (Hedefler, Anketler): bakan, kapsamı, kişiler, an.
 * Telefonlar load() içinde zaten süzülmüş gelir.
 */
export async function pageContext() {
  const d = await load();
  return { viewer: d.viewer, scope: d.scope, users: d.users, now: d.now };
}
export type PageContext = Awaited<ReturnType<typeof pageContext>>;

export async function getLeaves(openId?: string) {
  const d = await load();
  const { viewer, scope } = d;
  const today = localYmd(new Date(d.now));
  const year = Number(today.slice(0, 4));
  const [s, hol, team, linked] = await Promise.all([
    scopedLeaves(viewer, year),
    leaveHolidays(),
    teamLeaves(viewer),
    openId && openId.length <= 64 ? findLeaveById(openId) : null,
  ]);
  const byId = new Map(d.users.map((u) => [u.id, u]));
  const people = s.people;
  return {
    now: d.now,
    today,
    year,
    viewer: { id: viewer.id, name: viewer.name, role: viewer.role, branchId: viewer.branchId },
    viewOnly: scope.viewOnly,
    holidays: hol,
    people: s.people.map((p) => {
      const u = byId.get(p.id);
      return { id: p.id, name: p.name, role: p.role, branchId: p.branchId, title: u?.title ?? "", avatar: u?.avatar };
    }),
    leaves: s.leaves,
    pending: s.pending,
    /** Ekibin izinleri: ilk sayfa (gerisi loadTeamLeaves ile, aranarak) */
    team,
    /** Bildirimden gelinen dilekçe (kendisi ya da karar bekleyenlerden değilse; görebiliyorsa) */
    linked:
      linked && !s.leaves.some((l) => l.id === linked.id) && canSeeLeave(linked, viewer, people)
        ? {
            ...linked,
            who: byId.get(linked.userId)?.name ?? "",
            decider: linked.decidedById && linked.decidedById !== linked.userId ? byId.get(linked.decidedById)?.name : undefined,
          }
        : null,
    piggies: s.piggies,
    away: s.away,
    /** Dilekçede hitap: bakanın dilekçesine karar verecek kişi (şube müdürü, yoksa patron) */
    approverName: s.approverName,
    /** Karar verenlerin adları (başka şubeden patron olabilir) */
    names: Object.fromEntries(
      [...new Set(s.leaves.flatMap((l) => (l.decidedById ? [l.decidedById] : [])))].map((id) => [id, byId.get(id)?.name ?? ""]),
    ) as Record<string, string>,
  };
}

export type LeavesData = Awaited<ReturnType<typeof getLeaves>>;

function startOfDay(iso: string) {
  return new Date(iso).setHours(0, 0, 0, 0);
}

/** Telefon yalnızca paylaşıldıysa (ya da tam görünümde) geri konur; aksi halde tarayıcıya gitmez */
const withPhone = <U extends User>(u: U, keep: boolean, phones: Map<string, string | undefined>): U =>
  keep ? { ...u, phone: phones.get(u.id) } : { ...u, phone: undefined };

/**
 * Ekip: kişi rehberi. Kapsamdaki kişiler (kendisi; patrona herkes; müdüre şubesi) tam görünür.
 * Çalışan, arkadaşının yalnızca onun paylaştığını alır (profil vitrini, bkz. features/team/profile.ts):
 * izini paylaşmayanın iz verisi, telefonunu paylaşmayanın numarası hiç gönderilmez.
 */
export async function getTeam() {
  const d = await load();
  const { scope } = d;
  const sod = startOfDay(d.now);
  // Kişi rehberi şirketin tamamı (ad, unvan, avatar herkese açık); kendi şubesi önce.
  const team = [...d.users].sort(
    (a, b) => Number(b.branchId === d.viewer.branchId) - Number(a.branchId === d.viewer.branchId),
  );
  const prefs = await profilePrefs(team.map((u) => u.id));
  // Aldığı beğeni: Akış'ta herkesin gördüğü kalplerin toplamı (zaten açık bilgi; vitrin ayarına bağlı değil)
  const liked = await likesReceived(d.reports, d.users);
  return {
    now: d.now,
    presence: scope.presence,
    /** Ekip geneli istatistikler (bu ay iz, en uzun seri) gösterilsin mi */
    teamStats: scope.level !== "self",
    members: team.map((u) => {
      const full = scope.canSeeUserStats(u.id);
      const p = prefs.get(u.id)!;
      const show = visibleShow(full, p);
      const base = {
        user: withPhone(u, show.phone, d.phones),
        bio: p.bio,
        /** "Bana sorabilirsin": herkese açık, Ekip aramasına girer */
        tags: p.tags,
        /** Yaklaşan doğum günü / yıldönümü (7 gün) — yalnızca kişi açtıysa, tarih değil gün farkı gider */
        celebrations: celebrationsOf({ birthday: p.birthday, joinedAt: d.joined[u.id], show: p.show }, d.now),
        full,
        likes: liked.get(u.id) ?? 0,
      };
      if (!show.iz) return { ...base, stats: false as boolean, days: [], streak: 0, total: 0 };
      const h = heatFor(u.id, sod);
      return { ...base, stats: true as boolean, days: h.days.slice(-84), streak: h.streak, total: h.total };
    }),
  };
}

/**
 * Kişi profili: iz haritası, verimli saatler, son raporlar ve görevler.
 * Kapsam dışındaysa (çalışan arkadaşının profilinde) yalnızca kimlik + kişinin paylaştıkları gönderilir;
 * verimli saatler, raporlar ve görevler hiçbir zaman arkadaşa gitmez.
 */
export async function getMember(id: string) {
  const d = await load();
  const { scope } = d;
  const user = d.users.find((u) => u.id === id);
  if (!user) return null;
  const limited = !scope.canSeeUserStats(id);
  const prefs = (await profilePrefs([id])).get(id)!;
  const show = visibleShow(!limited, prefs);
  const heat = heatFor(user.id, startOfDay(d.now));
  const likes = (await likesReceived(d.reports.filter((r) => r.userId === id), d.users)).get(id) ?? 0;
  // Devir (ekipten çıkarırken): yalnızca onu yönetebilen bakana — kapsamındaki kişiler ve açık iş yükleri
  const manages =
    d.viewer.id !== id && (d.viewer.role === "OWNER" || (d.viewer.role === "MANAGER" && user.role === "EMPLOYEE"));
  const wl = manages ? workloadOf(scope.tasks, d.now) : {};
  const branchName = new Map(mockBranches.map((b) => [b.id, b.name]));
  const handover = manages
    ? [d.viewer, ...scope.team.filter((u) => u.id !== d.viewer.id)]
        .filter((u) => u.id !== id)
        .map((u) => ({
          id: u.id,
          name: u.name,
          avatar: u.avatar,
          title: u.title,
          role: u.role,
          branchId: u.branchId,
          branch: branchName.get(u.branchId) ?? "",
          load: wl[u.id] ?? { open: 0, overdue: 0 },
        }))
    : null;
  return {
    /** Ekipten çıkarırken işleri devralabilecekler (yalnızca yöneten bakana; değilse null) */
    handover,
    now: d.now,
    /** Raporlarına gelen toplam beğeni (Akış'ta herkesin gördüğü kalplerin toplamı) */
    likes,
    user: withPhone(user, show.phone, d.phones),
    // Kişi formundaki "bu e-posta alınmış" denetimi için; kimsenin numarası gerekmez
    users: d.users,
    /** Tam profil görülmüyor (çalışan arkadaşının profilinde): performans bilgisi yok, yalnızca paylaşılanlar */
    limited,
    /** Bu bakana açık bölümler */
    show,
    bio: prefs.bio,
    tags: prefs.tags,
    /** Yaklaşan kutlamalar (yalnızca kişi açtıysa; patron ve müdür için de) */
    celebrations: celebrationsOf({ birthday: prefs.birthday, joinedAt: d.joined[id], show: prefs.show }, d.now),
    /** Kendi profilinde: düzenlenecek tercihler (başkasınınki asla gelmez) */
    prefs: user.id === d.viewer.id ? prefs : (null as ProfilePrefs | null),
    // Ortak projeler: yalnızca bakanın da görebildikleri
    projects: show.projects ? scope.projects.filter((p) => p.memberIds.includes(id)) : [],
    heat: !limited
      ? heat
      : show.iz
        ? { ...heat, hours: [] }
        : { ...heat, days: [], hours: [], streak: 0, longest: 0, total: 0, active: 0 },
    presence: scope.presence.find((p) => p.userId === id),
    reports: limited ? [] : scope.reports.filter((r) => r.userId === id).slice(0, 5),
    tasks: limited ? [] : scope.tasks.filter((t) => t.assigneeId === id || t.assigneeIds?.includes(id)),
  };
}

/**
 * Rapor beğenisini aç/kapat. Rapor bakanın akışında olmalı (görmediği raporu beğenemez);
 * kendi raporu beğenilemez. Güncel beğenen listesini döndürür.
 */
export async function likeReport(
  reportId: string,
): Promise<{ ok: true; likedBy: string[] } | { ok: false; error: string }> {
  const d = await load();
  const r = d.scope.feed.find((x) => x.id === reportId);
  if (!r) return { ok: false, error: "Rapor bulunamadı" };
  if (r.userId === d.viewer.id) return { ok: false, error: "Kendi raporunu beğenemezsin" };
  return { ok: true, likedBy: await toggleLike(r, d.viewer.id, d.users) };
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

/**
 * Takvim: kişinin görebildiği kayıtlar (kendi notları, şirket etkinlikleri, davet edildiği toplantılar)
 * ve kendiliğinden gelenlerin ham verisi (kendi görev teslimleri, projelerinin aşamaları, bugünkü toplantı
 * blokları, maaş günü ayarı). Başkasının kişisel notu buraya hiç girmez (bkz. features/calendar/server.ts).
 */
export async function getCalendar() {
  const d = await load();
  const { scope, viewer } = d;
  const viewOnly = scope.viewOnly;
  const [events, payday, holidays] = await Promise.all([listEvents(viewer, { viewOnly }), getPayday(), getHolidays(d.now)]);
  const mine = (t: { assigneeId: string; assigneeIds?: string[] }) => t.assigneeId === viewer.id || !!t.assigneeIds?.includes(viewer.id);
  const myProjects = scope.projects.filter((p) => p.status !== "DONE" && (p.memberIds.includes(viewer.id) || scope.level !== "self"));
  return {
    now: d.now,
    viewer: { id: viewer.id, name: viewer.name, role: viewer.role, branchId: viewer.branchId },
    viewOnly,
    level: scope.level,
    /** Kişi seçici ve "kim ekledi" için rehber (herkese açık bilgiler) */
    people: d.users.map(({ id, name, title, avatar, role, branchId }) => ({ id, name, title, avatar, role, branchId })),
    branches: mockBranches.filter((b) => b.isActive).map(({ id, name }) => ({ id, name })),
    events,
    tasks: scope.tasks
      // Bitmiş görevler takvimi kalabalıklaştırmasın: yalnızca açık teslimler
      .filter((t) => t.dueDate && mine(t) && t.status !== "DONE")
      .map(({ id, title, dueDate, status, projectId }) => ({ id, title, dueDate: dueDate!, done: status === "DONE", projectId })),
    milestones: myProjects.flatMap((p) =>
      p.milestones
        .filter((m) => m.dueDate)
        .map((m) => ({ id: m.id, title: m.title, dueDate: m.dueDate, done: !!m.doneAt, projectId: p.id, projectName: p.name, color: p.customColor || `var(--chart-${p.color})` })),
    ),
    /** Bugünün çizelgesindeki kendi toplantıların */
    meetingsToday: scope.schedule
      .filter((b) => b.userId === viewer.id && b.kind === "MEETING")
      .map(({ id, title, start, end }) => ({ id, title, start, end })),
    payday,
    /** Resmî tatiller (ücretsiz kaynak + elle doğrulanmış yıllar; bkz. features/calendar/holiday-source.ts) */
    holidays,
    /**
     * Kim yok (İzinler modülü): onaylı izinler yalnızca "izinde" olarak (tür ve not asla gelmez);
     * karar verebilene bekleyenler de soluk. Bugünden 3 ay geri, 12 ay ileri.
     */
    away: (await getModules()).izinler
      ? await awayBetween(
          viewer,
          localYmd(new Date(Date.parse(d.now) - 92 * DAY)),
          localYmd(new Date(Date.parse(d.now) + 366 * DAY)),
        )
      : [],
  };
}

export type CalendarData = Awaited<ReturnType<typeof getCalendar>>;

/**
 * Harcamalar: seçilen ayın, kişinin görebildiği harcamaları (sunucuda süzülür; fiş görselleri gelmez,
 * yalnızca var/yok bilgisi), kartları, bekleyen masrafları ve ayın kapanış durumu.
 */
export async function getExpenses(month?: string) {
  const d = await load();
  const { viewer, scope } = d;
  const today = localYmd(new Date(d.now));
  const m = isMonth(month) && month <= monthOf(today) ? month : monthOf(today);
  const s = await scopedExpenses(viewer, m);
  return {
    now: d.now,
    today,
    viewer: { id: viewer.id, name: viewer.name, role: viewer.role, branchId: viewer.branchId },
    viewOnly: scope.viewOnly,
    month: m,
    /** Ad rehberi (kayıtlardaki kişi adları için; ekip listesinde zaten herkese açık) */
    names: Object.fromEntries(s.people.map((p) => [p.id, p.name])),
    /** Kişi filtresi ve kart sahibi seçimi: yalnızca görebildiği kişiler */
    people: s.filterPeople.map(({ id, name, branchId }) => ({ id, name, branchId })),
    branches: mockBranches.filter((b) => b.isActive).map(({ id, name }) => ({ id, name })),
    cards: s.cards,
    cardSpent: s.cardSpent,
    expenses: s.expenses.map(toView),
    queue: s.queue.map(toView),
    close: s.close,
    closedMonths: s.closedMonths,
    categories: s.categories,
  };
}

export type ExpensesData = Awaited<ReturnType<typeof getExpenses>>;

/**
 * El kitabı: bölümler, sayfalar (son hâlleri), kişinin okuma / imza durumu ve son okumasından beri değişen
 * birimler (fosfor). İmza raporu yalnızca patron ve müdüre (müdüre kendi şubesi). Tozlanan sayfaların
 * sorumlusuna, gözden geçirme dönemi başına bir kez hatırlatma gider.
 */
export async function getHandbook() {
  const d = await load();
  const { viewer, scope } = d;
  const [sections, pages, reads, signatures, staleMonths, recent, people] = await Promise.all([
    hbListSections(),
    hbListPages(),
    hbReadsOf(viewer.id),
    hbListSignatures(hbCanManage(viewer) ? {} : { userId: viewer.id }),
    hbGetStaleMonths(),
    hbRecentVersions(10),
    activePeople(),
  ]);
  const secOrder = new Map(sections.map((s) => [s.id, s.order]));
  const sorted = pages
    .filter((p) => secOrder.has(p.sectionId))
    .sort((a, b) => secOrder.get(a.sectionId)! - secOrder.get(b.sectionId)! || a.order - b.order);

  // Tozlanma hatırlatması (sorumluya, dönem başına bir kez)
  for (const p of sorted) {
    if (p.ownerId && !p.staleNotifiedAt && hbIsStale(p.reviewedAt, staleMonths, d.now)) {
      p.staleNotifiedAt = new Date(d.now).toISOString();
      await hbWritePage(p);
      await hbNotify([p.ownerId], {
        title: `“${p.title}” tozlanıyor`,
        body: `${hbAgoMonths(p.reviewedAt, d.now)} gözden geçirildi. Hâlâ doğru mu? Bir bak, “Gözden geçirdim” de.`,
        href: `/el-kitabi?sayfa=${encodeURIComponent(p.id)}`,
      });
    }
  }

  const readOf = new Map(reads.map((r) => [r.pageId, r.version]));
  const views = await Promise.all(
    sorted.map(async (p) => {
      const readVersion = readOf.get(p.id) ?? 0;
      let fresh: { changed: number[]; removed: number; since: number } | undefined;
      if (readVersion > 0 && readVersion < p.version) {
        const old = await hbGetVersion(p.id, readVersion);
        if (old) fresh = { ...hbChangedUnits(old.body, p.body), since: readVersion };
      }
      const mine = signatures.filter((s) => s.pageId === p.id && s.userId === viewer.id);
      const refs = Object.fromEntries(
        Object.entries(p.refs).map(([id, r]) => {
          const member = !r.threadId || !r.memberIds || r.memberIds.includes(viewer.id);
          return [
            id,
            {
              authorId: r.authorId,
              decidedAt: r.decidedAt,
              href: r.threadId && member ? `/sohbet?k=${encodeURIComponent(r.threadId)}${r.messageId ? `&m=${encodeURIComponent(r.messageId)}` : ""}` : undefined,
              private: !!r.threadId && !member,
            },
          ];
        }),
      );
      const { staleNotifiedAt: _s, archived: _a, refs: _r, ...rest } = p;
      void _s;
      void _a;
      void _r;
      return {
        ...rest,
        refs,
        readVersion,
        fresh,
        signedAt: mine.find((s) => s.epoch === p.signEpoch)?.at,
        signedBefore: mine.some((s) => s.epoch < p.signEpoch),
        stale: hbIsStale(p.reviewedAt, staleMonths, d.now),
      };
    }),
  );

  const manage = hbCanManage(viewer) && !scope.viewOnly;
  const visible = hbReportPeople(viewer, people);
  const signReport = manage
    ? Object.fromEntries(
        sorted
          .filter((p) => p.required)
          .map((p) => [
            p.id,
            visible.map((x) => ({
              userId: x.id,
              at: signatures.find((s) => s.pageId === p.id && s.userId === x.id && s.epoch === p.signEpoch)?.at,
              before: signatures.some((s) => s.pageId === p.id && s.userId === x.id && s.epoch < p.signEpoch),
            })),
          ]),
      )
    : null;

  const live = new Set(sorted.map((p) => p.id));
  return {
    now: d.now,
    viewer: { id: viewer.id, name: viewer.name, role: viewer.role, branchId: viewer.branchId },
    viewOnly: scope.viewOnly,
    staleMonths,
    /** Kişi rehberi (ad, unvan, avatar herkese açık); sorumlu seçicide yalnızca etkin kişiler */
    people: d.users.map(({ id, name, title, avatar, role }) => ({ id, name, title, avatar, role, active: people.some((p) => p.id === id) })),
    sections,
    pages: views,
    recent: recent
      .filter((v) => live.has(v.pageId))
      .map(({ pageId, n, authorId, createdAt, note, kind, title }) => ({ pageId, n, authorId, createdAt, note, kind, title })),
    signReport,
  };
}

export type HandbookData = Awaited<ReturnType<typeof getHandbook>>;
export type HandbookPageView = HandbookData["pages"][number];

/**
 * Toplantı lobisi: bugünkü toplantıların, davetlileriyle (tek dokunuşla başlatılır).
 * Takvimde görülebilen toplantı davetleri + kişinin çizelgesindeki toplantı blokları. Bir bloğun
 * katılanları, aynı saatte aynı adlı toplantı bloğu olanlardır (yalnızca o toplantıdaki kişiler görünür).
 */
export async function getMeetAgenda() {
  const d = await load();
  const { viewer, scope } = d;
  const today = localYmd(new Date(d.now));
  const everyone = d.users.map((u) => u.id);
  const events = await listEvents(viewer, { viewOnly: scope.viewOnly });
  const fromCalendar = events
    .filter((e) => e.kind === "MEETING" && !e.allDay && localYmd(new Date(e.start)) === today)
    .map((e) => ({
      id: e.id,
      title: e.title,
      start: e.start,
      end: e.end ?? e.start,
      people:
        e.audience === "ALL"
          ? everyone
          : e.audience === "BRANCH"
            ? d.users.filter((u) => u.branchId === e.branchId).map((u) => u.id)
            : [e.createdById, ...(e.peopleIds ?? [])],
    }));
  const fromSchedule = d.schedule
    .filter((b) => b.userId === viewer.id && b.kind === "MEETING" && localYmd(new Date(b.start)) === today)
    .map((b) => ({
      id: b.id,
      title: b.title,
      start: b.start,
      end: b.end,
      people: d.schedule.filter((x) => x.kind === "MEETING" && x.title === b.title && x.start === b.start).map((x) => x.userId),
    }));
  const seen = new Set<string>();
  const meetings = [...fromCalendar, ...fromSchedule]
    .filter((m) => {
      const k = `${m.title}|${m.start}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .map((m) => ({ ...m, people: [...new Set(m.people)].filter((id) => everyone.includes(id)) }))
    .sort((a, b) => a.start.localeCompare(b.start));
  return { now: d.now, meetings };
}

export type MeetAgenda = Awaited<ReturnType<typeof getMeetAgenda>>;
