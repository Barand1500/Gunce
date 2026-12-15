import type { ScheduleBlock, ScheduleKind, Task } from "@/server/types";
import { dayKey } from "@/features/schedule/time";
import { isAssigned } from "@/features/tasks/assignees";
import type { MeetingLog, TaskLog } from "./store";

/**
 * "Günü kapat" rapor taslağı — tamamen kural tabanlı (harici servis yok).
 * Girdiler: kişinin bugünkü çizelge blokları, bugün değişen/kapanan görevleri ve toplantıları.
 */

type Project = { id: string; name: string };

export type DraftLine = {
  kind: "done" | "review" | "progress" | "started" | "block" | "meeting";
  text: string;
  /** Zaman şeridinde konum için (ISO) */
  at?: string;
  /** Kalıcı anahtar (rapor taslağında satır seçimi için): "task:<id>", "block:<id>", "meet:<başlangıç>" */
  key?: string;
};

export type TimelineItem =
  | { type: "block"; id: string; kind: ScheduleKind; title: string; start: string; end: string }
  | { type: "task"; id: string; title: string; at: string };

export type Draft = {
  lines: DraftLine[];
  text: string;
  projectIds: string[];
  timeline: TimelineItem[];
  stats: { focusMin: number; doneCount: number; meetingCount: number; plannedMin: number };
};

const hm = (iso: string) =>
  new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

const minutes = (a: string, b: string) => Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / 60000));

/** Blok türüne göre doğal cümle */
function blockSentence(b: ScheduleBlock, project?: string) {
  const p = project ? ` (${project})` : "";
  const range = `${hm(b.start)}–${hm(b.end)}`;
  switch (b.kind) {
    case "FOCUS":
      return `${range} ${b.title} üzerinde odak çalışması${p}`;
    case "MEETING":
      return `${hm(b.start)} ${b.title}${p}`;
    case "REVIEW":
      // "PR inceleme" gibi başlıklar "PR inceleme incelemesi" olmasın
      return /incele/i.test(b.title) ? `${range} ${b.title}${p}` : `${range} ${b.title} incelemesi${p}`;
    case "SUPPORT":
      return `${range} ${b.title} desteği${p}`;
    default:
      return `${range} ${b.title}${p}`;
  }
}

export function buildDraft({
  userId,
  nowIso,
  blocks,
  tasks,
  log,
  meetings,
  projects,
}: {
  userId: string;
  nowIso: string;
  blocks: ScheduleBlock[];
  tasks: Task[];
  log: Record<string, TaskLog>;
  meetings: MeetingLog[];
  projects: Project[];
}): Draft {
  const today = dayKey(nowIso);
  const pName = (id?: string) => projects.find((p) => p.id === id)?.name;
  const projectIds = new Set<string>();
  const lines: DraftLine[] = [];
  const timeline: TimelineItem[] = [];

  // ── Görevler: bugün kapananlar ve hareket görenler ──
  const mine = tasks.filter((t) => isAssigned(t, userId));
  const touched = mine
    .map((t) => {
      const l = log[t.id];
      const doneToday = t.status === "DONE" && ((l?.status === "DONE") || (!!t.doneAt && dayKey(t.doneAt) === today));
      return { t, l, doneToday, at: l?.at ?? (doneToday ? t.doneAt : undefined) };
    })
    .filter((x) => x.doneToday || x.l)
    .sort((a, b) => (a.at ?? "").localeCompare(b.at ?? ""));

  for (const { t, l, doneToday, at } of touched) {
    const p = pName(t.projectId);
    const tail = p ? ` (${p})` : "";
    if (doneToday) {
      lines.push({ kind: "done", text: `✓ ${t.title} tamamlandı${tail}`, at, key: `task:${t.id}` });
      if (at) timeline.push({ type: "task", id: t.id, title: t.title, at });
    } else if (l?.status === "REVIEW" || (t.status === "REVIEW" && l)) {
      lines.push({ kind: "review", text: `• ${t.title} incelemeye gönderildi${tail}`, at, key: `task:${t.id}` });
    } else if (l?.progressTo !== undefined) {
      const from = l.progressFrom;
      const txt = from !== undefined && from !== l.progressTo ? `%${from} → %${l.progressTo}` : `%${l.progressTo}'e ulaştı`;
      lines.push({ kind: "progress", text: `• ${t.title}: ${txt}${tail}`, at, key: `task:${t.id}` });
    } else if (l?.status === "IN_PROGRESS") {
      lines.push({ kind: "started", text: `• ${t.title} üzerinde çalışmaya başlandı${tail}`, at, key: `task:${t.id}` });
    } else continue;
    if (t.projectId) projectIds.add(t.projectId);
  }

  // ── Çizelge blokları (molalar ve öğle arası rapora yazılmaz) ──
  const myBlocks = blocks
    .filter((b) => b.userId === userId && dayKey(b.start) === today)
    .sort((a, b) => a.start.localeCompare(b.start));
  let focusMin = 0;
  let plannedMin = 0;
  for (const b of myBlocks) {
    timeline.push({ type: "block", id: b.id, kind: b.kind, title: b.title, start: b.start, end: b.end });
    const m = minutes(b.start, b.end);
    if (b.kind === "BREAK") continue;
    plannedMin += m;
    if (b.kind === "FOCUS") focusMin += m;
    // Tamamlanan görevle aynı başlıktaki blok tekrar yazılmasın
    if (lines.some((l) => l.kind === "done" && l.text.includes(b.title))) {
      if (b.projectId) projectIds.add(b.projectId);
      continue;
    }
    lines.push({
      kind: b.kind === "MEETING" ? "meeting" : "block",
      text: `• ${blockSentence(b, pName(b.projectId))}`,
      at: b.start,
      key: `block:${b.id}`,
    });
    if (b.projectId) projectIds.add(b.projectId);
  }

  // ── Günce'de yapılan toplantılar ──
  for (const m of meetings) {
    const start = new Date(m.startedAt).toISOString();
    const dur = Math.max(1, Math.round((m.endedAt - m.startedAt) / 60000));
    const others = m.people.length > 1 ? ` · ${m.people.length} kişi` : "";
    lines.push({ kind: "meeting", text: `• ${hm(start)} "${m.title}" toplantısı (${dur} dk${others})`, at: start, key: `meet:${m.startedAt}` });
  }

  // Sıra: önce bitenler, sonra gün akışı (saat sırasıyla)
  const order = { done: 0, review: 1, progress: 2, started: 3, block: 4, meeting: 4 } as const;
  lines.sort((a, b) => order[a.kind] - order[b.kind] || (a.at ?? "").localeCompare(b.at ?? ""));

  const done = lines.filter((l) => l.kind === "done").length;
  return {
    lines,
    text: lines.map((l) => l.text).join("\n"),
    projectIds: [...projectIds],
    timeline,
    stats: { focusMin, doneCount: done, meetingCount: lines.filter((l) => l.kind === "meeting").length, plannedMin },
  };
}

/** Taslak + isteğe bağlı notlar → gönderilecek rapor metni */
export function composeReport(body: string, tomorrow: string, blocker: string) {
  const parts = [body.trim()];
  if (tomorrow.trim()) parts.push(`\nYarın: ${tomorrow.trim()}`);
  if (blocker.trim()) parts.push(`\n⚠️ Takıldığım: ${blocker.trim()}`);
  return parts.filter(Boolean).join("\n").trim();
}

export function formatMinutes(min: number) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m} dk`;
  return m ? `${h} sa ${m} dk` : `${h} sa`;
}
