"use client";

import { create } from "zustand";
import type { Comment, DailyReport, ReportStatus, Task, TaskStatus } from "@/server/types";

/**
 * İstemci tarafı çalışma alanı durumu.
 * Veritabanı bağlanana kadar kullanıcının yaptığı değişiklikler (yeni rapor, onay, yorum,
 * görev taşıma) burada tutulur. Aşama 1+'da bu işlemler Server Action'lara taşınacak;
 * bileşenler aynı fonksiyonları çağırmaya devam edecek.
 */

type Toast = { id: number; text: string; tone?: "success" | "info" };

type ReportPatch = { status?: ReportStatus; comments?: Comment[]; reacted?: boolean };

type State = {
  composerOpen: boolean;
  paletteOpen: boolean;
  addedReports: DailyReport[];
  reportPatches: Record<string, ReportPatch>;
  taskStatus: Record<string, TaskStatus>;
  addedTasks: Task[];
  avatarPickerOpen: boolean;
  toasts: Toast[];

  setComposer: (open: boolean) => void;
  setPalette: (open: boolean) => void;
  addReport: (r: DailyReport) => void;
  setReportStatus: (id: string, status: ReportStatus) => void;
  addComment: (id: string, c: Comment) => void;
  toggleReaction: (id: string) => void;
  moveTask: (id: string, status: TaskStatus) => void;
  addTask: (t: Task) => void;
  setAvatarPicker: (open: boolean) => void;
  toast: (text: string, tone?: Toast["tone"]) => void;
  dismiss: (id: number) => void;
};

let toastId = 0;

export const useWorkspace = create<State>((set, get) => ({
  composerOpen: false,
  paletteOpen: false,
  addedReports: [],
  reportPatches: {},
  taskStatus: {},
  addedTasks: [],
  avatarPickerOpen: false,
  toasts: [],

  setComposer: (composerOpen) => set({ composerOpen }),
  setPalette: (paletteOpen) => set({ paletteOpen }),
  addReport: (r) => set((s) => ({ addedReports: [r, ...s.addedReports] })),
  setReportStatus: (id, status) =>
    set((s) => ({ reportPatches: { ...s.reportPatches, [id]: { ...s.reportPatches[id], status } } })),
  addComment: (id, c) =>
    set((s) => ({
      reportPatches: {
        ...s.reportPatches,
        [id]: { ...s.reportPatches[id], comments: [...(s.reportPatches[id]?.comments ?? []), c] },
      },
    })),
  toggleReaction: (id) =>
    set((s) => ({
      reportPatches: { ...s.reportPatches, [id]: { ...s.reportPatches[id], reacted: !s.reportPatches[id]?.reacted } },
    })),
  moveTask: (id, status) => set((s) => ({ taskStatus: { ...s.taskStatus, [id]: status } })),
  addTask: (t) => set((s) => ({ addedTasks: [...s.addedTasks, t] })),
  setAvatarPicker: (avatarPickerOpen) => set({ avatarPickerOpen }),
  toast: (text, tone = "success") => {
    const id = ++toastId;
    set((s) => ({ toasts: [...s.toasts, { id, text, tone }] }));
    setTimeout(() => get().dismiss(id), 3200);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

/** Sunucudan gelen raporları istemci değişiklikleriyle birleştirir. */
export function useMergedReports(server: DailyReport[]) {
  const added = useWorkspace((s) => s.addedReports);
  const patches = useWorkspace((s) => s.reportPatches);
  return [...added, ...server].map((r) => {
    const p = patches[r.id];
    if (!p) return { ...r, reacted: false };
    return {
      ...r,
      status: p.status ?? r.status,
      comments: [...r.comments, ...(p.comments ?? [])],
      reactions: r.reactions + (p.reacted ? 1 : 0),
      reacted: !!p.reacted,
    };
  });
}

export type MergedReport = ReturnType<typeof useMergedReports>[number];

/** Sunucudaki görevleri istemcide eklenen/taşınan görevlerle birleştirir. */
export function useMergedTasks(server: Task[]) {
  const added = useWorkspace((s) => s.addedTasks);
  const status = useWorkspace((s) => s.taskStatus);
  return [...server, ...added].map((t) => ({ ...t, status: status[t.id] ?? t.status }));
}
