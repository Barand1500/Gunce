/**
 * Masam › Yapılacaklar: Türkçe doğal dil ayrıştırıcı.
 *
 * "yarın 15:00 müşteriyi ara" → { title: "Müşteriyi ara", due: "2026-12-16", time: "15:00" }
 * Saf fonksiyon: tarayıcı saatine dokunmaz, `now` dışarıdan gelir (test edilebilir, hidrasyon dostu).
 * Tarihler Türkiye saatine göre "YYYY-MM-DD" anahtarıdır.
 */

export const TZ = "Europe/Istanbul";
const DAY = 86_400_000;

export type Chip = { kind: "date" | "time"; label: string };
export type Parsed = { title: string; due?: string; time?: string; chips: Chip[] };

/* ── Tarih anahtarı yardımcıları ───────────────────────────── */

/** Bir anın Türkiye saatine göre gün anahtarı */
export function keyOf(d: Date | number | string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(
    new Date(d),
  );
}
/** Türkiye saatine göre "HH:MM" */
export function hhmmOf(d: Date | number | string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(
    new Date(d),
  );
}
const noon = (key: string) => new Date(`${key}T12:00:00Z`);
export function addDays(key: string, n: number) {
  return new Date(noon(key).getTime() + n * DAY).toISOString().slice(0, 10);
}
/** 0 = pazar … 6 = cumartesi */
export const weekdayOf = (key: string) => noon(key).getUTCDay();
export function diffDays(a: string, b: string) {
  return Math.round((noon(a).getTime() - noon(b).getTime()) / DAY);
}

const WD_SHORT = ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];
const MONTH_SHORT = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];

/** "Bugün", "Yarın", "Dün", ya da "Cum 18 Ara" */
export function dayLabelOf(key: string, today: string) {
  const d = diffDays(key, today);
  if (d === 0) return "Bugün";
  if (d === 1) return "Yarın";
  if (d === -1) return "Dün";
  const dt = noon(key);
  return `${WD_SHORT[dt.getUTCDay()]} ${dt.getUTCDate()} ${MONTH_SHORT[dt.getUTCMonth()]}`;
}

/* ── Sözlük ────────────────────────────────────────────────── */

const L = "\\p{L}\\p{N}";
const B = `(?<![${L}])`; // kelime başı
const E = `(?![${L}])`; // kelime sonu
/** Günlere gelen ekler: cumaya, salıya, yarına, pazartesi günü, cuma'ya… */
const SUF = `(?:'?(?:ye|ya|e|a|de|da|te|ta|den|dan|ki|nde|nda|ne|na))?(?:\\s+günü|\\s+gunu)?`;

// Sıra önemli: "cumartesi" "cuma"dan, "pazartesi" "pazar"dan önce denenir
const WEEKDAYS: [string, number][] = [
  ["pazartesi", 1],
  ["salı|sali", 2],
  ["çarşamba|carsamba", 3],
  ["perşembe|persembe", 4],
  ["cumartesi", 6],
  ["cuma", 5],
  ["pazar", 0],
];
const WD_ALT = WEEKDAYS.map(([w]) => w).join("|");
const wdIndex = (word: string) => {
  for (const [w, i] of WEEKDAYS) if (new RegExp(`^(?:${w})`, "u").test(word)) return i;
  return -1;
};
const WD_ORDERED = WD_ALT;

const NUM: Record<string, number> = {
  bir: 1,
  iki: 2,
  üç: 3,
  uc: 3,
  dört: 4,
  dort: 4,
  beş: 5,
  bes: 5,
  altı: 6,
  alti: 6,
  yedi: 7,
  sekiz: 8,
  dokuz: 9,
  on: 10,
};
const NUM_ALT = Object.keys(NUM).join("|");
const toNum = (s: string) => (/^\d+$/.test(s) ? Number(s) : (NUM[s] ?? 0));

const MONTHS = ["ocak", "şubat", "mart", "nisan", "mayıs", "haziran", "temmuz", "ağustos", "eylül", "ekim", "kasım", "aralık"];
const MONTHS_ASCII = ["ocak", "subat", "mart", "nisan", "mayis", "haziran", "temmuz", "agustos", "eylul", "ekim", "kasim", "aralik"];
const MONTH_ALT = [...MONTHS, ...MONTHS_ASCII].join("|");
const monthIndex = (w: string) => {
  const i = MONTHS.indexOf(w);
  return i >= 0 ? i : MONTHS_ASCII.indexOf(w);
};

const pad = (n: number) => String(n).padStart(2, "0");

/* ── Ayrıştırıcı ───────────────────────────────────────────── */

type Span = [number, number];

export function parseTodo(input: string, now: Date | number | string): Parsed {
  const today = keyOf(now);
  const nowHm = hhmmOf(now);
  // Türkçe küçük harf: "İ"→"i", "I"→"ı" (uzunluk korunur, böylece konumlar orijinalle aynı kalır)
  const s = input.toLocaleLowerCase("tr-TR");
  const used: Span[] = [];
  const free = (a: number, b: number) => used.every(([x, y]) => b <= x || a >= y);
  /** İlk serbest eşleşmeyi bulur ve alanı "kullanıldı" diye işaretler */
  const take = (re: RegExp): RegExpExecArray | null => {
    const g = new RegExp(re.source, "gu");
    let m: RegExpExecArray | null;
    while ((m = g.exec(s))) {
      if (m[0].length && free(m.index, m.index + m[0].length)) {
        used.push([m.index, m.index + m[0].length]);
        return m;
      }
      if (!m[0].length) g.lastIndex++;
    }
    return null;
  };

  let due: string | undefined;
  let time: string | undefined;
  let soft = false; // "akşam" gibi yaklaşık saat

  /* Saat — önce açık saatler */
  let m = take(new RegExp(`${B}(?:saat\\s+)?([01]?\\d|2[0-3])[:.]([0-5]\\d)(?:'?(?:te|ta|de|da|da))?${E}`));
  if (m) time = `${pad(Number(m[1]))}:${m[2]}`;
  if (!time) {
    m = take(new RegExp(`${B}saat\\s+([01]?\\d|2[0-3])(?:'?(?:te|ta|de|da|da))?${E}`));
    if (!m) m = take(new RegExp(`${B}([01]?\\d|2[0-3])'?(?:te|ta|de|da)${E}`));
    if (m) {
      let h = Number(m[1]);
      if (h >= 1 && h < 8) h += 12; // "saat 3" → 15:00 (mesai saatleri)
      time = `${pad(h)}:00`;
    }
  }

  /* Tarih */
  // haftaya + gün → gelecek haftanın o günü (hafta pazartesi başlar)
  m = take(new RegExp(`${B}haftaya\\s+(${WD_ORDERED})${SUF}${E}`));
  if (m) {
    const wd = wdIndex(m[1]);
    const mondayThis = addDays(today, -((weekdayOf(today) + 6) % 7));
    due = addDays(mondayThis, 7 + ((wd + 6) % 7));
  }
  if (!due && (m = take(new RegExp(`${B}(?:haftaya|gelecek\\s+hafta|önümüzdeki\\s+hafta)${E}`)))) due = addDays(today, 7);
  if (!due && (m = take(new RegExp(`${B}(${NUM_ALT}|\\d{1,3})\\s+(gün|gun|hafta)\\s+(?:sonra|içinde|icinde)${E}`)))) {
    const n = toNum(m[1]);
    if (n > 0) due = addDays(today, m[2] === "hafta" ? n * 7 : n);
  }
  if (!due && (m = take(new RegExp(`${B}(?:öbür\\s*gün|obur\\s*gun|ertesi\\s+gün)${SUF}${E}`)))) due = addDays(today, 2);
  if (!due && (m = take(new RegExp(`${B}(?:yarın|yarin)${SUF}${E}`)))) due = addDays(today, 1);
  if (!due && (m = take(new RegExp(`${B}(?:bugün|bugun)${SUF}${E}`)))) due = today;
  if (!due && (m = take(new RegExp(`${B}(?:hafta\\s*sonu)${SUF}${E}`)))) {
    const wd = weekdayOf(today);
    due = wd === 6 || wd === 0 ? today : addDays(today, 6 - wd);
  }
  if (!due && (m = take(new RegExp(`${B}ay\\s*sonu${SUF}${E}`)))) {
    const d = noon(today);
    const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0, 12));
    due = last.toISOString().slice(0, 10);
  }
  if (!due && (m = take(new RegExp(`${B}(\\d{1,2})\\s+(${MONTH_ALT})${SUF}${E}`)))) {
    const day = Number(m[1]);
    const mi = monthIndex(m[2]);
    if (day >= 1 && day <= 31 && mi >= 0) {
      const y = noon(today).getUTCFullYear();
      let k = `${y}-${pad(mi + 1)}-${pad(day)}`;
      if (k < today) k = `${y + 1}-${pad(mi + 1)}-${pad(day)}`;
      due = k;
    }
  }
  if (!due && (m = take(new RegExp(`${B}(\\d{1,2})/(\\d{1,2})${E}`)))) {
    const day = Number(m[1]);
    const mon = Number(m[2]);
    if (day >= 1 && day <= 31 && mon >= 1 && mon <= 12) {
      const y = noon(today).getUTCFullYear();
      let k = `${y}-${pad(mon)}-${pad(day)}`;
      if (k < today) k = `${y + 1}-${pad(mon)}-${pad(day)}`;
      due = k;
    }
  }
  if (!due && (m = take(new RegExp(`${B}(${WD_ORDERED})${SUF}${E}`)))) {
    const wd = wdIndex(m[1]);
    due = addDays(today, (wd - weekdayOf(today) + 7) % 7);
  }

  /* Yaklaşık saatler (açık saat yoksa) */
  if (!time) {
    const words: [string, string][] = [
      ["öğleden\\s+sonra|ogleden\\s+sonra", "14:00"],
      ["akşamüstü|aksamustu", "17:00"],
      ["sabah", "09:00"],
      ["öğlen|öğle|oglen|ogle", "12:30"],
      ["akşam|aksam", "18:00"],
      ["gece", "21:00"],
    ];
    for (const [w, t] of words) {
      m = take(new RegExp(`${B}(?:${w})(?:'?(?:a|e|ya|ye|ın|in|leyin|layın|ki))?${E}`));
      if (m) {
        time = t;
        soft = true;
        break;
      }
    }
  }

  // Yalnızca saat verildiyse: geçmediyse bugün, geçtiyse yarın
  if (time && !due) due = time > nowHm ? today : addDays(today, 1);

  /* Başlık: tanınan parçaları çıkar */
  let title = "";
  let i = 0;
  for (const [a, b] of [...used].sort((x, y) => x[0] - y[0])) {
    title += input.slice(i, a) + " ";
    i = b;
  }
  title += input.slice(i);
  title = title
    .replace(/\s+/g, " ")
    .replace(/^[\s,.;:–—-]+|[\s,.;:–—-]+$/g, "")
    .trim();
  if (!title) title = input.trim();
  title = title.charAt(0).toLocaleUpperCase("tr-TR") + title.slice(1);

  const chips: Chip[] = [];
  if (due) chips.push({ kind: "date", label: dayLabelOf(due, today) });
  if (time) chips.push({ kind: "time", label: soft ? `${time} civarı` : time });

  return { title, due, time, chips };
}
