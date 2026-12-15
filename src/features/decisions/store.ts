"use client";

import { useEffect, useMemo } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Decision } from "./types";

/**
 * Karar defteri — tarayıcıda mühürlenen kararlar ve kaldırılan örnekler.
 * Proje verisi gibi şimdilik bu tarayıcıda saklanır.
 * TODO(Aşama 4): `Decision` tablosu; mühürleme/kaldırma Server Action ile, yetki sunucuda
 * (konuşmanın üyesi mühürler; mühürleyen ya da projeyi yöneten kaldırır), proje görünürlüğü scope'tan.
 */
type State = {
  added: Decision[];
  /** Kaldırılan kararların kimlikleri (sunucudaki örnekler dahil) */
  removed: string[];
  mark: (d: Decision) => void;
  unmark: (id: string) => void;
  /** Geri al: kaldırılanı geri getirir */
  restore: (d: Decision) => void;
};

export const useDecisionStore = create<State>()(
  persist(
    (set) => ({
      added: [],
      removed: [],
      mark: (d) =>
        set((s) => ({
          added: [...s.added.filter((x) => x.id !== d.id && (!d.messageId || x.messageId !== d.messageId)), d],
          removed: s.removed.filter((id) => id !== d.id),
        })),
      unmark: (id) => set((s) => ({ removed: s.removed.includes(id) ? s.removed : [...s.removed, id] })),
      restore: (d) =>
        set((s) => ({
          removed: s.removed.filter((id) => id !== d.id),
          added: s.added.some((x) => x.id === d.id) || d.id.startsWith("dec-") ? s.added : [...s.added, d],
        })),
    }),
    {
      name: "gunce-decisions",
      skipHydration: true,
      // Depodan okunmadan önce yapılan bir yazma saklananı ezmesin
      storage: createJSONStorage(() => ({
        getItem: (n) => localStorage.getItem(n),
        setItem: (n, v) => {
          if (useDecisionStore.persist.hasHydrated()) localStorage.setItem(n, v);
        },
        removeItem: (n) => localStorage.removeItem(n),
      })),
      partialize: (s) => ({ added: s.added.slice(-500), removed: s.removed }),
    },
  ),
);

/** Sunucudaki örnekler + bu tarayıcıda mühürlenenler, kaldırılanlar hariç; en yeni karar önce. */
export function useDecisions(seeds: Decision[]) {
  useEffect(() => {
    void useDecisionStore.persist.rehydrate();
  }, []);
  const added = useDecisionStore((s) => s.added);
  const removed = useDecisionStore((s) => s.removed);
  return useMemo(() => {
    const byId = new Map<string, Decision>();
    for (const d of [...seeds, ...added]) byId.set(d.id, d);
    // Aynı mesaj iki kez mühürlenmez: en son mühür geçerli
    const byMsg = new Map<string, Decision>();
    const out: Decision[] = [];
    for (const d of byId.values()) {
      if (removed.includes(d.id)) continue;
      if (d.messageId) {
        const prev = byMsg.get(d.messageId);
        if (prev && prev.markedAt >= d.markedAt) continue;
        byMsg.set(d.messageId, d);
      }
      out.push(d);
    }
    const kept = out.filter((d) => !d.messageId || byMsg.get(d.messageId) === d);
    return kept.sort((a, b) => b.decidedAt.localeCompare(a.decidedAt));
  }, [seeds, added, removed]);
}
