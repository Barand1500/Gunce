import type { Task } from "@/server/types";
import { taskAssignees } from "./assignees";

/**
 * İş yükü — görev atarken "kimde ne kadar iş var" ipucu.
 * Açık iş: bitmemiş (Yapılacak · Sürüyor · İncelemede) her görev, ortak görevde her atanana sayılır.
 * Yalnızca patron/müdür görür; kişinin performans bilgisi sayılır (çalışana gönderilmez).
 */
export type Load = { open: number; overdue: number };

export function workloadOf(
  tasks: Pick<Task, "assigneeId" | "assigneeIds" | "status" | "dueDate">[],
  now: string | number,
): Record<string, Load> {
  const t = typeof now === "number" ? now : Date.parse(now);
  const out: Record<string, Load> = {};
  for (const task of tasks) {
    if (task.status === "DONE") continue;
    const late = !!task.dueDate && Date.parse(task.dueDate) < t;
    for (const id of taskAssignees(task)) {
      const l = (out[id] ??= { open: 0, overdue: 0 });
      l.open++;
      if (late) l.overdue++;
    }
  }
  return out;
}

/** 0 boşta · 1–3 hafif · 4–6 dolu · 7+ yoğun */
export const loadLevel = (open: number) => (open === 0 ? 0 : open <= 3 ? 1 : open <= 6 ? 2 : 3);

export const loadText = (l: Load) =>
  l.open === 0 ? "Açık işi yok" : `${l.open} açık iş${l.overdue ? ` · ${l.overdue} gecikmiş` : ""}`;
