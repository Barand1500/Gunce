/**
 * İzinler — ortak tipler ve saf yardımcılar (sunucu ve tarayıcı).
 *
 * Bir izin dilekçesi: kim, hangi tür, hangi günler (tam gün ya da tek günlük yarım gün), kısa bir not.
 * Gün sayısı yalnızca İŞ GÜNLERİNDEN hesaplanır: hafta sonu ve resmî tatiller düşülür, arifeler yarım sayılır.
 * Yalnızca yıllık izin "gün kumbarası"ndan düşer; mazeret, sağlık ve ücretsiz izin kumbaraya dokunmaz.
 *
 * Tarihler "YYYY-MM-DD" (saat dilimi kaymasın).
 */

export type LeaveKind = "ANNUAL" | "EXCUSE" | "SICK" | "UNPAID";
export type LeaveStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
/** FULL: tam gün(ler) · AM: sabah yarım gün · PM: öğleden sonra yarım gün (yalnızca tek gün) */
export type LeavePart = "FULL" | "AM" | "PM";

export type Leave = {
  id: string;
  userId: string;
  kind: LeaveKind;
  start: string;
  end: string;
  part: LeavePart;
  /** İş günü sayısı (0,5'in katları) — dilekçe yazılırken hesaplanır, sonradan değişmez */
  days: number;
  note?: string;
  status: LeaveStatus;
  decidedById?: string;
  decidedAt?: string;
  decisionNote?: string;
  createdAt: string;
  updatedAt: string;
};

export const KINDS: { id: LeaveKind; label: string; short: string; emoji: string; hint: string }[] = [
  { id: "ANNUAL", label: "Yıllık izin", short: "Yıllık", emoji: "🌴", hint: "Kumbarandan düşer." },
  {
    id: "EXCUSE",
    label: "Mazeret izni",
    short: "Mazeret",
    emoji: "📮",
    hint: "Düğün, taşınma, resmî işler. Kumbaraya dokunmaz.",
  },
  {
    id: "SICK",
    label: "Sağlık raporu",
    short: "Rapor",
    emoji: "🩹",
    hint: "Raporlu günler. Ayrıntısı yalnızca yöneticine görünür.",
  },
  { id: "UNPAID", label: "Ücretsiz izin", short: "Ücretsiz", emoji: "🗓️", hint: "Kumbaraya dokunmaz." },
];
export const kindOf = (k: LeaveKind) => KINDS.find((x) => x.id === k)!;

export const STATUS_LABEL: Record<LeaveStatus, string> = {
  PENDING: "Bekliyor",
  APPROVED: "Onaylandı",
  REJECTED: "Geri çevrildi",
  CANCELLED: "Geri çekildi",
};

/** Yeni bir kişinin yıllık izin hakkı (patron/müdür kişi başına değiştirebilir) */
export const DEFAULT_ALLOWANCE = 14;
export const MAX_ALLOWANCE = 60;
/** Tek dilekçede en fazla kaç takvim günü */
export const MAX_SPAN = 62;

export const isYmd = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);

export function localYmd(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
const parse = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d, 12);
};
export const addDays = (s: string, n: number) => {
  const d = parse(s);
  d.setDate(d.getDate() + n);
  return localYmd(d);
};
export const spanDays = (a: string, b: string) =>
  Math.round((parse(b).getTime() - parse(a).getTime()) / 86_400_000) + 1;

/** Resmî tatil: tam gün (half yoksa) ya da yarım gün (arife) */
export type HolidayLike = { day: string; half?: boolean; name?: string };

/**
 * İş günü sayısı. Hafta sonu (Cmt/Paz) sayılmaz; tam günlük resmî tatil sayılmaz, arife yarım sayılır.
 * Yarım günlük dilekçe (AM/PM) tek gündür: o gün iş günüyse 0,5.
 */
export function workdays(start: string, end: string, part: LeavePart, holidays: HolidayLike[]): number {
  const hol = new Map(holidays.map((h) => [h.day, h]));
  const weight = (day: string) => {
    const wd = parse(day).getDay();
    if (wd === 0 || wd === 6) return 0;
    const h = hol.get(day);
    if (!h) return 1;
    return h.half ? 0.5 : 0;
  };
  if (part !== "FULL") return Math.min(0.5, weight(start));
  let n = 0;
  for (let d = start, i = 0; d <= end && i <= MAX_SPAN; d = addDays(d, 1), i++) n += weight(d);
  return n;
}

/** "3 gün", "yarım gün", "1,5 gün" */
export function daysLabel(n: number) {
  if (n === 0.5) return "yarım gün";
  return `${String(n).replace(".", ",")} gün`;
}

const MONTHS = [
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
const WD = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];

/** "12 Ocak" */
export function dayMonth(s: string) {
  const d = parse(s);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}
/** "12 Ocak Pazartesi" */
export function longDay(s: string) {
  return `${dayMonth(s)} ${WD[parse(s).getDay()]}`;
}
/** "12–14 Ocak", "30 Ocak – 2 Şubat", "12 Ocak · öğleden sonra" */
export function rangeLabel(l: Pick<Leave, "start" | "end" | "part">) {
  const a = parse(l.start);
  const b = parse(l.end);
  if (l.part !== "FULL") return `${dayMonth(l.start)} · ${l.part === "AM" ? "sabah" : "öğleden sonra"}`;
  if (l.start === l.end) return dayMonth(l.start);
  if (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear())
    return `${a.getDate()}–${b.getDate()} ${MONTHS[a.getMonth()]}`;
  return `${dayMonth(l.start)} – ${dayMonth(l.end)}`;
}

/** Bir yılın kumbarası: hak, kullanılan (onaylı), bekleyen (onay bekleyen) yıllık izin günleri */
export function piggy(leaves: Leave[], userId: string, year: number, allowance: number) {
  const y = String(year);
  const annual = leaves.filter((l) => l.userId === userId && l.kind === "ANNUAL" && l.start.startsWith(y));
  const used = annual.filter((l) => l.status === "APPROVED").reduce((s, l) => s + l.days, 0);
  const pending = annual.filter((l) => l.status === "PENDING").reduce((s, l) => s + l.days, 0);
  return { allowance, used, pending, left: Math.max(0, allowance - used) };
}

/** Takvim, panel ve onay masası için: o gün izinde mi (onaylı) */
export const coversDay = (l: Pick<Leave, "start" | "end">, day: string) => l.start <= day && l.end >= day;
