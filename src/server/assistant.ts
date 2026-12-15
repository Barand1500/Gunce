/**
 * Günce Asistanı — kural tabanlı içgörü motoru.
 * Harici API kullanmaz; yalnızca mevcut veriye bakarak kısa, eyleme dönük cümleler üretir.
 * Saf fonksiyondur: veritabanına geçildiğinde de aynen kullanılır.
 */
import { projectProgress } from "@/features/projects/progress";
import type { DailyReport, Insight, Project, Task, User } from "./types";

const DAY = 86_400_000;

function joinNames(names: string[]) {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} ve ${names.at(-1)}`;
}

const firstName = (u: User) => u.name.split(" ")[0];

export function computeInsights(input: {
  now: Date;
  team: User[];
  projects: Project[];
  tasks: Task[];
  /** Projelerin tüm görevleri (aşama durumları görevlerden hesaplanır); yoksa tasks */
  projectTasks?: Task[];
  reports: DailyReport[];
}): Insight[] {
  const { now, team, projects, tasks, reports } = input;
  const projectTasks = input.projectTasks ?? tasks;
  const t = now.getTime();
  const sod = new Date(now).setHours(0, 0, 0, 0);
  const out: Insight[] = [];

  // 1) Bugün rapor girmeyenler
  const reportedToday = new Set(reports.filter((r) => Date.parse(r.createdAt) >= sod).map((r) => r.userId));
  const missing = team.filter((u) => !reportedToday.has(u.id));
  if (missing.length && missing.length < team.length) {
    out.push({
      id: "missing",
      tone: "warning",
      icon: "user-x",
      text: `${joinNames(missing.map(firstName))} bugün henüz rapor girmedi.`,
      href: "/akis",
    });
  }

  // 2) Geciken görevler
  const overdue = tasks.filter((x) => x.status !== "DONE" && x.dueDate && Date.parse(x.dueDate) < t);
  if (overdue.length) {
    out.push({
      id: "overdue",
      tone: "warning",
      icon: "alarm",
      text:
        overdue.length === 1
          ? `“${overdue[0].title}” görevi gecikti.`
          : `${overdue.length} görev teslim tarihini geçti.`,
      href: "/gorevler",
    });
  }

  // 3) Uzun süredir güncellenmeyen projeler
  for (const p of projects) {
    if (p.status !== "ACTIVE") continue;
    const idle = Math.floor((t - Date.parse(p.updatedAt)) / DAY);
    if (idle >= 5) {
      out.push({
        id: `idle-${p.id}`,
        tone: "warning",
        icon: "pause",
        text: `${p.name} ${idle} gündür güncellenmedi.`,
        href: `/projeler/${p.id}`,
      });
    }
  }

  // 4) Haftanın yıldızı — son 7 günde en çok görev kapatan
  const done = new Map<string, number>();
  for (const x of tasks) {
    if (x.status === "DONE" && x.doneAt && t - Date.parse(x.doneAt) < 7 * DAY) {
      done.set(x.assigneeId, (done.get(x.assigneeId) ?? 0) + 1);
    }
  }
  const top = [...done.entries()].sort((a, b) => b[1] - a[1])[0];
  const topUser = top && team.find((u) => u.id === top[0]);
  if (topUser) {
    out.push({
      id: "top",
      tone: "positive",
      icon: "trophy",
      text: `Bu hafta en çok görev kapatan: ${topUser.name} (${top[1]}).`,
    });
  }

  // 5) Yaklaşan aşamalar (7 gün içinde)
  const upcoming = projects
    .filter((p) => p.status === "ACTIVE")
    .flatMap((p) =>
      projectProgress(p, projectTasks, now.toISOString())
        .milestones.filter((x) => !x.completed)
        .map(({ milestone: m }) => ({ p, m, left: (Date.parse(m.dueDate) - t) / DAY })),
    )
    .filter((x) => x.left >= 0 && x.left <= 7)
    .sort((a, b) => a.left - b.left)[0];
  if (upcoming) {
    const days = Math.ceil(upcoming.left);
    out.push({
      id: "milestone",
      tone: "info",
      icon: "flag",
      text: `${upcoming.p.name} · “${upcoming.m.title}” aşamasına ${days === 0 ? "bugün" : `${days} gün`} ${days === 0 ? "son gün" : "kaldı"}.`,
      href: `/projeler/${upcoming.p.id}`,
    });
  }

  // 6) İnceleme bekleyen işler
  const review = tasks.filter((x) => x.status === "REVIEW").length;
  if (review) {
    out.push({ id: "review", tone: "info", icon: "eye", text: `${review} görev onayını bekliyor.`, href: "/gorevler" });
  }

  // 7) Rapor oranı
  const rate = Math.round((reportedToday.size / Math.max(team.length, 1)) * 100);
  out.push({
    id: "rate",
    tone: rate >= 80 ? "positive" : "neutral",
    icon: "pulse",
    text: `Ekibin %${rate}'i bugünkü raporunu girdi.`,
  });

  return out;
}

/** Çalışan girişinde kısa kişisel karşılama. */
export function personalWelcome(user: User, tasks: Task[], now: Date) {
  const mine = tasks.filter((x) => x.assigneeId === user.id && x.status !== "DONE");
  const sod = new Date(now).setHours(0, 0, 0, 0);
  const dueToday = mine.filter((x) => x.dueDate && Date.parse(x.dueDate) < sod + DAY).length;
  if (!mine.length) return "Bugün açık görevin yok. Harika!";
  return dueToday
    ? `${mine.length} açık görevin var, ${dueToday} tanesinin teslimi bugün.`
    : `${mine.length} açık görevin var.`;
}
