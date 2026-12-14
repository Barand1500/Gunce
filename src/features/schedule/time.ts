import { TIME_ZONE } from "@/lib/utils";
import type { WorkHours } from "@/stores/settings";

/** "HH:MM" → gün içindeki saat (ondalıklı) */
export const hoursOf = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h + (m || 0) / 60;
};

/** Ondalıklı saat → "HH:MM" */
export const hhmm = (h: number) => {
  const total = Math.round(h * 60);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};

/** En yakın 15 dakikaya yuvarla */
export const snap = (h: number, stepMin = 15) => Math.round((h * 60) / stepMin) * (stepMin / 60);

/** İstanbul saatine göre gün anahtarı: "2026-12-14" */
export function dayKey(iso: string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

/**
 * Bugünün (nowIso'nun günü) belirli bir saatine ait ISO zaman.
 * Türkiye 2016'dan beri sabit UTC+3 kullanıyor (yaz saati yok).
 */
export function isoAt(nowIso: string, h: number) {
  return new Date(`${dayKey(nowIso)}T${hhmm(h)}:00+03:00`).toISOString();
}

/** Haftanın günü, Pazartesi = 0 … Pazar = 6 */
export function weekdayOf(iso: string) {
  const d = new Date(`${dayKey(iso)}T12:00:00+03:00`).getUTCDay();
  return (d + 6) % 7;
}

/** Mesai ayarından çizelgenin görünür aralığı ve bantları (saat cinsinden) */
export function workSpan(work: WorkHours) {
  const ws = hoursOf(work.start);
  const we = Math.max(ws + 1, hoursOf(work.end));
  const ls = hoursOf(work.lunchStart);
  return {
    /** Görünür aralık: mesaiden 1 saat önce → 1 saat sonra (tam saate yuvarlanır) */
    from: Math.max(0, Math.floor(ws - 1)),
    to: Math.min(24, Math.ceil(we + 1)),
    ws,
    we,
    ls,
    le: ls + work.lunchMin / 60,
  };
}

export type Span = ReturnType<typeof workSpan>;
