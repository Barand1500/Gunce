"use client";

import { useEffect, useSyncExternalStore } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Comment, DailyReport, Project, ReportStatus, Task, TaskStatus, User } from "@/server/types";
import { taskDiff } from "@/features/audit/diff";
import { audit, auditLookup, auditRegister, personName, useAudit } from "./audit";

/**
 * İstemci tarafı çalışma alanı durumu.
 * Veritabanı bağlanana kadar kullanıcının yaptığı değişiklikler (yeni rapor, onay, yorum,
 * görev taşıma) burada tutulur. Aşama 1+'da bu işlemler Server Action'lara taşınacak;
 * bileşenler aynı fonksiyonları çağırmaya devam edecek.
 */

type Toast = {
  id: number;
  text: string;
  tone?: "success" | "info";
  action?: { label: string; run: () => void };
  /** Aynı bildirim üst üste gelince yığılmaz, sayısı artar (×3) */
  count?: number;
};

/** Devir planı: her görevin yeni atananları (ilk eleman sorumlu) ve her projenin yeni ekibi */
export type HandOverPlan = {
  tasks: { id: string; assigneeIds: string[] }[];
  projects: { id: string; memberIds: string[] }[];
};

/** Ekranda aynı anda en fazla bu kadar bildirim durur; fazlası en eskiden düşer */
const MAX_TOASTS = 3;

/** Beğeniler artık sunucuda (features/likes); eski kayıtlardaki `reacted` yok sayılır */
type ReportPatch = { status?: ReportStatus; comments?: Comment[] };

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
  /** Sunucudaki projelere yapılan değişiklikler (ör. aşamalar) */
  projectPatches: Record<string, Partial<Project>>;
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
  moveTask: (id: string, status: TaskStatus) => void;
  addTask: (t: Task) => void;
  updateTask: (id: string, patch: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  restoreTask: (id: string) => void;
  addProject: (p: Project) => void;
  /** Projeyi güncelle (aşamalar dahil). details: işlem geçmişine yazılacak kısa satırlar */
  updateProject: (id: string, patch: Partial<Project>, details?: string[]) => void;
  addMember: (u: User) => void;
  updateMember: (id: string, patch: Partial<User>) => void;
  removeMember: (id: string) => void;
  restoreMember: (id: string) => void;
  /**
   * Ekipten çıkarırken devir: görevlerin atananları ve projelerin ekibi tek adımda değişir, kişi çıkar.
   * details işlem geçmişine yazılır. Dönen fonksiyon hepsini önceki hâline getirir (Geri al).
   */
  handOver: (id: string, plan: HandOverPlan, details: string[]) => () => void;
  setAvatarPicker: (open: boolean) => void;
  toast: (text: string, tone?: Toast["tone"], action?: Toast["action"]) => void;
  dismiss: (id: number) => void;
};

let toastId = 0;
const toastTimers = new Map<number, ReturnType<typeof setTimeout>>();

/* ── İşlem geçmişi yardımcıları: önceki hali store + ad kayıt defterinden çıkarır ── */
type S = Pick<
  State,
  "addedTasks" | "taskPatches" | "taskStatus" | "addedProjects" | "addedMembers" | "memberPatches" | "addedReports"
>;
const prevTask = (s: S, id: string): Partial<Task> => {
  const base = { ...auditLookup<Task>(id), ...s.addedTasks.find((t) => t.id === id), ...s.taskPatches[id] };
  return { ...base, status: s.taskStatus[id] ?? base.status };
};
const projectName = (s: S, id: string) =>
  s.addedProjects.find((p) => p.id === id)?.name ?? (auditLookup<Project>(id)?.name as string | undefined) ?? "—";
const memberName = (s: S, id: string) =>
  s.memberPatches[id]?.name ?? s.addedMembers.find((u) => u.id === id)?.name ?? personName(id);
const reportEntity = (s: S, id: string) => {
  const r = s.addedReports.find((x) => x.id === id) ?? auditLookup<DailyReport>(id);
  const owner = r?.userId ? personName(r.userId) : null;
  return { type: "report" as const, id, name: owner ? `${owner} raporu` : "Rapor" };
};
const taskEntity = (id: string, prev: Partial<Task>) => ({ type: "task" as const, id, name: prev.title ?? "Görev" });
const STATUS_ACTION = {
  APPROVED: "report.approve",
  CHANGES_REQUESTED: "report.changes",
  SUBMITTED: "report.reopen",
} as const;

/** Görev eklerinin oturum içi önizleme adresleri (blob:) saklanmaz */
const stripUrls = <T extends Partial<Task>>(t: T): T =>
  t.files ? { ...t, files: t.files.map((f) => ({ ...f, url: undefined })) } : t;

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
      projectPatches: {},
      addedMembers: [],
      memberPatches: {},
      removedMemberIds: [],
      avatarPickerOpen: false,
      toasts: [],

      setComposer: (composerOpen) => set({ composerOpen }),
      setPalette: (paletteOpen) => set({ paletteOpen }),
      addReport: (r) => {
        set((s) => ({ addedReports: [r, ...s.addedReports] }));
        const c = r.content.replace(/\s+/g, " ").trim();
        audit("report.create", reportEntity(get(), r.id), [c.length > 70 ? `${c.slice(0, 69)}…` : c]);
      },
      setReportStatus: (id, status) => {
        set((s) => ({ reportPatches: { ...s.reportPatches, [id]: { ...s.reportPatches[id], status } } }));
        audit(STATUS_ACTION[status], reportEntity(get(), id), status === "SUBMITTED" ? ["Karar geri alındı"] : []);
      },
      addComment: (id, c) => {
        audit("report.comment", reportEntity(get(), id), [
          `“${c.body.length > 60 ? `${c.body.slice(0, 59)}…` : c.body}”`,
        ]);
        set((s) => ({
          reportPatches: {
            ...s.reportPatches,
            [id]: { ...s.reportPatches[id], comments: [...(s.reportPatches[id]?.comments ?? []), c] },
          },
        }));
      },
      moveTask: (id, status) => {
        const prev = prevTask(get(), id);
        // Bitiş anı: aşamanın "ne zaman tamamlandı" bilgisi görevlerin bitiş tarihinden gelir
        const doneAt = status === "DONE" ? new Date().toISOString() : undefined;
        set((s) => ({
          taskStatus: { ...s.taskStatus, [id]: status },
          ...(status === "DONE" || prev.status === "DONE"
            ? s.addedTasks.some((t) => t.id === id)
              ? { addedTasks: s.addedTasks.map((t) => (t.id === id ? { ...t, doneAt } : t)) }
              : { taskPatches: { ...s.taskPatches, [id]: { ...s.taskPatches[id], doneAt } } }
            : {}),
        }));
        const diff = taskDiff(prev, { status }, (p) => projectName(get(), p));
        if (diff) audit(diff.action, taskEntity(id, prev), diff.details);
      },
      addTask: (t) => {
        set((s) => ({ addedTasks: [...s.addedTasks, t] }));
        const who = (t.assigneeIds ?? [t.assigneeId]).filter(Boolean).map((u) => personName(u).split(" ")[0]);
        const auto = t.seriesId && t.seriesId !== t.id;
        audit("task.create", taskEntity(t.id, t), [
          ...(auto ? ["Tekrarlayan işten yeni örnek"] : []),
          `Proje: ${projectName(get(), t.projectId)}`,
          ...(who.length ? [`Atanan: ${who.join(", ")}`] : []),
        ]);
      },
      updateTask: (id, patch) => {
        const prev = prevTask(get(), id);
        const diff = taskDiff(prev, patch, (p) => projectName(get(), p));
        if (diff) audit(diff.action, taskEntity(id, { ...prev, ...patch }), diff.details);
        set((s) => ({
          // İstemcide eklenen görev: değişiklik doğrudan kaydın kendisine (alan kaldırma da kalıcı olsun —
          // JSON "undefined" alanları atar, yama olarak tutulursa eski değer geri gelirdi)
          ...(s.addedTasks.some((t) => t.id === id)
            ? { addedTasks: s.addedTasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) }
            : { taskPatches: { ...s.taskPatches, [id]: { ...s.taskPatches[id], ...patch } } }),
          // Durum ayrı tutuluyor (sürükle-bırak); düzenleme ekranından gelirse onu da güncelle
          taskStatus: patch.status ? { ...s.taskStatus, [id]: patch.status } : s.taskStatus,
        }));
      },
      deleteTask: (id) => {
        audit("task.delete", taskEntity(id, prevTask(get(), id)));
        set((s) => ({ deletedTaskIds: [...new Set([...s.deletedTaskIds, id])] }));
      },
      restoreTask: (id) => {
        set((s) => ({ deletedTaskIds: s.deletedTaskIds.filter((x) => x !== id) }));
        audit("task.restore", taskEntity(id, prevTask(get(), id)), ["Silme geri alındı"]);
      },
      addProject: (p) => {
        set((s) => ({ addedProjects: [...s.addedProjects, p] }));
        audit("project.create", { type: "project", id: p.id, name: p.name }, [
          `Ekip: ${p.memberIds.map((u) => personName(u).split(" ")[0]).join(", ") || "—"}`,
        ]);
      },
      updateProject: (id, patch, details) => {
        set((s) =>
          s.addedProjects.some((p) => p.id === id)
            ? { addedProjects: s.addedProjects.map((p) => (p.id === id ? { ...p, ...patch } : p)) }
            : { projectPatches: { ...s.projectPatches, [id]: { ...s.projectPatches[id], ...patch } } },
        );
        if (details?.length) audit("project.update", { type: "project", id, name: projectName(get(), id) }, details);
      },
      addMember: (u) => {
        set((s) => ({ addedMembers: [...s.addedMembers, u] }));
        useAudit.setState((a) => ({ people: { ...a.people, [u.id]: u.name } }));
        audit("member.create", { type: "member", id: u.id, name: u.name }, [
          `${u.title} · ${u.role === "MANAGER" ? "Şube Müdürü" : "Çalışan"}`,
          u.email,
        ]);
      },
      updateMember: (id, patch) => {
        const before = {
          ...auditLookup<User>(id),
          ...get().addedMembers.find((u) => u.id === id),
          ...get().memberPatches[id],
        };
        const LABEL: Partial<Record<keyof User, string>> = {
          name: "Ad",
          email: "E-posta",
          title: "Unvan",
          role: "Rol",
          branchId: "Şube",
          avatar: "Avatar",
        };
        const details = (Object.keys(patch) as (keyof User)[])
          .filter((k) => LABEL[k] && patch[k] !== before[k])
          .map((k) =>
            k === "avatar" ? "Avatar değişti" : `${LABEL[k]}: ${String(before[k] ?? "—")} → ${String(patch[k] ?? "—")}`,
          );
        set((s) => ({ memberPatches: { ...s.memberPatches, [id]: { ...s.memberPatches[id], ...patch } } }));
        if (details.length) audit("member.update", { type: "member", id, name: memberName(get(), id) }, details);
      },
      removeMember: (id) => {
        audit("member.remove", { type: "member", id, name: memberName(get(), id) }, ["Ekipten çıkarıldı"]);
        set((s) => ({ removedMemberIds: [...new Set([...s.removedMemberIds, id])] }));
      },
      restoreMember: (id) => {
        set((s) => ({ removedMemberIds: s.removedMemberIds.filter((x) => x !== id) }));
        audit("member.restore", { type: "member", id, name: memberName(get(), id) }, ["Çıkarma geri alındı"]);
      },
      handOver: (id, plan, details) => {
        const s0 = get();
        const taskNext = new Map(
          plan.tasks.map((t) => [t.id, { assigneeId: t.assigneeIds[0], assigneeIds: t.assigneeIds }]),
        );
        const projNext = new Map(plan.projects.map((p) => [p.id, { memberIds: p.memberIds }]));
        // Geri alma için yalnızca dokunulan kayıtların önceki hâli (yama ya da istemcide eklenen kaydın kendisi)
        const prevTaskPatch = new Map([...taskNext.keys()].map((k) => [k, s0.taskPatches[k]]));
        const prevAddedTasks = s0.addedTasks.filter((t) => taskNext.has(t.id));
        const prevProjPatch = new Map([...projNext.keys()].map((k) => [k, s0.projectPatches[k]]));
        const prevAddedProjects = s0.addedProjects.filter((p) => projNext.has(p.id));
        const name = memberName(s0, id);

        set((s) => {
          const addedT = new Set(s.addedTasks.map((t) => t.id));
          const addedP = new Set(s.addedProjects.map((p) => p.id));
          const taskPatches = { ...s.taskPatches };
          for (const [k, v] of taskNext) if (!addedT.has(k)) taskPatches[k] = { ...taskPatches[k], ...v };
          const projectPatches = { ...s.projectPatches };
          for (const [k, v] of projNext) if (!addedP.has(k)) projectPatches[k] = { ...projectPatches[k], ...v };
          return {
            addedTasks: s.addedTasks.map((t) => (taskNext.has(t.id) ? { ...t, ...taskNext.get(t.id) } : t)),
            taskPatches,
            addedProjects: s.addedProjects.map((p) => (projNext.has(p.id) ? { ...p, ...projNext.get(p.id) } : p)),
            projectPatches,
            removedMemberIds: [...new Set([...s.removedMemberIds, id])],
          };
        });
        audit("member.remove", { type: "member", id, name }, ["Ekipten çıkarıldı", ...details]);

        return () => {
          set((s) => {
            const restore = <V>(cur: Record<string, V>, prev: Map<string, V | undefined>) => {
              const out = { ...cur };
              for (const [k, v] of prev) {
                if (v) out[k] = v;
                else delete out[k];
              }
              return out;
            };
            return {
              addedTasks: s.addedTasks.map((t) => prevAddedTasks.find((x) => x.id === t.id) ?? t),
              taskPatches: restore(s.taskPatches, prevTaskPatch),
              addedProjects: s.addedProjects.map((p) => prevAddedProjects.find((x) => x.id === p.id) ?? p),
              projectPatches: restore(s.projectPatches, prevProjPatch),
              removedMemberIds: s.removedMemberIds.filter((x) => x !== id),
            };
          });
          audit("member.restore", { type: "member", id, name }, ["Çıkarma ve devir geri alındı"]);
        };
      },
      setAvatarPicker: (avatarPickerOpen) => set({ avatarPickerOpen }),
      toast: (text, tone = "success", action) => {
        const arm = (id: number) => {
          clearTimeout(toastTimers.get(id));
          toastTimers.set(
            id,
            setTimeout(() => get().dismiss(id), action ? 5200 : 3200),
          );
        };
        // Eylemsiz ve aynı metinli bildirim zaten ekrandaysa: yenisi açılmaz, sayısı artar
        const same = !action && get().toasts.find((t) => !t.action && t.text === text && t.tone === tone);
        if (same) {
          set((s) => ({ toasts: s.toasts.map((t) => (t.id === same.id ? { ...t, count: (t.count ?? 1) + 1 } : t)) }));
          arm(same.id);
          return;
        }
        const id = ++toastId;
        set((s) => {
          const next = [...s.toasts, { id, text, tone, action }];
          const drop = next.slice(0, Math.max(0, next.length - MAX_TOASTS));
          drop.forEach((t) => {
            clearTimeout(toastTimers.get(t.id));
            toastTimers.delete(t.id);
          });
          return { toasts: next.slice(-MAX_TOASTS) };
        });
        arm(id);
      },
      dismiss: (id) => {
        clearTimeout(toastTimers.get(id));
        toastTimers.delete(id);
        set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
      },
    }),
    {
      name: "gunce-workspace",
      // Sunucu çıktısıyla uyuşmazlık olmasın: AppShell açıldıktan sonra okunur
      skipHydration: true,
      // Yalnızca kalıcı veriler (paneller, bildirimler saklanmaz)
      partialize: (s) => ({
        addedTasks: s.addedTasks.map(stripUrls),
        taskStatus: s.taskStatus,
        taskPatches: Object.fromEntries(Object.entries(s.taskPatches).map(([k, v]) => [k, stripUrls(v)])),
        deletedTaskIds: s.deletedTaskIds,
        addedProjects: s.addedProjects,
        projectPatches: s.projectPatches,
        addedMembers: s.addedMembers,
        memberPatches: s.memberPatches,
        removedMemberIds: s.removedMemberIds,
        // Raporlar ve onaylar da yenilemede kaybolmasın (oturumluk önizleme adresleri saklanmaz)
        addedReports: s.addedReports.map((r) => ({
          ...r,
          attachments: r.attachments.map((a) => (a.url?.startsWith("blob:") ? { ...a, url: undefined } : a)),
        })),
        reportPatches: s.reportPatches,
      }),
    },
  ),
);

/** Sunucudan gelen raporları istemci değişiklikleriyle birleştirir. */
export function useMergedReports(server: DailyReport[]) {
  const added = useWorkspace((s) => s.addedReports);
  const patches = useWorkspace((s) => s.reportPatches);
  useEffect(() => auditRegister(server), [server]);
  // En yeni üstte: tarayıcıda eklenen raporlar (ör. dünkü) sunucudakilerin önüne değil, tarihine göre yerleşir
  const all = [...added, ...server].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return all.map((r) => {
    const p = patches[r.id];
    if (!p) return r;
    return {
      ...r,
      status: p.status ?? r.status,
      comments: [...r.comments, ...(p.comments ?? [])],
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
  useEffect(() => auditRegister(server), [server]);
  return [...server, ...added]
    .filter((t) => !deleted.includes(t.id))
    .map((t) => ({ ...t, ...patches[t.id], status: status[t.id] ?? patches[t.id]?.status ?? t.status }));
}

/** Sunucudaki projeler + istemcide oluşturulanlar (aşama vb. değişiklikler uygulanmış). */
export function useMergedProjects<P extends Project>(server: P[], extend: (p: Project) => P) {
  const added = useWorkspace((s) => s.addedProjects);
  const patches = useWorkspace((s) => s.projectPatches);
  useEffect(() => auditRegister(server), [server]);
  return [...server, ...added.filter((a) => !server.some((p) => p.id === a.id)).map(extend)].map((p) =>
    patches[p.id] ? { ...p, ...patches[p.id] } : p,
  );
}

/** Tek proje: sunucudaki hâli + bu tarayıcıdaki değişiklikler. */
export function useMergedProject<P extends Project>(server: P): P {
  const patch = useWorkspace((s) => s.projectPatches[server.id]);
  const added = useWorkspace((s) => s.addedProjects.find((p) => p.id === server.id));
  return { ...server, ...added, ...patch };
}

/** Sunucudaki kişiler + eklenenler; düzenlemeler uygulanmış, çıkarılanlar hariç. */
export function useMergedUsers<U extends Pick<User, "id" | "name">>(server: U[], extend: (u: User) => U) {
  const added = useWorkspace((s) => s.addedMembers);
  const patches = useWorkspace((s) => s.memberPatches);
  const removed = useWorkspace((s) => s.removedMemberIds);
  useEffect(() => auditRegister(server), [server]);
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
