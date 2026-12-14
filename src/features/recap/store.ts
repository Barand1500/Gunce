"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { RecapPeriod } from "./data";

/**
 * Özet kartının durumu: hazırlanan son özet ve izlenip izlenmediği.
 * `skipHydration`: kart açıldıktan sonra tarayıcıdan okunur.
 */
type State = {
  period: RecapPeriod;
  /** Hazırlanmış özetin dönemi ve zamanı (ms) */
  prepared: { period: RecapPeriod; at: number } | null;
  /** Son izlenen özetin hazırlanma zamanı */
  seenAt: number;
  setPeriod: (p: RecapPeriod) => void;
  prepare: (p: RecapPeriod, at: number) => void;
  markSeen: () => void;
};

export const useRecap = create<State>()(
  persist(
    (set, get) => ({
      period: "week",
      // İlk açılışta haftalık özet hazır bekliyor
      prepared: { period: "week", at: 1 },
      seenAt: 0,
      setPeriod: (period) => set({ period }),
      prepare: (period, at) => set({ prepared: { period, at } }),
      markSeen: () => set({ seenAt: get().prepared?.at ?? 0 }),
    }),
    { name: "gunce-recap", skipHydration: true },
  ),
);
