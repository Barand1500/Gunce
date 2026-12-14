"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { settingsDiff } from "@/features/audit/diff";
import { audit } from "./audit";

/**
 * Sistem ayarları — tek kaynak. Dosyalar sayfası ve Ayarlar aynı değerleri okur.
 * TODO(Aşama 7): `Setting` tablosuna yazılacak; SMTP şifresi şifrelenerek saklanacak.
 * `skipHydration`: AppShell açıldıktan sonra tarayıcıdan okunur (hidrasyon uyuşmazlığı olmasın).
 */

export type Smtp = { host: string; port: string; user: string; pass: string; from: string };
export type Reminder = { on: boolean; time: string; days: number[]; inApp: boolean; byMail: boolean };
export type AutoReports = { daily: boolean; weekly: boolean };
export type Storage = { quotaGb: number; fileMb: number; videoMb: number };
/** Mesai: "HH:MM" saatleri, öğle arası dakika cinsinden, günler Pzt=0 … Paz=6 */
export type WorkHours = { start: string; end: string; lunchStart: string; lunchMin: number; days: number[] };

type State = {
  smtp: Smtp;
  reminder: Reminder;
  reports: AutoReports;
  storage: Storage;
  work: WorkHours;
  antalya: boolean;
  setSmtp: (v: Smtp) => void;
  setReminder: (v: Reminder) => void;
  setReports: (v: AutoReports) => void;
  setStorage: (v: Storage) => void;
  setWork: (v: WorkHours) => void;
  setAntalya: (v: boolean) => void;
};

export const DEFAULT_STORAGE: Storage = { quotaGb: 20, fileMb: 25, videoMb: 100 };
export const DEFAULT_WORK: WorkHours = {
  start: "09:00",
  end: "18:00",
  lunchStart: "12:30",
  lunchMin: 60,
  days: [0, 1, 2, 3, 4],
};

export const useSettings = create<State>()(
  persist(
    (set, get) => {
      /** Değişiklik varsa işlem geçmişine yaz (şifre değeri asla yazılmaz) */
      const track = (section: string, label: string, prev: object, next: object) => {
        const d = settingsDiff(section, prev as Record<string, unknown>, next as Record<string, unknown>);
        if (d.length) audit("settings.update", { type: "settings", id: section, name: label }, d);
      };
      return {
        smtp: {
          host: "mail.guzelteknoloji.com",
          port: "465",
          user: "gunce@guzelteknoloji.com",
          pass: "gizli-sifre",
          from: "Günce",
        },
        reminder: { on: true, time: "17:30", days: [0, 1, 2, 3, 4], inApp: true, byMail: false },
        reports: { daily: true, weekly: true },
        storage: DEFAULT_STORAGE,
        work: DEFAULT_WORK,
        antalya: false,
        setSmtp: (smtp) => {
          track("smtp", "E-posta (SMTP)", get().smtp, smtp);
          set({ smtp });
        },
        setReminder: (reminder) => {
          track("reminder", "Hatırlatmalar", get().reminder, reminder);
          set({ reminder });
        },
        setReports: (reports) => {
          track("reports", "Otomatik raporlar", get().reports, reports);
          set({ reports });
        },
        setStorage: (storage) => {
          track("storage", "Depolama", get().storage, storage);
          set({ storage });
        },
        setWork: (work) => {
          track("work", "Çalışma saatleri", get().work, work);
          set({ work });
        },
        setAntalya: (antalya) => {
          if (antalya !== get().antalya)
            audit("settings.update", { type: "settings", id: "branches", name: "Şubeler" }, [
              `Antalya satış modülü ${antalya ? "açıldı" : "kapatıldı"}`,
            ]);
          set({ antalya });
        },
      };
    },
    { name: "gunce-settings", skipHydration: true },
  ),
);

export const GB = 1024 ** 3;
export const MB = 1024 ** 2;
