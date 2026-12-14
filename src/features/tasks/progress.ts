import type { Task } from "@/server/types";

/** Görevin ilerlemesi: kontrol listesi varsa ondan, yoksa kayıtlı yüzde */
export function taskProgress(t: Pick<Task, "status" | "progress" | "checklist">) {
  if (t.status === "DONE") return 100;
  const c = t.checklist;
  if (c?.length) return Math.round((c.filter((i) => i.done).length / c.length) * 100);
  return t.progress ?? 0;
}
