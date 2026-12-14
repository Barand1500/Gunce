import type { Heat, HeatDay } from "@/server/mock/heat";

const D = 86_400_000;

/** Yeni katılan kişi: henüz iz yok — son `n` gün boş kare. */
export function emptyDays(nowIso: string, n: number): HeatDay[] {
  const sod = new Date(nowIso).setHours(0, 0, 0, 0);
  return Array.from({ length: n }, (_, i) => ({ date: new Date(sod - (n - 1 - i) * D).toISOString(), count: 0 }));
}

export function emptyHeat(nowIso: string): Heat {
  return {
    days: emptyDays(nowIso, 26 * 7),
    hours: Array.from({ length: 7 }, () => Array(12).fill(0) as number[]),
    streak: 0,
    longest: 0,
    total: 0,
    active: 0,
    peak: 13,
  };
}
