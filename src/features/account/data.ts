import type { Role } from "@/server/types";

/*
 * ⚠️ ÖRNEK VERİ — Hesabım sayfası için.
 * TODO(Aşama 1): telefon, işe başlama tarihi, oturumlar ve son giriş kullanıcı kaydından / `Session` tablosundan okunacak.
 */

const D = 86_400_000;
const H = 3_600_000;

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Şirkete katılış tarihi (ay hassasiyetinde yeter) */
const JOINED: Record<string, string> = {
  "u-owner": "2013-03-01",
  "u-mgr": "2018-09-03",
  "u-ahmet": "2022-02-14",
  "u-elif": "2021-06-01",
  "u-burak": "2023-10-02",
  "u-zeynep": "2024-04-15",
  "u-can": "2020-11-09",
  "u-selin": "2025-08-18",
};

export function joinedAt(userId: string) {
  return JOINED[userId] ?? "2024-01-02";
}

/** "ekipte 4. yılın" / "ekipte 5. ayın" */
export function tenurePhrase(userId: string, nowIso: string) {
  const months = Math.max(
    0,
    Math.floor((Date.parse(nowIso) - Date.parse(joinedAt(userId))) / (30.44 * D)),
  );
  if (months < 12) return { n: months + 1, unit: "ayın" };
  return { n: Math.floor(months / 12) + 1, unit: "yılın" };
}

export function defaultPhone(userId: string) {
  const h = hash(userId);
  const p = (n: number, len: number) => String(n % 10 ** len).padStart(len, "0");
  return `05${p(h, 2)}${p(h >> 3, 3)}${p(h >> 7, 2)}${p(h >> 11, 2)}`;
}

/** 05321234567 → "0532 123 45 67" */
export function formatPhone(raw: string) {
  const d = raw.replace(/\D/g, "").slice(0, 11);
  return [d.slice(0, 4), d.slice(4, 7), d.slice(7, 9), d.slice(9, 11)].filter(Boolean).join(" ");
}

export type DeviceKind = "desktop" | "laptop" | "phone" | "tablet";
export type Session = {
  id: string;
  kind: DeviceKind;
  name: string;
  place: string;
  /** Son görülme (ISO); bu cihaz için yok */
  lastSeen?: string;
  current?: boolean;
};

const POOL: Omit<Session, "id" | "lastSeen">[] = [
  { kind: "phone", name: "Android telefon · Günce", place: "Antalya" },
  { kind: "phone", name: "iPhone · Safari", place: "İstanbul" },
  { kind: "laptop", name: "MacBook · Chrome", place: "Ankara" },
  { kind: "tablet", name: "iPad · Safari", place: "Nevşehir" },
  { kind: "desktop", name: "Ofis bilgisayarı · Chrome", place: "Nevşehir" },
];
const AGO = [2 * H, 26 * H, 3 * D + 5 * H, 9 * D, 17 * D];

/** Kişiye özel, her istekte aynı oturum listesi (bu cihaz hariç) */
export function otherSessions(userId: string, nowIso: string): Session[] {
  const h = hash(userId);
  const count = 2 + (h % 2);
  const t = Date.parse(nowIso);
  return Array.from({ length: count }, (_, i) => {
    const s = POOL[(h + i * 2) % POOL.length];
    return { ...s, id: `s-${userId}-${i}`, lastSeen: new Date(t - AGO[(h + i) % AGO.length] - i * 7 * H).toISOString() };
  }).sort((a, b) => Date.parse(b.lastSeen!) - Date.parse(a.lastSeen!));
}

/** Son giriş: bugün sabah, şubenin şehrinden */
export function lastLogin(userId: string, nowIso: string) {
  const h = hash(userId);
  const d = new Date(nowIso);
  d.setHours(8, 10 + (h % 45), 0, 0);
  if (d.getTime() > Date.parse(nowIso)) d.setDate(d.getDate() - 1);
  return d.toISOString();
}

/** Şifre en son ne zaman değişti (örnek) */
export function passwordChangedAt(userId: string, nowIso: string) {
  return new Date(Date.parse(nowIso) - (40 + (hash(userId) % 120)) * D).toISOString();
}

export const ROLE_SCOPE: Record<Role, string> = {
  OWNER: "Her şeyi görürsün: ekip, ayarlar, işlem geçmişi.",
  MANAGER: "Ekibini görürsün; raporları onaylar, canlı takibi açarsın.",
  EMPLOYEE: "Kendi işini, ekibin akışını ve sohbeti görürsün.",
};

export const BRANCH_CITY: Record<string, string> = { nev: "Nevşehir", ant: "Antalya" };
