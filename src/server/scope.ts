import "server-only";
import type {
  ChatMessage,
  ChatThread,
  DailyReport,
  FileItem,
  Notification,
  Presence,
  Project,
  ScheduleBlock,
  Task,
  User,
} from "./types";
import { scopeLevel, type ScopeLevel } from "./auth/permissions";

/**
 * Görünürlük kapsamı — kim neyi görür (docs/02-roller-ve-yetkiler.md › Görünürlük).
 *
 * Sayfalara giden veri BURADA süzülür; arayüzde gizlemek yalnızca kolaylıktır.
 *  • Patron: her şey.
 *  • Şube müdürü: kendi şubesindeki kişiler, projeler, görevler, raporlar, çizelge, dosyalar
 *    + kişisel olarak üyesi/atananı olduğu her şey.
 *  • Çalışan: üyesi olduğu (ya da görevi bulunan) projeler; görev panosunda yalnızca kendi
 *    görevleri; kendi raporları ve çizelgesi. Ortak akışta şube arkadaşlarının raporlarını görür
 *    ama onay durumlarını görmez. Ekipte kişi rehberi var, başkasının performans izi yok.
 *
 * TODO(Aşama 3-4): aynı kurallar Prisma sorgularının `where` koşullarına taşınacak.
 */

type Data = {
  users: User[];
  projects: Project[];
  tasks: Task[];
  reports: DailyReport[];
  schedule: ScheduleBlock[];
  files: FileItem[];
  threads: ChatThread[];
  messages: ChatMessage[];
  presence: Presence[];
};

const assigned = (t: Task, id: string) => t.assigneeId === id || !!t.assigneeIds?.includes(id);

/** Projenin şubesi: açıkça yazılmışsa o, yoksa üyelerinin çoğunluğunun şubesi. */
export function branchOfProject(p: Project, users: User[]) {
  if (p.branchId) return p.branchId;
  const count = new Map<string, number>();
  for (const id of p.memberIds) {
    const b = users.find((u) => u.id === id)?.branchId;
    if (b) count.set(b, (count.get(b) ?? 0) + 1);
  }
  return [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
}

/**
 * "Ekip" — rapor yazan, panelde sayılan kişiler. Hiçbir şube adı koda gömülü değil:
 *  • Patron: tüm şubeler (ya da seçtiği şube); patronlar ekibe sayılmaz (kendine rapor vermez)
 *  • Müdür ve çalışan: kendi şubesi
 */
export function teamOf(level: ScopeLevel, viewer: User, users: User[], branch?: string | null): User[] {
  if (level === "all") return users.filter((u) => u.role !== "OWNER" && (!branch || u.branchId === branch));
  return users.filter((u) => u.branchId === viewer.branchId);
}

export type Scope = ReturnType<typeof buildScope>;

export function buildScope(viewer: User, d: Data, opts: { viewOnly?: boolean } = {}) {
  const level: ScopeLevel = scopeLevel(viewer);
  const me = viewer.id;

  /** Performans bilgisi (rapor, iz, görev) görülebilen kişiler */
  const people = new Set(
    level === "all"
      ? d.users.map((u) => u.id)
      : level === "branch"
        ? d.users.filter((u) => u.branchId === viewer.branchId).map((u) => u.id)
        : [me],
  );
  people.add(me);

  const projectIds = new Set(
    d.projects
      .filter((p) => {
        if (level === "all") return true;
        const mine = p.memberIds.includes(me) || d.tasks.some((t) => t.projectId === p.id && assigned(t, me));
        if (level === "branch") return mine || branchOfProject(p, d.users) === viewer.branchId;
        return mine;
      })
      .map((p) => p.id),
  );

  /** Görev panosu: patron hepsi · müdür şubesinin projeleri + şube kişilerinin işleri · çalışan yalnızca kendi işleri */
  const boardTask = (t: Task) => {
    if (level === "all") return true;
    if (assigned(t, me)) return true;
    if (level === "branch")
      return projectIds.has(t.projectId) || (t.assigneeIds ?? [t.assigneeId]).some((id) => people.has(id));
    return false;
  };

  /** Proje sayfasında: görebildiği projenin tüm görevleri (çalışan için salt okunur liste) */
  const projectTask = (t: Task) => projectIds.has(t.projectId) || boardTask(t);

  /** Ortak akış: patron hepsi · müdür şubesi · çalışan kendi şubesinin akışı */
  const feedPeople = new Set(
    level === "all" ? d.users.map((u) => u.id) : d.users.filter((u) => u.branchId === viewer.branchId).map((u) => u.id),
  );
  feedPeople.add(me);

  /** Akıştaki rapor: çalışan başkasının onay durumunu görmez, görmediği projelerin etiketi düşer */
  const feedReport = (r: DailyReport): DailyReport => {
    if (level !== "self" || r.userId === me) return r;
    return {
      ...r,
      status: "SUBMITTED",
      statusHidden: true,
      projectIds: r.projectIds.filter((id) => projectIds.has(id)),
    };
  };

  const visibleUserIdsForSchedule = level === "self" ? new Set([me]) : people;

  const chatThreads = d.threads.filter((t) => t.memberIds.includes(me) && !(opts.viewOnly && t.kind === "DM"));
  const chatThreadIds = new Set(chatThreads.map((t) => t.id));

  return {
    level,
    viewer,
    /** Bakış modu: patron bu kişinin gözünden bakıyor (özel yazışmalar gizli) */
    viewOnly: !!opts.viewOnly,
    /** Performans bilgisi görülebilen kişiler (rapor, iz, görev) */
    people,
    projectIds,
    canSeeUserStats: (id: string) => people.has(id),
    projects: d.projects.filter((p) => projectIds.has(p.id)),
    /** Görevler sayfası ve kabuk (Günü kapat, Güni, kenar çubuğu) */
    tasks: d.tasks.filter(boardTask),
    /** Proje sayfası için */
    tasksOfProject: (projectId: string) =>
      projectIds.has(projectId) ? d.tasks.filter((t) => t.projectId === projectId && projectTask(t)) : [],
    /** Performans/panel hesapları için raporlar (kendi + kapsamındakiler) */
    reports: d.reports.filter((r) => people.has(r.userId)),
    /** Ortak akış */
    feed: d.reports.filter((r) => feedPeople.has(r.userId)).map(feedReport),
    schedule: d.schedule.filter((b) => visibleUserIdsForSchedule.has(b.userId)),
    /** Ekip: patron tüm şubeler · müdür ve çalışan kendi şubesi (bkz. teamOf) */
    team: teamOf(level, viewer, d.users),
    /** Çizelge satırları: patron tüm şubelerin ekibi · müdür şubesi · çalışan yalnızca kendisi */
    scheduleUsers: level === "self" ? d.users.filter((u) => u.id === me) : teamOf(level, viewer, d.users),
    files: d.files.filter((f) => {
      if (level === "all" || f.userId === me) return true;
      if (f.projectId && projectIds.has(f.projectId)) return true;
      // Projesiz dosya (ör. projesiz rapor eki): yalnızca sahibi ve kapsamındaki yönetici
      return level === "branch" && !f.projectId && people.has(f.userId);
    }),
    /**
     * Sohbet: yalnızca üyesi olunan konuşmalar (patron dahil).
     * Bakış modunda (patron başkasının gözünden bakarken) kişinin ÖZEL yazışmaları (DM) hiç gönderilmez;
     * grup konuşmaları kalır.
     */
    threads: chatThreads,
    messages: d.messages.filter((m) => chatThreadIds.has(m.threadId)),
    /** Çalışan, başkasının hangi ekranda olduğunu görmez (Canlı takip yöneticiye özel); yalnızca durum ve Mola odası */
    presence:
      level === "self"
        ? d.presence.map((p) =>
            p.userId === me
              ? p
              : { ...p, screen: p.screen === "mola" ? ("mola" as const) : ("panel" as const), detail: "" },
          )
        : d.presence,
  };
}

/**
 * Bildirimler: örnek veride bildirimler patron/müdür içindir (ekip olayları).
 * Çalışana kendi verisinden türetilmiş kişisel bildirimler gösterilir.
 * TODO(Aşama 5): Notification tablosundan kişiye özel okunacak.
 */
export function notificationsFor(scope: Scope, all: Notification[], now: string): Notification[] {
  if (scope.level !== "self") return all;
  const me = scope.viewer.id;
  const t = Date.parse(now);
  const out: Notification[] = [];
  for (const r of scope.reports.filter((x) => x.userId === me).slice(0, 6)) {
    if (r.status === "APPROVED")
      out.push({
        id: `nr-${r.id}`,
        type: "APPROVED",
        title: "Raporun onaylandı",
        body: r.content.slice(0, 80),
        href: "/akis",
        createdAt: r.createdAt,
        read: t - Date.parse(r.createdAt) > 20 * 3_600_000,
      });
    if (r.status === "CHANGES_REQUESTED")
      out.push({
        id: `nc-${r.id}`,
        type: "CHANGES",
        title: "Raporuna düzeltme istendi",
        body: r.content.slice(0, 80),
        href: "/akis",
        createdAt: r.createdAt,
        read: false,
      });
    for (const c of r.comments.filter((c) => c.authorId !== me))
      out.push({
        id: `nm-${c.id}`,
        type: "COMMENT",
        title: "Raporuna yorum",
        body: c.body,
        href: "/akis",
        createdAt: c.createdAt,
        read: t - Date.parse(c.createdAt) > 6 * 3_600_000,
      });
  }
  for (const task of scope.tasks.filter((x) => x.status !== "DONE" && x.dueDate)) {
    const left = Date.parse(task.dueDate!) - t;
    if (left < 36 * 3_600_000)
      out.push({
        id: `nt-${task.id}`,
        type: "TASK",
        title: left < 0 ? "Görevin gecikti" : "Görevinin teslimi yaklaşıyor",
        body: `“${task.title}”`,
        href: "/gorevler",
        createdAt: new Date(Math.min(t, Date.parse(task.dueDate!)) - 3_600_000).toISOString(),
        read: false,
      });
  }
  return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 12);
}
