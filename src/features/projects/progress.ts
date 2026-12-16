import type { Milestone, Project, Task } from "@/server/types";

/*
 * Proje ilerlemesi — SAKLANMAZ, her zaman görevlerden hesaplanır.
 * Sunucu (proje listesi, panel, asistan, Özet) ve istemci (proje sayfası, görev düzenlenince
 * halka canlı güncellenir) aynı saf fonksiyonu kullanır. Kurallar: docs/03-moduller.md › Projeler.
 *
 *  • Yüzde = biten görev / tüm görevler. Yalnızca "Tamamlandı" sayılır; "İncelemede" ayrıca
 *    gösterilir ama yüzdeye girmez (cümle ile sayı hep aynı şeyi söylesin: "34 görevden 23'ü bitti").
 *  • Görevi olmayan proje: yüzde yok (null) → "Henüz görev yok". Teslim edilmiş (DONE) proje %100.
 *  • Aşama: kendi görevleri bitince kendiliğinden tamamlanır (tarih = son biten görevin tarihi).
 *    Patron/müdür elle "tamamlandı" diyebilir (doneAt) ya da otomatik tamamlanmayı geri alabilir (reopened).
 *  • Sıradaki aşama = tamamlanmamış ilk aşama. Tarihi geçmiş ve bitmemiş aşama "gecikti" olur.
 */

export type MilestoneStateKind = "done" | "current" | "upcoming" | "overdue";

export type MilestoneProgress = {
  milestone: Milestone;
  index: number;
  total: number;
  done: number;
  /** Bu aşamanın görevlerinden biten yüzde (görevi yoksa null) */
  percent: number | null;
  completed: boolean;
  /** Tamamlanma şekli: görevlerden kendiliğinden mi, elle mi */
  how?: "auto" | "manual";
  completedAt?: string;
  /** Tamamlanmadıysa: sıradaki mi, gecikti mi, ileride mi */
  state: MilestoneStateKind;
  /** Elle tamamlandı ama hâlâ açık görevi var */
  openCount: number;
};

export type ProjectProgress = {
  total: number;
  done: number;
  review: number;
  inProgress: number;
  todo: number;
  /** 0–100; görevi yoksa null */
  percent: number | null;
  milestones: MilestoneProgress[];
  /** Sıradaki (tamamlanmamış ilk) aşamanın sırası; hepsi bittiyse -1 */
  current: number;
  /** Hiçbir aşamaya bağlı olmayan görevler */
  loose: { total: number; done: number };
};

type TaskLike = Pick<Task, "id" | "projectId" | "status" | "doneAt"> & { milestoneId?: string };

const pct = (done: number, total: number) => (total ? Math.round((done / total) * 100) : null);

export function projectProgress(
  project: Pick<Project, "id" | "status" | "milestones">,
  allTasks: TaskLike[],
  now: string,
): ProjectProgress {
  const tasks = allTasks.filter((t) => t.projectId === project.id);
  const count = (s: Task["status"]) => tasks.filter((t) => t.status === s).length;
  const done = count("DONE");
  const total = tasks.length;
  const t = Date.parse(now);
  const ids = new Set(project.milestones.map((m) => m.id));

  let currentFound = false;
  let current = -1;
  const milestones = project.milestones.map((m, index): MilestoneProgress => {
    const own = tasks.filter((x) => x.milestoneId === m.id);
    const ownDone = own.filter((x) => x.status === "DONE");
    const lastDone = ownDone
      .map((x) => x.doneAt)
      .filter((d): d is string => !!d)
      .sort()
      .at(-1);
    // "Yeniden aç"tan sonra ancak yeni bir görev bitince kendiliğinden tamamlanır
    const auto =
      own.length > 0 && ownDone.length === own.length && (!m.reopened || (!!lastDone && lastDone > m.reopened));
    const manual = !!m.doneAt && (!m.reopened || m.doneAt > m.reopened);
    // Teslim edilmiş projede tüm aşamalar tamamlanmış sayılır
    const completed = manual || auto || project.status === "DONE";
    let state: MilestoneStateKind = "done";
    if (!completed) {
      if (!currentFound) {
        currentFound = true;
        current = index;
        state = Date.parse(m.dueDate) < t ? "overdue" : "current";
      } else state = Date.parse(m.dueDate) < t ? "overdue" : "upcoming";
    }
    return {
      milestone: m,
      index,
      total: own.length,
      done: ownDone.length,
      percent: pct(ownDone.length, own.length),
      completed,
      how: completed ? (manual ? "manual" : "auto") : undefined,
      completedAt: completed ? (manual ? m.doneAt : (lastDone ?? m.doneAt ?? m.dueDate)) : undefined,
      state,
      openCount: own.length - ownDone.length,
    };
  });

  const loose = tasks.filter((x) => !x.milestoneId || !ids.has(x.milestoneId));
  return {
    total,
    done,
    review: count("REVIEW"),
    inProgress: count("IN_PROGRESS"),
    todo: count("TODO"),
    percent: project.status === "DONE" ? 100 : pct(done, total),
    milestones,
    current,
    loose: { total: loose.length, done: loose.filter((x) => x.status === "DONE").length },
  };
}

/** Sunucu: proje kartları, panel, asistan ve Özet için yüzdeyi + sayıları ekler. */
export function withProgress<P extends Pick<Project, "id" | "status" | "milestones">>(
  p: P,
  tasks: TaskLike[],
  now: string,
) {
  const pr = projectProgress(p, tasks, now);
  return { ...p, progress: pr.percent, taskTotal: pr.total, taskDone: pr.done };
}

/* ─── Sağlık: "Yolunda / Geride" ─────────────────────────── */

/**
 * Sürüyor durumundaki projenin gidişatı. Sakin bir ipucu, alarm değil:
 *  • Geride: teslim tarihi geçti · ya da tarihi geçmiş bitmemiş bir aşama var ·
 *    ya da geçen süre biten işin 20 puan önünde (ör. sürenin %60'ı geçti, işlerin %35'i bitti).
 *  • Yolunda: diğer her durum.
 * Görevi olmayan, planlama/beklemedeki ya da teslim edilmiş projede etiket yoktur (null).
 */
export type Health = { kind: "ok" | "behind"; label: string; reason: string };

export const HEALTH_RULE =
  "Teslim tarihi ya da bir aşamanın tarihi geçtiyse veya geçen süre biten işin 20 puan önündeyse “Geride” sayılır.";

export function projectHealth(
  p: Pick<Project, "status" | "startDate" | "dueDate">,
  pr: Pick<ProjectProgress, "percent" | "total" | "milestones">,
  now: string,
): Health | null {
  if (p.status !== "ACTIVE" || pr.total === 0 || pr.percent === null) return null;
  const t = Date.parse(now);
  const start = Date.parse(p.startDate);
  const due = Date.parse(p.dueDate);
  if (t > due) {
    const late = Math.ceil((t - due) / 86_400_000);
    return { kind: "behind", label: "Geride", reason: `Teslim tarihi ${late} gün geçti, işlerin %${pr.percent}'${pctSuffix(pr.percent)} bitti.` };
  }
  const late = pr.milestones.find((m) => m.state === "overdue");
  if (late)
    return { kind: "behind", label: "Geride", reason: `“${late.milestone.title}” aşamasının tarihi geçti, ${late.openCount || "bazı"} görevi açık.` };
  const elapsed = due > start ? Math.round(Math.min(1, Math.max(0, (t - start) / (due - start))) * 100) : 0;
  if (elapsed - pr.percent > 20)
    return { kind: "behind", label: "Geride", reason: `Sürenin %${elapsed}'${pctSuffix(elapsed)} geçti, işlerin %${pr.percent}'${pctSuffix(pr.percent)} bitti.` };
  return { kind: "ok", label: "Yolunda", reason: `Sürenin %${elapsed}'${pctSuffix(elapsed)} geçti, işlerin %${pr.percent}'${pctSuffix(pr.percent)} bitti.` };
}

/**
 * Riskli aşama: bitmemiş, açık görevi olan ve tarihi geçmiş ya da 3 gün içinde dolacak aşama.
 * Proje sayfasında kahraman kartın altında tek satırlık uyarı olur.
 */
export function stageRisk(pr: ProjectProgress, now: string): { mp: MilestoneProgress; days: number } | null {
  const t = Date.parse(now);
  for (const mp of pr.milestones) {
    if (mp.completed || mp.openCount === 0) continue;
    const days = Math.ceil((Date.parse(mp.milestone.dueDate) - t) / 86_400_000);
    if (days <= 3) return { mp, days };
  }
  return null;
}

/** "%60'ı", "%35'i", "%100'ü" için ek (yüzde sayısı okunuşuyla: altmış-ı, otuz beş-i) */
function pctSuffix(n: number) {
  return partOf(n).slice(1);
}

/** "34 görevden 23'ü bitti" — Türkçe ekle (23'ü, 30'u, 6'sı, 20'si…) */
export function doneSentence(done: number, total: number) {
  return `${total} görevden ${done}${partOf(done)} bitti`;
}

/** Sayının iyelik eki ("…den N'i"): biri, ikisi, üçü, dördü, beşi, altısı, yedisi, sekizi, dokuzu; onu, yirmisi… */
export function partOf(n: number) {
  const s = String(Math.abs(n));
  if (s === "0") return "'ı";
  if (s.endsWith("000")) return "'i";
  if (s.endsWith("00")) return "'ü";
  const UNITS = {
    "1": "'i",
    "2": "'si",
    "3": "'ü",
    "4": "'ü",
    "5": "'i",
    "6": "'sı",
    "7": "'si",
    "8": "'i",
    "9": "'u",
  };
  const TENS = { "1": "'u", "2": "'si", "3": "'u", "4": "'ı", "5": "'si", "6": "'ı", "7": "'i", "8": "'i", "9": "'ı" };
  const last = s.at(-1)!;
  if (last !== "0") return UNITS[last as keyof typeof UNITS];
  return TENS[s.at(-2) as keyof typeof TENS];
}

/* ─── Şablonlar ─────────────────────────────────────────── */

// Hazır şablon yok: şirket kendi şablonlarını kaydeder (bkz. ./templates.ts)

/** Şablon adımlarını başlangıç–bitiş arasına eşit aralıklarla yayar. */
export function milestonesFromTemplate(steps: string[], startIso: string, dueIso: string, seed = Date.now()) {
  const a = Date.parse(startIso);
  const b = Math.max(Date.parse(dueIso), a + steps.length * 86_400_000);
  return steps.map((title, i): Milestone => ({
    id: `m-${seed.toString(36)}-${i}`,
    title,
    dueDate: new Date(a + ((b - a) * (i + 1)) / steps.length).toISOString(),
  }));
}
