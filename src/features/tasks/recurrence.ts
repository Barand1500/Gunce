"use client";

import { useEffect } from "react";
import { dateToIso, isoToDate } from "@/components/ui/form-bits";
import type { Recurrence, Task } from "@/server/types";
import { useSettings } from "@/stores/settings";
import { useWorkspace, useWorkspaceHydrated } from "@/stores/workspace";

/*
 * Tekrarlayan işler (istemci tarafı).
 * Serideki her görev `seriesId` + `recurrence` taşır. Görevler sayfası açılınca:
 *  - son örnek tamamlandıysa bir sonraki örnek açılır,
 *  - tamamlanmadıysa ama sıradaki örneğin günü geldiyse o gün için yenisi açılır.
 * Örnek kimliği belirlenimcidir (`rec-<seri>-<gün>`): aynı dönem iki kez üretilmez,
 * silinen örnek de geri gelmez.
 * TODO(Aşama 1): sunucuda zamanlanmış iş (cron) olarak çalışacak.
 */

export const WEEKDAYS = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
const WEEKDAYS_LONG = ["pazartesi", "salı", "çarşamba", "perşembe", "cuma", "cumartesi", "pazar"];

/** "YYYY-MM-DD" → yerel gün (öğlen; saat dilimi kaymasın) */
const parse = (d: string) => new Date(`${d}T12:00:00`);
const key = (d: Date) => isoToDate(d.toISOString());
/** Pzt=0 … Paz=6 */
const idx = (d: Date) => (d.getDay() + 6) % 7;
const addDays = (d: Date, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};

function lastWorkDay(year: number, month: number, work: number[]) {
  const d = new Date(year, month + 1, 0, 12);
  for (let i = 0; i < 7 && !work.includes(idx(d)); i++) d.setDate(d.getDate() - 1);
  return d;
}

function monthDate(year: number, month: number, r: Recurrence, work: number[]) {
  if (r.monthDay === "last") return lastWorkDay(year, month, work);
  const len = new Date(year, month + 1, 0).getDate();
  return new Date(year, month, Math.min(r.monthDay ?? 1, len), 12);
}

/** `after` gününden SONRAKİ ilk örnek günü ("YYYY-MM-DD"); bitiş geçtiyse null */
export function nextOccurrence(r: Recurrence, after: string, work: number[]): string | null {
  const from = parse(after);
  let next: Date | null = null;
  if (r.freq === "monthly") {
    const same = monthDate(from.getFullYear(), from.getMonth(), r, work);
    next = same > from ? same : monthDate(from.getFullYear(), from.getMonth() + 1, r, work);
  } else {
    const days = r.freq === "daily" ? work : r.days?.length ? r.days : [idx(from)];
    for (let i = 1; i <= 14; i++) {
      const d = addDays(from, i);
      if (days.includes(idx(d))) {
        next = d;
        break;
      }
    }
  }
  if (!next) return null;
  const k = key(next);
  return r.until && k > r.until ? null : k;
}

/** Bugün ya da sonraki ilk örnek günü (yeni seri için başlangıç) */
export function firstOccurrence(r: Recurrence, today: string, work: number[]) {
  return nextOccurrence(r, key(addDays(parse(today), -1)), work) ?? today;
}

/** Kartta ve detayda kısa açıklama: "Her pazartesi", "Her iş günü", "Her ayın 15'i" */
export function recurrenceLabel(r: Recurrence) {
  if (r.freq === "daily") return "Her iş günü";
  if (r.freq === "weekly") {
    const days = [...(r.days ?? [])].sort();
    if (days.length === 1) return `Her ${WEEKDAYS_LONG[days[0]]}`;
    return `Her hafta · ${days.map((d) => WEEKDAYS[d]).join(", ")}`;
  }
  return r.monthDay === "last" ? "Her ayın son iş günü" : `Her ayın ${r.monthDay ?? 1}. günü`;
}

/** Görevin günü ("YYYY-MM-DD") */
const dayOf = (t: Task) => isoToDate(t.dueDate ?? t.createdAt);

/** Serinin sıradaki örnek günü (detayda "Sonraki: 21 Ara") */
export function upcomingOf(t: Task, work: number[]) {
  return t.recurrence ? nextOccurrence(t.recurrence, dayOf(t), work) : null;
}

/** Vadesi gelen tekrarları üretir. Görevler sayfasında bir kez (ve görevler değişince) çalışır. */
export function useRecurrence(tasks: Task[], nowIso: string) {
  const hydrated = useWorkspaceHydrated();
  const work = useSettings((s) => s.work.days);
  const addTask = useWorkspace((s) => s.addTask);

  useEffect(() => {
    if (!hydrated) return;
    const ws = useWorkspace.getState();
    const known = new Set([...tasks.map((t) => t.id), ...ws.deletedTaskIds, ...ws.addedTasks.map((t) => t.id)]);
    const today = isoToDate(nowIso);
    // Seri başına en son örnek
    const latest = new Map<string, Task>();
    for (const t of tasks) {
      if (!t.seriesId) continue;
      const cur = latest.get(t.seriesId);
      if (!cur || dayOf(t) > dayOf(cur)) latest.set(t.seriesId, t);
    }
    for (const [series, last] of latest) {
      const r = last.recurrence;
      if (!r) continue; // durdurulmuş seri
      let next = nextOccurrence(r, dayOf(last), work);
      if (!next) continue;
      const due = next <= today;
      if (last.status !== "DONE" && !due) continue;
      // Uzun aradan sonra açıldıysa yalnızca en güncel örneği üret (birikme olmasın)
      for (let n = nextOccurrence(r, next, work); n && n <= today; n = nextOccurrence(r, n, work)) next = n;
      const id = `rec-${series}-${next}`;
      if (known.has(id)) continue;
      known.add(id);
      addTask({
        id,
        seriesId: series,
        recurrence: r,
        title: last.title,
        description: last.description,
        projectId: last.projectId,
        assigneeId: last.assigneeId,
        assigneeIds: last.assigneeIds,
        priority: last.priority,
        status: "TODO",
        dueDate: dateToIso(next),
        createdAt: new Date().toISOString(),
        tags: last.tags,
        progress: 0,
        checklist: last.checklist?.map((c) => ({ ...c, id: `${c.id}-${next}`, done: false })),
      });
    }
  }, [tasks, nowIso, hydrated, work, addTask]);
}
