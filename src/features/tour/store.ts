"use client";

import { create } from "zustand";

/** Rehber bir kez bitince (ya da atlanınca) bu anahtar yazılır. */
export const TOUR_DONE_KEY = "gunce-tour-done";

/**
 * idle    → rehber kapalı
 * pending → ilk ziyarette açılmak üzere (hatırlatma kartı bu sırada bekler)
 * open    → rehber ekranda
 */
type Status = "idle" | "pending" | "open";

type State = {
  status: Status;
  step: number;
  setPending: () => void;
  start: () => void;
  go: (step: number) => void;
  finish: () => void;
};

export const useTour = create<State>()((set) => ({
  status: "idle",
  step: 0,
  setPending: () => set((s) => (s.status === "idle" ? { status: "pending" } : s)),
  start: () => set({ status: "open", step: 0 }),
  go: (step) => set({ step }),
  finish: () => {
    try {
      localStorage.setItem(TOUR_DONE_KEY, "1");
    } catch {}
    set({ status: "idle", step: 0 });
  },
}));

/** Rehber açıkken ya da açılmak üzereyken diğer açılır kartlar beklesin. */
export function useTourBusy() {
  return useTour((s) => s.status !== "idle");
}

/** Rehberi baştan başlat (profil menüsü, Ctrl K). */
export function startTour() {
  useTour.getState().start();
}
