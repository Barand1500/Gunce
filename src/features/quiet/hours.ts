/**
 * Sessiz saatler — "çalışanın akşamına saygı".
 *
 * Herkesin mesai saatleri vardır (ör. hafta içi 09:00–18:00). Mesai dışındaki birine yazılan mesaj
 * isterse sabah iletilir; hemen gönderilse bile bildirimi sabaha kadar bekler (Acil hariç).
 * Bu dosya saf hesaplar içerir: sunucuda da tarayıcıda da çalışır.
 */

export type WorkHours = {
  /** "09:00" */
  start: string;
  /** "18:00" */
  end: string;
  /** Çalışılan günler: 0 Pazar … 6 Cumartesi (Date.getDay) */
  days: number[];
};

export const DEFAULT_HOURS: WorkHours = { start: "09:00", end: "18:00", days: [1, 2, 3, 4, 5] };

/** Hafta Pazartesi'den başlar (gösterim sırası) */
export const WEEK = [1, 2, 3, 4, 5, 6, 0] as const;
export const DAY_SHORT: Record<number, string> = { 0: "Pz", 1: "Pt", 2: "Sa", 3: "Ça", 4: "Pe", 5: "Cu", 6: "Ct" };
const DAY_LONG = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];

export const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
export const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

/** Geçerli mi: başlangıç bitişten önce, en az bir gün */
export function validHours(h: WorkHours) {
  return HHMM.test(h.start) && HHMM.test(h.end) && toMin(h.start) < toMin(h.end) && h.days.length > 0;
}

/* ─── Türkçe ek: "10:00'da", "17:30'da", "13:00'te" ─────────── */

const ONES_HARD = new Set([3, 4, 5]); // üç, dört, beş → -te
const ONES_BACK = new Set([6, 9]); // altı, dokuz → -da
/** Sayının okunuşunun son hecesine göre bulunma eki */
function locativeOf(n: number) {
  if (n === 0) return "da"; // sıfır
  const ones = n % 10;
  if (ones === 0) {
    const tens = Math.floor(n / 10) % 10;
    // on → da, yirmi → de, otuz → da, kırk → ta, elli → de
    return ({ 1: "da", 2: "de", 3: "da", 4: "ta", 5: "de" } as Record<number, string>)[tens] ?? "de";
  }
  if (ONES_HARD.has(ones)) return "te";
  if (ONES_BACK.has(ones)) return "da";
  return "de"; // bir, iki, yedi, sekiz
}

/** "10:00" → "10:00'da" (saat tam ise saate, değilse dakikaya göre) */
export function atTime(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  return `${hhmm}'${locativeOf(m === 0 ? h : m)}`;
}

/** İyelik eki: Elif → Elif'in, Burak → Burak'ın, Emre → Emre'nin, Selin → Selin'in */
export function possessive(name: string) {
  const vowels = name.toLocaleLowerCase("tr").match(/[aeıioöuü]/g);
  const last = vowels?.at(-1) ?? "e";
  const v = { a: "ı", ı: "ı", e: "i", i: "i", o: "u", u: "u", ö: "ü", ü: "ü" }[last] ?? "i";
  const endsVowel = /[aeıioöuü]$/i.test(name);
  return `${name}'${endsVowel ? "n" : ""}${v}n`;
}

/* ─── Mesai durumu ─────────────────────────────────────── */

export type Shift = {
  /** Şu an mesaide mi */
  on: boolean;
  /** Mesai dışıysa neden */
  why?: "after" | "before" | "dayoff";
  /** Bir sonraki mesai başlangıcı (mesaideyse: şimdi) */
  next: Date;
  /** "yarın sabah 09:00'da", "bugün 13:00'te", "Pazartesi 09:00'da" */
  nextLabel: string;
};

function at(base: Date, hhmm: string, addDays = 0) {
  const d = new Date(base);
  d.setDate(d.getDate() + addDays);
  const [h, m] = hhmm.split(":").map(Number);
  d.setHours(h, m, 0, 0);
  return d;
}

export function shift(h: WorkHours, now: Date): Shift {
  const mins = now.getHours() * 60 + now.getMinutes();
  const today = h.days.includes(now.getDay());
  const s = toMin(h.start);
  const e = toMin(h.end);
  if (today && mins >= s && mins < e) return { on: true, next: now, nextLabel: "şimdi" };

  // Bir sonraki çalışma gününün başı
  let add = today && mins < s ? 0 : 1;
  for (let i = 0; i < 8 && !h.days.includes(new Date(now.getFullYear(), now.getMonth(), now.getDate() + add).getDay()); i++) add++;
  const next = at(now, h.start, add);
  const morning = s < 12 * 60;
  const nextLabel =
    add === 0
      ? `${morning ? "bu sabah" : "bugün"} ${atTime(h.start)}`
      : add === 1
        ? `yarın ${morning ? "sabah " : ""}${atTime(h.start)}`
        : `${DAY_LONG[next.getDay()]} ${atTime(h.start)}`;
  return { on: false, why: !today ? "dayoff" : mins < s ? "before" : "after", next, nextLabel };
}

/** "Elif'in mesaisi 10:00'da bitti." */
export function offLine(name: string, h: WorkHours, sh: Shift) {
  if (sh.on) return "";
  if (sh.why === "after") return `${possessive(name)} mesaisi ${atTime(h.end)} bitti.`;
  if (sh.why === "before") return `${possessive(name)} mesaisi ${atTime(h.start)} başlıyor.`;
  return `Bugün ${possessive(name)} çalışma günü değil.`;
}

/** Kısa durum: "mesai dışında · yarın sabah 09:00'da döner" */
export function offShort(sh: Shift) {
  return sh.on ? "" : `mesai dışında · ${sh.nextLabel} başlar`;
}

/** "Pt–Cu · 09:00–18:00" */
export function hoursLabel(h: WorkHours) {
  const d = [...h.days].sort((a, b) => WEEK.indexOf(a as (typeof WEEK)[number]) - WEEK.indexOf(b as (typeof WEEK)[number]));
  const idx = d.map((x) => WEEK.indexOf(x as (typeof WEEK)[number]));
  const run = idx.every((v, i) => i === 0 || v === idx[i - 1] + 1);
  const days = d.length === 7 ? "Her gün" : run && d.length > 2 ? `${DAY_SHORT[d[0]]}–${DAY_SHORT[d.at(-1)!]}` : d.map((x) => DAY_SHORT[x]).join(", ");
  return `${days} · ${h.start}–${h.end}`;
}
