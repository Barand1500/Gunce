"use client";

import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Comment, DailyReport, Project, ReportStatus, Task, TaskStatus, User } from "@/server/types";

/**
 * İstemci tarafı çalışma alanı durumu.
 * Veritabanı bağlanana kadar kullanıcının yaptığı değişiklikler (yeni rapor, onay, yorum,
 * görev taşıma) burada tutulur. Aşama 1+'da bu işlemler Server Action'lara taşınacak;
 * bileşenler aynı fonksiyonları çağırmaya devam edecek.
 */

type Toast = { id: number; text: string; tone?: "success" | "info"; action?: { label: string; run: () => void } };

type ReportPatch = { status?: ReportStatus; comments?: Comment[]; reacted?: boolean };

type State = {
  composerOpen: boolean;
  paletteOpen: boolean;
  addedReports: DailyReport[];
  reportPatches: Record<string, ReportPatch>;
  taskStatus: Record<string, TaskStatus>;
  addedTasks: Task[];
  taskPatches: Record<string, Partial<Task>>;
  deletedTaskIds: string[];
  addedProjects: Project[];
  addedMembers: User[];
  memberPatches: Record<string, Partial<User>>;
  removedMemberIds: string[];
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
  updateTask: (id: string, patch: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  restoreTask: (id: string) => void;
  addProject: (p: Project) => void;
  addMember: (u: User) => void;
  updateMember: (id: string, patch: Partial<User>) => void;
  removeMember: (id: string) => void;
  restoreMember: (id: string) => void;
  setAvatarPicker: (open: boolean) => void;
  toast: (text: string, tone?: Toast["tone"], action?: Toast["action"]) => void;
  dismiss: (id: number) => void;
};

let toastId = 0;

export const useWorkspace = create<State>()(
  persist(
    (set, get) => ({
      composerOpen: false,
      paletteOpen: false,
      addedReports: [],
      reportPatches: {},
      taskStatus: {},
      addedTasks: [],
      taskPatches: {},
      deletedTaskIds: [],
      addedProjects: [],
      addedMembers: [],
      memberPatches: {},
      removedMemberIds: [],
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
          reportPatches: {
            ...s.reportPatches,
            [id]: { ...s.reportPatches[id], reacted: !s.reportPatches[id]?.reacted },
          },
        })),
      moveTask: (id, status) => set((s) => ({ taskStatus: { ...s.taskStatus, [id]: status } })),
      addTask: (t) => set((s) => ({ addedTasks: [...s.addedTasks, t] })),
      updateTask: (id, patch) =>
        set((s) => ({
          taskPatches: { ...s.taskPatches, [id]: { ...s.taskPatches[id], ...patch } },
          // Durum ayrı tutuluyor (sürükle-bırak); düzenleme ekranından gelirse onu da güncelle
          taskStatus: patch.status ? { ...s.taskStatus, [id]: patch.status } : s.taskStatus,
        })),
      deleteTask: (id) => set((s) => ({ deletedTaskIds: [...new Set([...s.deletedTaskIds, id])] })),
      restoreTask: (id) => set((s) => ({ deletedTaskIds: s.deletedTaskIds.filter((x) => x !== id) })),
      addProject: (p) => set((s) => ({ addedProjects: [...s.addedProjects, p] })),
      addMember: (u) => set((s) => ({ addedMembers: [...s.addedMembers, u] })),
      updateMember: (id, patch) =>
        set((s) => ({ memberPatches: { ...s.memberPatches, [id]: { ...s.memberPatches[id], ...patch } } })),
      removeMember: (id) => set((s) => ({ removedMemberIds: [...new Set([...s.removedMemberIds, id])] })),
      restoreMember: (id) => set((s) => ({ removedMemberIds: s.removedMemberIds.filter((x) => x !== id) })),
      setAvatarPicker: (avatarPickerOpen) => set({ avatarPickerOpen }),
      toast: (text, tone = "success", action) => {
        const id = ++toastId;
        set((s) => ({ toasts: [...s.toasts, { id, text, tone, action }] }));
        setTimeout(() => get().dismiss(id), action ? 5200 : 3200);
      },
      dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
    }),
    {
      name: "gunce-workspace",
      // Sunucu çıktısıyla uyuşmazlık olmasın: AppShell açıldıktan sonra okunur
      skipHydration: true,
      // Yalnızca kalıcı veriler (paneller, bildirimler saklanmaz)
      partialize: (s) => ({
        addedTasks: s.addedTasks,
        taskStatus: s.taskStatus,
        taskPatches: s.taskPatches,
        deletedTaskIds: s.deletedTaskIds,
        addedProjects: s.addedProjects,
        addedMembers: s.addedMembers,
        memberPatches: s.memberPatches,
        removedMemberIds: s.removedMemberIds,
      }),
    },
  ),
);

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

/** Sunucudaki görevleri istemcide eklenen/düzenlenen/silinen görevlerle birleştirir. */
export function useMergedTasks(server: Task[]) {
  const added = useWorkspace((s) => s.addedTasks);
  const status = useWorkspace((s) => s.taskStatus);
  const patches = useWorkspace((s) => s.taskPatches);
  const deleted = useWorkspace((s) => s.deletedTaskIds);
  return [...server, ...added]
    .filter((t) => !deleted.includes(t.id))
    .map((t) => ({ ...t, ...patches[t.id], status: status[t.id] ?? patches[t.id]?.status ?? t.status }));
}

/** Sunucudaki projeler + istemcide oluşturulanlar. */
export function useMergedProjects<P extends Project>(server: P[], extend: (p: Project) => P) {
  const added = useWorkspace((s) => s.addedProjects);
  return [...server, ...added.filter((a) => !server.some((p) => p.id === a.id)).map(extend)];
}

/** Sunucudaki kişiler + eklenenler; düzenlemeler uygulanmış, çıkarılanlar hariç. */
export function useMergedUsers<U extends Pick<User, "id" | "name">>(server: U[], extend: (u: User) => U) {
  const added = useWorkspace((s) => s.addedMembers);
  const patches = useWorkspace((s) => s.memberPatches);
  const removed = useWorkspace((s) => s.removedMemberIds);
  return [...server, ...added.map(extend)]
    .filter((u) => !removed.includes(u.id))
    .map((u) => (patches[u.id] ? { ...u, ...patches[u.id] } : u));
}

/** Tarayıcıda saklanan çalışma alanı okundu mu? (istemcide eklenen kayıtları ararken "bulunamadı" demeden önce bekle) */
export function useWorkspaceHydrated() {
  return useSyncExternalStore(
    (cb) => useWorkspace.persist.onFinishHydration(cb),
    () => useWorkspace.persist.hasHydrated(),
    () => false,
  );
}
