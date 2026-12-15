"use client";

import { useEffect, useMemo } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useShell } from "@/components/shell/shell-context";
import type { Notification } from "@/server/types";
import { mockThanks, type Thanks } from "./data";

/**
 * Bu tarayıcıdan gönderilen teşekkürler (veritabanı gelene kadar).
 * TODO(Aşama 1): sunucuya yazılacak, herkes kendine geleni görecek.
 */
type State = {
  sent: Thanks[];
  send: (t: Thanks) => void;
};

export const useThanksStore = create<State>()(
  persist(
    (set) => ({
      sent: [],
      send: (t) => set((s) => ({ sent: [...s.sent, t].slice(-300) })),
    }),
    { name: "gunce-thanks", skipHydration: true },
  ),
);

let hydrated = false;

/** Örnek + gönderilen tüm teşekkürler, yeniden eskiye */
export function useThanks() {
  const { now } = useShell();
  const sent = useThanksStore((s) => s.sent);
  useEffect(() => {
    if (hydrated) return;
    hydrated = true;
    void useThanksStore.persist.rehydrate();
  }, []);
  return useMemo(
    () => [...mockThanks(now), ...sent].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
    [now, sent],
  );
}

/** Bakan kişiye gelen teşekkürler — bildirim olarak */
export function useThanksNotifications(): Notification[] {
  const { viewer, users, now } = useShell();
  const all = useThanks();
  return useMemo(() => {
    const day = Date.parse(now) - 24 * 3_600_000;
    return all
      .filter((t) => t.toId === viewer.id && t.fromId !== viewer.id)
      .map((t) => {
        const from = users.find((u) => u.id === t.fromId)?.name ?? "Bir arkadaşın";
        return {
          id: `thanks-${t.id}`,
          type: "THANKS" as const,
          title: `${from.split(" ")[0]} sana teşekkür etti`,
          body: t.taskTitle ? `${t.text} · ${t.taskTitle}` : t.text,
          href: `/ekip/${viewer.id}#tesekkurler`,
          createdAt: t.createdAt,
          // Örnekler bir günden eskiyse okunmuş sayılır
          read: t.id.startsWith("th-") && Date.parse(t.createdAt) < day,
        };
      });
  }, [all, viewer.id, users, now]);
}
