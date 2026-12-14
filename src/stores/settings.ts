"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * Sistem ayarları — tek kaynak. Dosyalar sayfası ve Ayarlar aynı değerleri okur.
 * TODO(Aşama 7): `Setting` tablosuna yazılacak; SMTP şifresi şifrelenerek saklanacak.
 * `skipHydration`: AppShell açıldıktan sonra tarayıcıdan okunur (hidrasyon uyuşmazlığı olmasın).
 */

export type Smtp = { host: string; port: string; user: string; pass: string; from: string };
export type Reminder = { on: boolean; time: string; days: number[]; inApp: boolean; byMail: boolean };
export type AutoReports = { daily: boolean; weekly: boolean };
export type Storage = { quotaGb: number; fileMb: number; videoMb: number };

type State = {
  smtp: Smtp;
  reminder: Reminder;
  reports: AutoReports;
  storage: Storage;
  antalya: boolean;
  setSmtp: (v: Smtp) => void;
  setReminder: (v: Reminder) => void;
  setReports: (v: AutoReports) => void;
  setStorage: (v: Storage) => void;
  setAntalya: (v: boolean) => void;
};

export const DEFAULT_STORAGE: Storage = { quotaGb: 20, fileMb: 25, videoMb: 100 };

export const useSettings = create<State>()(
  persist(
    (set) => ({
      smtp: { host: "mail.guzelteknoloji.com", port: "465", user: "gunce@guzelteknoloji.com", pass: "gizli-sifre", from: "Günce" },
      reminder: { on: true, time: "17:30", days: [0, 1, 2, 3, 4], inApp: true, byMail: false },
      reports: { daily: true, weekly: true },
      storage: DEFAULT_STORAGE,
      antalya: false,
      setSmtp: (smtp) => set({ smtp }),
      setReminder: (reminder) => set({ reminder }),
      setReports: (reports) => set({ reports }),
      setStorage: (storage) => set({ storage }),
      setAntalya: (antalya) => set({ antalya }),
    }),
    { name: "gunce-settings", skipHydration: true },
  ),
);

export const GB = 1024 ** 3;
export const MB = 1024 ** 2;
