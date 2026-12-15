"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * Özet dosyasının sayfalarına kalemle düşülen notlar.
 * Noktalar sayfa boyutuna oranlıdır (0–1): sayfa büyüyüp küçülse de çizim yerinde kalır.
 * Renk token adıyla saklanır; açık/koyu temada kendi tonuyla çizilir.
 * TODO(Aşama 6): sunucuya, dönem + sayfa + kişi anahtarıyla yazılacak.
 */

export type PenTool = "pen" | "marker";
/** Kalem renkleri: yalnızca token adları */
export type InkToken = "paper-ink" | "chart-1" | "chart-3" | "chart-4" | "sunset-3";

export type Stroke = {
  id: string;
  tool: PenTool;
  ink: InkToken;
  /** Sayfa genişliğine oranlı kalınlık */
  w: number;
  /** x0,y0,x1,y1… (0–1) */
  pts: number[];
};

type State = {
  pages: Record<string, Stroke[]>;
  add: (key: string, s: Stroke) => void;
  /** Silgi: verilen kimlikleri kaldırır, kaldırılanları döndürür (geri almak için) */
  remove: (key: string, ids: string[]) => Stroke[];
  restore: (key: string, strokes: Stroke[]) => void;
  clear: (key: string) => Stroke[];
};

export const useRecapNotes = create<State>()(
  persist(
    (set, get) => ({
      pages: {},
      add: (key, s) => set((st) => ({ pages: { ...st.pages, [key]: [...(st.pages[key] ?? []), s] } })),
      remove: (key, ids) => {
        const all = get().pages[key] ?? [];
        const gone = all.filter((s) => ids.includes(s.id));
        if (gone.length) set((st) => ({ pages: { ...st.pages, [key]: all.filter((s) => !ids.includes(s.id)) } }));
        return gone;
      },
      restore: (key, strokes) =>
        set((st) => {
          const have = new Set((st.pages[key] ?? []).map((s) => s.id));
          return { pages: { ...st.pages, [key]: [...(st.pages[key] ?? []), ...strokes.filter((s) => !have.has(s.id))] } };
        }),
      clear: (key) => {
        const gone = get().pages[key] ?? [];
        set((st) => ({ pages: { ...st.pages, [key]: [] } }));
        return gone;
      },
    }),
    { name: "gunce-recap-notes", skipHydration: true },
  ),
);

export const noteKey = (period: string, pageId: string) => `${period}:${pageId}`;
