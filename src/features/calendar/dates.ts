/** Takvim için küçük tarih yardımcıları (yerel saat; "YYYY-MM-DD" anahtarları). */

export const MONTHS = [
  "Ocak",
  "Şubat",
  "Mart",
  "Nisan",
  "Mayıs",
  "Haziran",
  "Temmuz",
  "Ağustos",
  "Eylül",
  "Ekim",
  "Kasım",
  "Aralık",
];
export const MONTHS_SHORT = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
/** Pazartesi ile başlar */
export const WEEKDAYS = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
export const WEEKDAYS_SHORT = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];

const pad = (n: number) => String(n).padStart(2, "0");

/** Date → "YYYY-MM-DD" (yerel) */
export function ymd(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** "YYYY-MM-DD" → yerel gece yarısı */
export function parseYmd(s: string): Date {
  const [y, m, d] = s.slice(0, 10).split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function isYmd(s: string | undefined | null): s is string {
  return !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

export function addDaysYmd(s: string, n: number): string {
  return ymd(addDays(parseYmd(s), n));
}

export function addMonths(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth() + n, 1);
}

/** Pazartesi = 0 … Pazar = 6 */
export function weekdayIdx(d: Date): number {
  return (d.getDay() + 6) % 7;
}

export function startOfWeek(d: Date): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - weekdayIdx(x));
  return x;
}

/** Ay görünümü için 6×7 gün ızgarası (Pazartesi başlangıçlı) */
export function monthGrid(year: number, month: number): Date[] {
  const first = new Date(year, month, 1);
  const start = startOfWeek(first);
  const lastDay = new Date(year, month + 1, 0);
  const weeks = Math.ceil((weekdayIdx(first) + lastDay.getDate()) / 7);
  return Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i));
}

export function hhmm(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "YYYY-MM-DD" + "HH:MM" → ISO (yerel saatle) */
export function joinIso(day: string, time: string): string {
  const [h, m] = time.split(":").map(Number);
  const d = parseYmd(day);
  d.setHours(h || 0, m || 0, 0, 0);
  return d.toISOString();
}

/** "15 Aralık Salı" */
export function longDay(s: string): string {
  const d = parseYmd(s);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${WEEKDAYS[weekdayIdx(d)]}`;
}

/** "15 Ara" */
export function shortDay(s: string): string {
  const d = parseYmd(s);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

/** İki gün arasındaki fark (b − a, gün) */
export function dayDiff(a: string, b: string): number {
  return Math.round((parseYmd(b).getTime() - parseYmd(a).getTime()) / 86_400_000);
}

/**
 * Sayıya Türkçe "-e/-a" hâli ekini getirir: 1'ine, 2'sine, 3'üne, 6'sına, 9'una, 10'una, 20'sine, 30'una…
 * (Son okunan sözcüğe göre: bir, iki, üç, dört, beş, altı, yedi, sekiz, dokuz, on, yirmi, otuz)
 */
export function dativeOf(n: number): string {
  const last = n % 10;
  const tens = Math.floor((n % 100) / 10);
  const word = last
    ? ["", "bir", "iki", "üç", "dört", "beş", "altı", "yedi", "sekiz", "dokuz"][last]
    : ["", "on", "yirmi", "otuz", "kırk", "elli", "altmış", "yetmiş", "seksen", "doksan"][tens] || "yüz";
  const vowels = word.match(/[aeıioöuü]/g) ?? ["e"];
  const v = vowels[vowels.length - 1];
  const endsVowel = /[aeıioöuü]$/.test(word);
  const harmony = v === "a" || v === "ı" ? "ı" : v === "e" || v === "i" ? "i" : v === "o" || v === "u" ? "u" : "ü";
  const dat = v === "a" || v === "ı" || v === "o" || v === "u" ? "a" : "e";
  return `${n}'${endsVowel ? "s" : ""}${harmony}n${dat}`;
}
