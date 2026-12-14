import type { Task } from "@/server/types";

/** Görevin tüm atananları (ilk eleman sorumlu). Eski tek atamalı kayıtlarla uyumlu. */
export function taskAssignees(t: Pick<Task, "assigneeId" | "assigneeIds">): string[] {
  const ids = t.assigneeIds?.length ? t.assigneeIds : [t.assigneeId];
  return ids.filter(Boolean);
}

/** Kişi bu göreve atanmış mı (sorumlu ya da ortak) */
export const isAssigned = (t: Pick<Task, "assigneeId" | "assigneeIds">, userId: string) =>
  taskAssignees(t).includes(userId);
