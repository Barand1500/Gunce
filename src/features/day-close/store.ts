"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { TaskStatus } from "@/server/types";
import { dayKey } from "@/features/schedule/time";

/**
 * "Günü kapat" için gün içi kayıt: bugün durumu/ilerlemesi değişen görevler ve katılınan toplantılar.
 * Çalışma alanı deposu zaman tutmadığı için değişiklikler burada saatleriyle izlenir.
 * Yalnızca o güne aittir — gün değişince sıfırlanır.
 * TODO(Aşama 1): Görev geçmişi (TaskEvent) tablosundan okunacak.
 */

export type TaskLog = {
  status?: TaskStatus;
  /** Bugünkü ilk bilinen ilerleme → son ilerleme */
  progressFrom?: number;
  progressTo?: number;
  at: string;
};

export type MeetingLog = { title: string; startedAt: number; endedAt: number; people: string[] };

type State = {
  day: string;
  tasks: Record<string, TaskLog>;
  meetings: MeetingLog[];
  /** Kapanış hatırlatıcısı bugün kapatıldı mı */
  promptDismissed: string;
  /** Pencere açık mı (saklanmaz) */
  open: boolean;
  logTask: (id: string, patch: Omit<TaskLog, "at">, at: string) => void;
  logMeeting: (m: MeetingLog) => void;
  dismissPrompt: () => void;
  setOpen: (open: boolean) => void;
};

const today = () => dayKey(new Date().toISOString());

export const useDayClose = create<State>()(
  persist(
    (set) => ({
      day: "",
      tasks: {},
      meetings: [],
      promptDismissed: "",
      open: false,
      logTask: (id, patch, at) =>
        set((s) => {
          const fresh: Pick<State, "tasks" | "meetings"> = s.day === today() ? s : { tasks: {}, meetings: [] };
          const prev = fresh.tasks[id];
          return {
            day: today(),
            meetings: fresh.meetings,
            tasks: {
              ...fresh.tasks,
              [id]: {
                ...prev,
                ...patch,
                // İlk bilinen ilerleme korunur (gün içindeki toplam artış görünsün)
                progressFrom: prev?.progressFrom ?? patch.progressFrom,
                at,
              },
            },
          };
        }),
      logMeeting: (m) =>
        set((s) => {
          const fresh: Pick<State, "tasks" | "meetings"> = s.day === today() ? s : { tasks: {}, meetings: [] };
          if (fresh.meetings.some((x) => x.startedAt === m.startedAt)) return {};
          return { day: today(), tasks: fresh.tasks, meetings: [...fresh.meetings, m] };
        }),
      dismissPrompt: () => set({ promptDismissed: today() }),
      setOpen: (open) => set({ open }),
    }),
    {
      name: "gunce-day-close",
      skipHydration: true,
      partialize: ({ day, tasks, meetings, promptDismissed }) => ({ day, tasks, meetings, promptDismissed }),
    },
  ),
);

/** Bugüne ait kayıtlar (eski günün kayıtları yok sayılır) */
export function useTodayLog() {
  const day = useDayClose((s) => s.day);
  const tasks = useDayClose((s) => s.tasks);
  const meetings = useDayClose((s) => s.meetings);
  const fresh = day === today();
  return { tasks: fresh ? tasks : {}, meetings: fresh ? meetings : [] };
}
