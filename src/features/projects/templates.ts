"use client";

import { useEffect } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/**
 * Kayıtlı aşama şablonları — hazır yanıtlar gibi: şirket kendi şablonlarını oluşturur.
 * Bir projenin aşamaları "Şablon olarak kaydet" ile saklanır; yeni projede ya da aşaması
 * olmayan projede seçilir; adı değiştirilir, silinir.
 * TODO(Aşama 4): `MilestoneTemplate` tablosu (şirkete bağlı); yazma yetkisi patron/müdürde, Server Action ile.
 */
export type SavedTemplate = { id: string; label: string; steps: string[]; createdAt: string };

type State = {
  list: SavedTemplate[];
  save: (label: string, steps: string[]) => SavedTemplate;
  rename: (id: string, label: string) => void;
  remove: (id: string) => SavedTemplate | undefined;
  restore: (t: SavedTemplate) => void;
};

export const useTemplates = create<State>()(
  persist(
    (set, get) => ({
      list: [],
      save: (label, steps) => {
        const t: SavedTemplate = {
          id: `sab-${Date.now().toString(36)}`,
          label: label.trim().slice(0, 40),
          steps: steps.map((s) => s.trim()).filter(Boolean).slice(0, 20),
          createdAt: new Date().toISOString(),
        };
        // Aynı adla kaydedilen eskisinin yerine geçer
        set((s) => ({ list: [...s.list.filter((x) => x.label.toLocaleLowerCase("tr") !== t.label.toLocaleLowerCase("tr")), t] }));
        return t;
      },
      rename: (id, label) =>
        set((s) => ({ list: s.list.map((t) => (t.id === id && label.trim() ? { ...t, label: label.trim().slice(0, 40) } : t)) })),
      remove: (id) => {
        const t = get().list.find((x) => x.id === id);
        set((s) => ({ list: s.list.filter((x) => x.id !== id) }));
        return t;
      },
      restore: (t) => set((s) => (s.list.some((x) => x.id === t.id) ? s : { list: [...s.list, t] })),
    }),
    {
      name: "gunce-milestone-templates",
      skipHydration: true,
      storage: createJSONStorage(() => ({
        getItem: (n) => localStorage.getItem(n),
        setItem: (n, v) => {
          if (useTemplates.persist.hasHydrated()) localStorage.setItem(n, v);
        },
        removeItem: (n) => localStorage.removeItem(n),
      })),
      partialize: (s) => ({ list: s.list }),
    },
  ),
);

/** Kayıtlı şablonlar (depodan okunduktan sonra) */
export function useSavedTemplates() {
  useEffect(() => {
    void useTemplates.persist.rehydrate();
  }, []);
  return useTemplates((s) => s.list);
}
