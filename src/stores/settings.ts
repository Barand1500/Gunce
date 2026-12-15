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
/** chatDays: sohbet eklerinin ömrü (gün); 0 = süresiz */
export type Storage = { quotaGb: number; fileMb: number; videoMb: number; chatDays: number };
/** Bir günün özel saatleri ("HH:MM") */
export type DayHours = { start: string; end: string };
/**
 * Mesai: "HH:MM" saatleri, öğle arası dakika cinsinden, günler Pzt=0 … Paz=6.
 * exceptions: standarttan farklı çalışılan günler (ör. Cumartesi 09:00–15:00); yalnızca çalışılan günler için anlamlı.
 */
export type WorkHours = {
  start: string;
  end: string;
  lunchStart: string;
  lunchMin: number;
  days: number[];
  exceptions?: Partial<Record<number, DayHours>>;
};

/** O günün mesaisi (çalışılmıyorsa null): özel saat varsa o, yoksa standart */
export function hoursFor(work: WorkHours, day: number): DayHours | null {
  if (!work.days.includes(day)) return null;
  return work.exceptions?.[day] ?? { start: work.start, end: work.end };
}

/** Şube simgeleri (emoji): küçük, sıcak bir dokunuş */
export const BRANCH_ICONS = ["🎈", "🌊", "🏢", "🏭", "🏪", "🏔️", "☕", "💻", "🎨", "📦", "🚚", "🌳"] as const;
/**
 * Şube. Kişiler şubeye kullanıcı kaydındaki şube kimliğiyle (branchId) bağlıdır.
 * hours: şubeye özel mesai (yoksa şirketin saatleri). managerId: şube müdürü.
 */
export type Branch = {
  id: string;
  name: string;
  line: string;
  icon: string;
  managerId: string | null;
  hours: DayHours | null;
};
/** Şirket bilgileri. logo: küçültülmüş data URL (TODO(Aşama 3): dosya sunucuya yüklenecek) */
export type Company = {
  name: string;
  slogan: string;
  logo: string | null;
  address: string;
  phone: string;
  web: string;
  email: string;
};

/** Güvenlik: boşta kalınca kilit (dakika; 0 = hiç). TODO(Aşama 7): sunucu da aynı süreyi uygulayacak. */
export type Security = { idleMin: number };

type State = {
  smtp: Smtp;
  reminder: Reminder;
  reports: AutoReports;
  storage: Storage;
  work: WorkHours;
  antalya: boolean;
  company: Company;
  security: Security;
  branches: Branch[];
  setSmtp: (v: Smtp) => void;
  setReminder: (v: Reminder) => void;
  setReports: (v: AutoReports) => void;
  setStorage: (v: Storage) => void;
  setWork: (v: WorkHours) => void;
  setAntalya: (v: boolean) => void;
  setCompany: (v: Company) => void;
  setSecurity: (v: Security) => void;
  setBranches: (v: Branch[], details?: string[]) => void;
};

export const DEFAULT_SECURITY: Security = { idleMin: 60 };
/** "Boşta kalınca kilitle" seçenekleri (dakika); 0 = hiç */
export const IDLE_OPTIONS = [15, 30, 60, 240, 0];
export const idleLabel = (m: number) => (!m ? "Hiç" : m < 60 ? `${m} dk` : `${m / 60} saat`);

export const DEFAULT_STORAGE: Storage = { quotaGb: 20, fileMb: 25, videoMb: 100, chatDays: 30 };
/** Sohbet eki ömrü seçenekleri (gün); 0 = süresiz */
export const CHAT_DAYS = [3, 7, 15, 30, 60, 90, 0];
/** Tek dosya sınırı (MB): video için video sınırı, diğerleri (görsel dahil) için dosya sınırı */
export const limitMb = (st: Storage, kind: "IMAGE" | "VIDEO" | "FILE") => (kind === "VIDEO" ? st.videoMb : st.fileMb);
export const chatDaysLabel = (d: number) => (d ? `${d} gün` : "süresiz");
export const DEFAULT_WORK: WorkHours = {
  start: "09:00",
  end: "18:00",
  lunchStart: "12:30",
  lunchMin: 60,
  // Hafta içi 09:00–18:00, Cumartesi 09:00–15:00, Pazar tatil
  days: [0, 1, 2, 3, 4, 5],
  exceptions: { 5: { start: "09:00", end: "15:00" } },
};

export const DEFAULT_COMPANY: Company = {
  name: "GÜZEL Teknoloji",
  slogan: "Her gün, bir iz.",
  logo: null,
  address: "Nevşehir Merkez",
  phone: "",
  web: "guzelteknoloji.com",
  email: "info@guzelteknoloji.com",
};

export const DEFAULT_BRANCHES: Branch[] = [
  { id: "nev", name: "Nevşehir", line: "Yazılım ekibi", icon: "🎈", managerId: "u-mgr", hours: null },
  { id: "ant", name: "Antalya", line: "Merkez · patronun masası", icon: "🌊", managerId: null, hours: null },
];

const COMPANY_LABELS: Record<keyof Company, string> = {
  name: "Şirket adı",
  slogan: "Slogan",
  logo: "Logo",
  address: "Adres",
  phone: "Telefon",
  web: "Web sitesi",
  email: "E-posta",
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
        company: DEFAULT_COMPANY,
        security: DEFAULT_SECURITY,
        branches: DEFAULT_BRANCHES,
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
          const prev = get().storage;
          track("storage", "Depolama", prev, storage);
          if (prev.chatDays !== storage.chatDays)
            audit("settings.update", { type: "settings", id: "storage", name: "Depolama" }, [
              `Sohbet eklerinin ömrü: ${chatDaysLabel(prev.chatDays)} → ${chatDaysLabel(storage.chatDays)}`,
            ]);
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
        setCompany: (company) => {
          const prev = get().company;
          const changed = (Object.keys(COMPANY_LABELS) as (keyof Company)[]).filter((k) => prev[k] !== company[k]);
          if (changed.length)
            audit(
              "settings.update",
              { type: "settings", id: "company", name: "Şirket bilgileri" },
              changed.map((k) =>
                k === "logo"
                  ? company.logo
                    ? "Logo güncellendi"
                    : "Logo kaldırıldı"
                  : `${COMPANY_LABELS[k]}: ${prev[k] || "—"} → ${company[k] || "—"}`,
              ),
            );
          set({ company });
        },
        setBranches: (branches, details) => {
          if (details?.length) audit("settings.update", { type: "settings", id: "branches", name: "Şubeler" }, details);
          set({ branches });
        },
        setSecurity: (security) => {
          const prev = get().security;
          if (prev.idleMin !== security.idleMin)
            audit("settings.update", { type: "settings", id: "security", name: "Güvenlik" }, [
              `Boşta kalınca kilitle: ${idleLabel(prev.idleMin)} → ${idleLabel(security.idleMin)}`,
            ]);
          set({ security });
        },
      };
    },
    {
      name: "gunce-settings",
      skipHydration: true,
      // Eski kayıtlarda şirket bilgisi ve sohbet eki ömrü yoktu
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<State>;
        return {
          ...current,
          ...p,
          company: { ...DEFAULT_COMPANY, ...p.company },
          storage: { ...DEFAULT_STORAGE, ...p.storage },
          security: { ...DEFAULT_SECURITY, ...p.security },
          branches: p.branches?.length ? p.branches : DEFAULT_BRANCHES,
        };
      },
    },
  ),
);

export const GB = 1024 ** 3;
export const MB = 1024 ** 2;
