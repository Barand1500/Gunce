"use client";

import { create } from "zustand";
import type { Mood } from "@/features/tour/mascot";
import type { GuniAction } from "./brain";

export type GuniMessage = {
  id: number;
  from: "me" | "guni";
  text: string;
  mood?: Mood;
  actions?: GuniAction[];
  /** Daktilo efekti bitti mi (yeniden açılınca tekrar yazmasın) */
  typed?: boolean;
};

/** Güni sohbeti — yalnızca bu oturumda (sayfa yenilenince sıfırlanır). */
type State = {
  open: boolean;
  /** Bu oturumda panel en az bir kez açıldı mı (düğmedeki "söyleyecek bir şeyim var" noktası) */
  seen: boolean;
  messages: GuniMessage[];
  typing: boolean;
  setOpen: (v: boolean) => void;
  push: (m: Omit<GuniMessage, "id">) => void;
  markTyped: (id: number) => void;
  setTyping: (v: boolean) => void;
  clear: () => void;
};

let seq = 0;

export const useGuni = create<State>()((set) => ({
  open: false,
  seen: false,
  messages: [],
  typing: false,
  setOpen: (open) => set((s) => ({ open, seen: s.seen || open })),
  push: (m) => set((s) => ({ messages: [...s.messages, { ...m, id: ++seq }] })),
  markTyped: (id) => set((s) => ({ messages: s.messages.map((m) => (m.id === id ? { ...m, typed: true } : m)) })),
  setTyping: (typing) => set({ typing }),
  clear: () => set({ messages: [], typing: false }),
}));
