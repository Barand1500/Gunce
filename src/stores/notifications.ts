"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Notification } from "@/server/types";

/**
 * Bildirimlerin okundu / silindi durumu (tarayıcıda).
 * TODO(Aşama 1): `Notification.readAt` / `dismissedAt` alanlarına yazılacak.
 */
type State = {
  /** Sunucuda okunmamış ama burada okundu sayılanlar */
  read: string[];
  /** Sunucuda okunmuş ama "okunmadı yap" denenler */
  unread: string[];
  removed: string[];
  markRead: (ids: string[]) => void;
  markUnread: (id: string) => void;
  remove: (id: string) => void;
  restore: (id: string) => void;
};

export const useNotifState = create<State>()(
  persist(
    (set) => ({
      read: [],
      unread: [],
      removed: [],
      markRead: (ids) =>
        set((s) => ({
          read: [...new Set([...s.read, ...ids])],
          unread: s.unread.filter((x) => !ids.includes(x)),
        })),
      markUnread: (id) =>
        set((s) => ({ read: s.read.filter((x) => x !== id), unread: [...new Set([...s.unread, id])] })),
      remove: (id) => set((s) => ({ removed: [...new Set([...s.removed, id])] })),
      restore: (id) => set((s) => ({ removed: s.removed.filter((x) => x !== id) })),
    }),
    { name: "gunce-notifs", skipHydration: true },
  ),
);

/** Sunucudan gelen bildirimler + tarayıcıdaki okundu/silindi durumu */
export function useNotifications(server: Notification[]) {
  const { read, unread, removed } = useNotifState();
  const items = server
    .filter((n) => !removed.includes(n.id))
    .map((n) => ({ ...n, read: unread.includes(n.id) ? false : n.read || read.includes(n.id) }));
  return { items, unreadCount: items.filter((n) => !n.read).length };
}
