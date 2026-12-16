"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * İşlem geçmişi — kim, neyi, ne zaman değiştirdi.
 * Veritabanı bağlanana kadar tarayıcıda tutulur (en fazla 1000 kayıt).
 * TODO(Aşama 1): kayıtlar sunucuda değiştirilemez (append-only) `AuditLog` tablosuna yazılacak;
 * aktör oturumdan gelecek, istemci kayıt silemeyecek.
 */

export type AuditEntityType =
  | "task"
  | "project"
  | "member"
  | "report"
  | "schedule"
  | "file"
  | "folder"
  | "settings"
  | "meet"
  | "release"
  | "expense"
  | "card"
  | "handbook"
  | "leave";

export type AuditAction =
  | "task.create"
  | "task.update"
  | "task.delete"
  | "task.restore"
  | "task.status"
  | "task.assign"
  | "task.comment"
  | "task.checklist"
  | "task.attach"
  | "project.create"
  | "project.update"
  | "member.create"
  | "member.update"
  | "member.remove"
  | "member.restore"
  | "member.view"
  | "member.viewEnd"
  | "member.twoFactorOn"
  | "member.twoFactorOff"
  | "member.profile"
  | "report.create"
  | "report.approve"
  | "report.changes"
  | "report.reopen"
  | "report.comment"
  | "schedule.create"
  | "schedule.update"
  | "schedule.delete"
  | "schedule.restore"
  | "file.upload"
  | "file.delete"
  | "folder.create"
  | "settings.update"
  | "meet.start"
  | "meet.end"
  | "release.create"
  | "release.delete"
  | "release.restore"
  | "release.share"
  | "expense.create"
  | "expense.update"
  | "expense.delete"
  | "expense.approve"
  | "expense.reject"
  | "expense.paid"
  | "card.create"
  | "card.update"
  | "expense.monthClose"
  | "expense.monthReopen"
  | "handbook.create"
  | "handbook.update"
  | "handbook.restore"
  | "handbook.delete"
  | "handbook.require"
  | "handbook.resign"
  | "handbook.owner"
  | "handbook.review"
  | "handbook.decision"
  | "handbook.route"
  | "leave.request"
  | "leave.cancel"
  | "leave.approve"
  | "leave.reject"
  | "leave.allowance"

export type AuditEntry = {
  id: string;
  /** ISO zaman */
  at: string;
  actorId: string;
  action: AuditAction;
  entity: { type: AuditEntityType; id: string; name: string };
  /** Kısa, insan okunur farklar: "Durum: Yapılıyor → İncelemede" */
  details: string[];
};

const MAX = 1000;

type State = {
  entries: AuditEntry[];
  actorId: string;
  /** Kişi adları (kayıttaki aktörü göstermek için; çıkarılan kişiler de okunabilsin) */
  people: Record<string, string>;
  setActor: (id: string, users: { id: string; name: string }[]) => void;
  log: (action: AuditAction, entity: AuditEntry["entity"], details?: string[]) => void;
};

export const useAudit = create<State>()(
  persist(
    (set, get) => ({
      entries: [],
      actorId: "",
      people: {},
      setActor: (actorId, users) => {
        const cur = get().people;
        const changed = users.some((u) => cur[u.id] !== u.name);
        set(
          changed
            ? { actorId, people: { ...cur, ...Object.fromEntries(users.map((u) => [u.id, u.name])) } }
            : { actorId },
        );
      },
      log: (action, entity, details = []) => {
        const s = get();
        const entry: AuditEntry = {
          id: `a${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
          at: new Date().toISOString(),
          actorId: s.actorId || "sistem",
          action,
          entity,
          details,
        };
        set({ entries: [entry, ...s.entries].slice(0, MAX) });
      },
    }),
    { name: "gunce-audit", skipHydration: true, partialize: (s) => ({ entries: s.entries, people: s.people }) },
  ),
);

/** Store dışından (diğer store eylemlerinin içinden) kayıt */
export const audit = (action: AuditAction, entity: AuditEntry["entity"], details?: string[]) =>
  useAudit.getState().log(action, entity, details);

/** Kişi adı (bilinmiyorsa kimlik) */
export const personName = (id: string) => useAudit.getState().people[id] ?? id;

/*
 * Ad kayıt defteri: sunucudan gelen görev/proje/rapor/dosya/blokların adları ve görevlerin son
 * bilinen hali store'larda yok (yalnızca yamalar var). Listeyi gösteren bileşenler burada kaydeder;
 * fark hesaplarken "önceki değer" buradan okunur. Bellek içi — yeniden çizdirmez.
 */
const registry = new Map<string, Record<string, unknown>>();

export function auditRegister(items: { id: string }[]) {
  for (const it of items) registry.set(it.id, it as Record<string, unknown>);
}
export function auditLookup<T = Record<string, unknown>>(id: string): Partial<T> | undefined {
  return registry.get(id) as Partial<T> | undefined;
}
