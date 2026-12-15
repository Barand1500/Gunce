"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * Hesabım — kişisel bilgiler ve tercihler (tarayıcıda, kişi kimliğine göre).
 * Şifreler ASLA burada tutulmaz; yalnızca "en son ne zaman değişti" bilgisi.
 * TODO(Aşama 1): kullanıcı kaydına ve `Session` tablosuna Server Action ile yazılacak.
 * `skipHydration`: sayfa açıldıktan sonra okunur (hidrasyon uyuşmazlığı olmasın).
 */

export type Identity = { name: string; title: string; phone: string };
export type Prefs = { sound: boolean; nudge: boolean; weekly: boolean };

export const DEFAULT_PREFS: Prefs = { sound: true, nudge: true, weekly: false };

type State = {
  identity: Record<string, Partial<Identity>>;
  prefs: Record<string, Prefs>;
  /** Kapatılan oturum kimlikleri */
  closed: Record<string, string[]>;
  /** Şifrenin son değiştiği an (ms) */
  pwChanged: Record<string, number>;
  /** Patrona iletilen e-posta değişikliği isteği (yeni adres + an) */
  emailRequest: Record<string, { email: string; at: number }>;
  setIdentity: (userId: string, v: Partial<Identity>) => void;
  setPrefs: (userId: string, v: Prefs) => void;
  closeSessions: (userId: string, ids: string[]) => void;
  reopenSessions: (userId: string, ids: string[]) => void;
  markPassword: (userId: string, at: number) => void;
  setEmailRequest: (userId: string, v: { email: string; at: number } | null) => void;
};

export const useAccount = create<State>()(
  persist(
    (set) => ({
      identity: {},
      prefs: {},
      closed: {},
      pwChanged: {},
      emailRequest: {},
      setIdentity: (id, v) => set((s) => ({ identity: { ...s.identity, [id]: { ...s.identity[id], ...v } } })),
      setPrefs: (id, v) => set((s) => ({ prefs: { ...s.prefs, [id]: v } })),
      closeSessions: (id, ids) =>
        set((s) => ({ closed: { ...s.closed, [id]: [...new Set([...(s.closed[id] ?? []), ...ids])] } })),
      reopenSessions: (id, ids) =>
        set((s) => ({ closed: { ...s.closed, [id]: (s.closed[id] ?? []).filter((x) => !ids.includes(x)) } })),
      markPassword: (id, at) => set((s) => ({ pwChanged: { ...s.pwChanged, [id]: at } })),
      setEmailRequest: (id, v) =>
        set((s) => {
          const next = { ...s.emailRequest };
          if (v) next[id] = v;
          else delete next[id];
          return { emailRequest: next };
        }),
    }),
    { name: "gunce-account", skipHydration: true },
  ),
);
