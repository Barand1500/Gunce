import { holidayOn, type Holiday } from "./holidays";
import { ymd, weekdayIdx } from "./dates";

/**
 * Maaş günü ayarı: ayın kaçında ödendiği (1–28) ya da "son" iş günü.
 * Yalnızca GÜN tutulur ve gösterilir — tutar hiçbir yerde yok.
 */
export type Payday = { day: number | "last"; enabled: boolean };

export const DEFAULT_PAYDAY: Payday = { day: 15, enabled: true };

export function normalizePayday(v: unknown): Payday {
  const o = (v && typeof v === "object" ? v : {}) as Partial<Payday>;
  const day =
    o.day === "last"
      ? "last"
      : Number.isInteger(o.day) && (o.day as number) >= 1 && (o.day as number) <= 31
        ? (o.day as number)
        : 15;
  return { day, enabled: o.enabled !== false };
}

/** O ayın maaş günü ("YYYY-MM-DD"); hafta sonuna ya da resmî tatile denk gelirse önceki iş gününe çekilir. */
export function paydayOf(
  p: Payday,
  year: number,
  month: number,
  /** Tatil araması (sunucudan gelen liste); verilmezse elle doğrulanmış liste */
  on: (day: string) => Holiday | undefined = holidayOn,
): string | null {
  if (!p.enabled) return null;
  const last = new Date(year, month + 1, 0).getDate();
  const d = new Date(year, month, p.day === "last" ? last : Math.min(p.day, last));
  for (let i = 0; i < 10; i++) {
    const key = ymd(d);
    const h = on(key);
    if (weekdayIdx(d) < 5 && (!h || h.half)) return key;
    d.setDate(d.getDate() - 1);
  }
  return ymd(d);
}

/** Bugünden sonraki (ya da bugünkü) ilk maaş günü */
export function nextPayday(p: Payday, today: string, on: (day: string) => Holiday | undefined = holidayOn): string | null {
  if (!p.enabled) return null;
  const [y, m] = today.split("-").map(Number);
  for (let i = 0; i < 3; i++) {
    const key = paydayOf(p, y, m - 1 + i, on);
    if (key && key >= today) return key;
  }
  return null;
}
