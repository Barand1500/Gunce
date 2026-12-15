"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * Rapor taslağı tercihleri — kişi başına, bu tarayıcıda.
 * - off: "Her gün önerme" (taslak yalnızca istenince, defterin altındaki düğmeyle çıkar)
 * - dismissed: "Kendim yazacağım" denen gün (o gün bir daha kendiliğinden çıkmaz)
 * TODO(Aşama 1): kullanıcı tercihlerine yazılacak.
 */

type Pref = { off?: boolean; dismissed?: string };

type State = {
  byUser: Record<string, Pref>;
  setOff: (userId: string, off: boolean) => void;
  dismiss: (userId: string, day: string) => void;
};

export const useDraftPrefs = create<State>()(
  persist(
    (set) => ({
      byUser: {},
      setOff: (userId, off) => set((s) => ({ byUser: { ...s.byUser, [userId]: { ...s.byUser[userId], off } } })),
      dismiss: (userId, day) =>
        set((s) => ({ byUser: { ...s.byUser, [userId]: { ...s.byUser[userId], dismissed: day } } })),
    }),
    { name: "gunce-report-draft", skipHydration: true },
  ),
);
