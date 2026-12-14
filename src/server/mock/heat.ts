/**
 * ⚠️ ÖRNEK VERİ — kişi başı "Günce izi" (GitHub benzeri etkinlik haritası).
 * Gerçekte rapor ve tamamlanan görev zamanlarından hesaplanacak (Aşama 6).
 * Kişiye özel tohumla üretilir: her istekte aynı sonuç.
 */

const D = 86_400_000;

function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hashId = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Kişilik: kimi sabahçı, kimi öğleden sonra açılır */
const PEAK: Record<string, number> = { "u-mgr": 10, "u-ahmet": 14, "u-elif": 11, "u-burak": 16, "u-zeynep": 13, "u-can": 15, "u-selin": 10 };

export type HeatDay = { date: string; count: number };

export function heatFor(userId: string, sod: number, weeks = 26) {
  const rnd = seeded(hashId(userId));
  const peak = PEAK[userId] ?? 13;
  const days: HeatDay[] = [];
  const totalDays = weeks * 7;
  for (let i = totalDays - 1; i >= 0; i--) {
    const ms = sod - i * D;
    const wd = new Date(ms).getDay(); // 0 Pazar
    const weekend = wd === 0 || wd === 6;
    const r = rnd();
    let count = weekend ? (r < 0.8 ? 0 : Math.ceil(r * 2)) : r < 0.07 ? 0 : 1 + Math.floor(rnd() * 4 + (r > 0.85 ? 3 : 0));
    // Son haftalarda biraz daha yoğun (proje dönemi)
    if (i < 21 && !weekend) count += rnd() < 0.4 ? 1 : 0;
    if (i === 0) count = Math.min(count, 3);
    days.push({ date: new Date(ms).toISOString(), count });
  }

  // Seri: bugünden geriye, hafta sonlarını atlayarak
  let streak = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    const wd = new Date(days[i].date).getDay();
    if (wd === 0 || wd === 6) continue;
    if (days[i].count > 0) streak++;
    else break;
  }
  let longest = 0;
  let run = 0;
  for (const d of days) {
    const wd = new Date(d.date).getDay();
    if (wd === 0 || wd === 6) continue;
    run = d.count > 0 ? run + 1 : 0;
    longest = Math.max(longest, run);
  }

  // Haftanın günü (Pzt=0) × 2 saatlik dilim (00, 02, … 22)
  const hours = Array.from({ length: 7 }, (_, wd) =>
    Array.from({ length: 12 }, (_, b) => {
      const h = b * 2 + 1;
      const work = h >= 8 && h <= 19;
      const base = work ? 10 * Math.exp(-((h - peak) ** 2) / 14) + 2 : h >= 20 && h <= 23 ? 1 : 0;
      const weekendFactor = wd >= 5 ? 0.18 : wd === 4 ? 0.85 : 1;
      return Math.max(0, Math.round(base * weekendFactor + (rnd() - 0.4) * 2));
    }),
  );

  const total = days.reduce((a, d) => a + d.count, 0);
  const active = days.filter((d) => d.count > 0).length;
  return { days, hours, streak, longest, total, active, peak };
}

export type Heat = ReturnType<typeof heatFor>;
