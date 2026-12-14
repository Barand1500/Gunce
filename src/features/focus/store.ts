"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * Odak modu — "kafamı kaldırmıyorum".
 *  • `mine`: bu tarayıcıdaki kişinin odağı (saklanır). `until: null` = ben kapatana kadar.
 *  • `others`: ekipten odakta olanlar. Şimdilik gösterim verisi; açılışta FocusProvider doldurur.
 * TODO(Aşama 1): odak durumu sunucuya yazılacak, herkes birbirinkini canlı görecek.
 */
export type FocusSession = { startedAt: number; until: number | null };

type State = {
  mine: FocusSession | null;
  others: Record<string, FocusSession>;
  start: (minutes: number | null) => void;
  stop: () => FocusSession | null;
  setOthers: (o: Record<string, FocusSession>) => void;
};

export const useFocus = create<State>()(
  persist(
    (set, get) => ({
      mine: null,
      others: {},
      start: (minutes) => {
        const now = Date.now();
        set({ mine: { startedAt: now, until: minutes == null ? null : now + minutes * 60_000 } });
      },
      stop: () => {
        const prev = get().mine;
        set({ mine: null });
        return prev;
      },
      setOthers: (others) => set({ others }),
    }),
    { name: "gunce-focus", skipHydration: true, partialize: (s) => ({ mine: s.mine }) },
  ),
);

/** Seçenekler: dakika (null = ben kapatana kadar) */
export const FOCUS_OPTIONS: { minutes: number | null; label: string; hint: string }[] = [
  { minutes: 25, label: "25 dk", hint: "Kısa bir koşu" },
  { minutes: 50, label: "50 dk", hint: "Derin iş" },
  { minutes: 90, label: "90 dk", hint: "Uzun dalış" },
  { minutes: null, label: "∞", hint: "Ben kapatana kadar" },
];

/** Gösterim: ekipten odakta olanlar (dakika cinsinden kalan / başlayalı) */
export const MOCK_FOCUS: { userId: string; leftMin: number | null; sinceMin: number }[] = [
  { userId: "u-ahmet", leftMin: 32, sinceMin: 18 },
  { userId: "u-zeynep", leftMin: null, sinceMin: 41 },
];

/** Bir kişinin odağı (kendisi için `mine`, diğerleri için `others`) */
export function useFocusOf(userId: string | undefined, viewerId: string): FocusSession | null {
  return useFocus((s) => (!userId ? null : userId === viewerId ? s.mine : (s.others[userId] ?? null)));
}

/** "32 dk", "1 sa 5 dk" */
export function focusMinutes(ms: number) {
  const m = Math.max(1, Math.round(ms / 60_000));
  if (m < 60) return `${m} dk`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} sa ${r} dk` : `${h} sa`;
}

/** Geri sayım "24:13" / ileri sayım */
export function clock(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}
