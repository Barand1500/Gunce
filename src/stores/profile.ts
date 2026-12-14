"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * Kişisel tercihler (tarayıcıda saklanır). Şimdilik seçilen avatar.
 * TODO(Aşama 1): avatar seçimi kullanıcı kaydına yazılacak.
 * `skipHydration`: sunucu çıktısıyla uyuşmazlık olmasın diye AppShell açıldıktan sonra okunur.
 */
type State = {
  /** kişi adı → avatar kimliği */
  avatars: Record<string, string>;
  setAvatar: (name: string, id: string) => void;
};

export const useProfile = create<State>()(
  persist(
    (set) => ({
      avatars: {},
      setAvatar: (name, id) => set((s) => ({ avatars: { ...s.avatars, [name]: id } })),
    }),
    { name: "gunce-profile", skipHydration: true },
  ),
);
