import type { DashboardData } from "@/server/repo";
import type { Thanks } from "@/features/thanks/data";
import type { User } from "@/server/types";

/**
 * Özet (Wrapped) verisi.
 * Şimdilik panel verisinden + deterministik sahte sayılardan türetilir.
 * TODO(Aşama 1): sunucuda dönem bazlı gerçek sorgularla hesaplanacak.
 */

export type RecapPeriod = "week" | "month" | "d30";

export const PERIODS: { id: RecapPeriod; label: string; noun: string }[] = [
  { id: "week", label: "Bu hafta", noun: "bu hafta" },
  { id: "month", label: "Bu ay", noun: "bu ay" },
  { id: "d30", label: "Son 30 gün", noun: "son 30 günde" },
];

export type Recap = {
  period: RecapPeriod;
  title: string;
  noun: string;
  tasksDone: number;
  tasksPrev: number;
  reports: number;
  onTimePct: number;
  busiest: { label: string; value: number; bars: { label: string; value: number }[] };
  mvp: { user: User; thanks: number; quote: string };
  project: { name: string; color: string; from: number; to: number };
  /** Şube başına: kişi, biten görev, yazılan rapor (her şirkette aynı ölçüler) */
  branches: { id: string; people: number; tasks: number; reports: number }[];
  streak: { user: User; days: number };
  emoji: { char: string; count: number; runnerUp: { char: string; count: number }[] };
  teamSize: number;
};

/** Görev ve raporları şubelere kişi sayısına göre dağıtır (gerçek sorgular gelene kadar) */
function byBranch(users: User[], tasks: number, reports: number) {
  const people = new Map<string, number>();
  for (const u of users) if (u.branchId) people.set(u.branchId, (people.get(u.branchId) ?? 0) + 1);
  const total = Math.max(1, [...people.values()].reduce((a, b) => a + b, 0));
  return [...people.entries()]
    .map(([id, n]) => ({ id, people: n, tasks: Math.round((tasks * n) / total), reports: Math.round((reports * n) / total) }))
    .sort((a, b) => b.tasks - a.tasks);
}

/** Durumsuz sözde-rastgele (0–1) */
const hash = (n: number) => {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};

const DAYS = ["Pzt", "Sal", "Çar", "Per", "Cum"];
const WEEKS = ["1. hf", "2. hf", "3. hf", "4. hf"];

export function buildRecap(data: DashboardData, period: RecapPeriod): Recap {
  const seed = period === "week" ? 3 : period === "month" ? 7 : 11;
  const r = (k: number) => hash(seed * 97 + k);
  const scale = period === "week" ? 1 : 4;
  const team = data.users.filter((u) => u.role !== "OWNER");
  const p = PERIODS.find((x) => x.id === period)!;

  const weeklyDone = data.weekly.reduce((a, d) => a + d.tasksDone, 0);
  const weeklyReports = data.weekly.reduce((a, d) => a + d.reports, 0);
  const tasksDone = Math.max(weeklyDone, data.stats.doneThisWeek, 9) * scale + Math.round(r(1) * 6);
  const reports = Math.max(weeklyReports, team.length * 4) * scale + Math.round(r(2) * 5);

  // En yoğun gün (haftalık) ya da hafta (aylık)
  const bars =
    period === "week"
      ? DAYS.map((label, i) => ({ label, value: 2 + Math.round(r(10 + i) * 9) }))
      : WEEKS.map((label, i) => ({ label, value: 10 + Math.round(r(20 + i) * 22) }));
  const top = bars.reduce((a, b) => (b.value > a.value ? b : a));
  const longDay: Record<string, string> = {
    Pzt: "Pazartesi",
    Sal: "Salı",
    Çar: "Çarşamba",
    Per: "Perşembe",
    Cum: "Cuma",
  };

  const pick = (k: number) => team[Math.floor(r(k) * team.length) % Math.max(team.length, 1)] ?? data.viewer;
  const mvp = pick(30);
  let streakUser = pick(31);
  if (streakUser.id === mvp.id && team.length > 1) streakUser = team[(team.indexOf(mvp) + 1) % team.length];

  // Görevi olmayan projenin yüzdesi yok (null) — Özet'te yalnızca ölçülebilen projeler yarışır
  const proj = data.projects
    .filter((x): x is typeof x & { progress: number } => x.progress !== null)
    .sort((a, b) => b.progress - a.progress)[0];
  const delta = (period === "week" ? 8 : 22) + Math.round(r(40) * 10);

  const emojis = ["🚀", "🙏", "😂", "🔥", "☕", "✅"];
  const e0 = Math.floor(r(50) * emojis.length);

  return {
    period,
    title: p.label,
    noun: p.noun,
    tasksDone,
    tasksPrev: Math.round(tasksDone * (0.7 + r(3) * 0.2)),
    reports,
    onTimePct: 82 + Math.round(r(4) * 15),
    busiest: {
      label: period === "week" ? longDay[top.label] : top.label.replace("hf", "hafta"),
      value: top.value,
      bars,
    },
    mvp: {
      user: mvp,
      thanks: (period === "week" ? 6 : 19) + Math.round(r(32) * 8),
      quote: [
        "Sen olmasan bu sürüm çıkmazdı 🙌",
        "Gece yarısı hatayı o buldu.",
        "Herkese yetişti, kimseyi bekletmedi.",
      ][Math.floor(r(33) * 3)],
    },
    project: proj
      ? {
          name: proj.name,
          color: proj.customColor ?? `var(--chart-${proj.color})`,
          from: Math.max(0, proj.progress - delta),
          to: proj.progress,
        }
      : { name: "Günce", color: "var(--chart-1)", from: 40, to: 62 },
    branches: byBranch(data.users, tasksDone, reports),
    streak: { user: streakUser, days: period === "week" ? 5 : 14 + Math.round(r(70) * 9) },
    emoji: {
      char: emojis[e0],
      count: (period === "week" ? 40 : 160) + Math.round(r(51) * 60),
      runnerUp: [1, 2].map((k) => ({
        char: emojis[(e0 + k) % emojis.length],
        count: (period === "week" ? 18 : 70) - k * 6 + Math.round(r(51 + k) * 10),
      })),
    },
    teamSize: team.length,
  };
}

/**
 * Dönemin yıldızını teşekkür notlarından seçer: dönemde en çok teşekkür alan kişi,
 * sayısı ve ona yazılan son not. Dönemde hiç teşekkür yoksa tahmini değer kalır.
 */
export function withThanks(x: Recap, thanks: Thanks[], users: User[], now: string): Recap {
  const end = Date.parse(now);
  const from =
    x.period === "week"
      ? end - 7 * 86_400_000
      : x.period === "month"
        ? new Date(new Date(end).getFullYear(), new Date(end).getMonth(), 1).getTime()
        : end - 30 * 86_400_000;
  const inPeriod = thanks.filter((t) => {
    const at = Date.parse(t.createdAt);
    return at >= from && at <= end + 86_400_000;
  });
  const count = new Map<string, number>();
  for (const t of inPeriod) count.set(t.toId, (count.get(t.toId) ?? 0) + 1);
  const top = [...count.entries()].sort((a, b) => b[1] - a[1])[0];
  const user = top && users.find((u) => u.id === top[0]);
  if (!top || !user) return x;
  const last = inPeriod.find((t) => t.toId === user.id);
  return { ...x, mvp: { user, thanks: top[1], quote: last?.text ?? x.mvp.quote } };
}

/** Paylaşmak için düz metin özet */
export function recapText(x: Recap) {
  return [
    `Günce · ${x.title} özeti ✨`,
    `✅ ${x.tasksDone} görev tamamlandı`,
    `📝 ${x.reports} rapor yazıldı (%${x.onTimePct} zamanında)`,
    `📅 En yoğun: ${x.busiest.label}`,
    `🏆 Dönemin yıldızı: ${x.mvp.user.name} (${x.mvp.thanks} teşekkür)`,
    `📈 ${x.project.name}: %${x.project.from} → %${x.project.to}`,
    `🔥 En uzun seri: ${x.streak.user.name}, ${x.streak.days} gün`,
    `${x.emoji.char} En sevilen emoji (${x.emoji.count} kez)`,
  ].join("\n");
}
