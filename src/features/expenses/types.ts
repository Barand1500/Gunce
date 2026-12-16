/**
 * Harcamalar — ortak tipler ve yardımcılar (sunucu ve tarayıcı).
 *
 * İki tür harcama var:
 *  • CARD   — şirket kartıyla yapılan harcama. Kartı taşıyan (ya da patron) girer; onay gerekmez (RECORDED).
 *  • POCKET — kendi cebinden yapılan masraf. Çalışan girer, patron / şube müdürü onaylar, sonra "ödendi" işaretlenir.
 *
 * Para HER YERDE kuruş cinsinden tam sayıdır (kayan nokta yok). Ekranda tr-TR TRY, PDF'te "1.234,50 TL".
 * Kart numarası ASLA tutulmaz: yalnızca son 4 hane (SKT, CVV gibi alanlar da yok).
 */

export type ExpenseKind = "CARD" | "POCKET";
/** CARD: RECORDED · POCKET: SUBMITTED → APPROVED → PAID (ya da REJECTED → düzeltilip yeniden SUBMITTED) */
export type ExpenseStatus = "RECORDED" | "SUBMITTED" | "APPROVED" | "REJECTED" | "PAID";

export const CARD_COLORS = ["chart-1", "chart-3", "chart-4", "chart-5", "chart-2", "ink"] as const;
export type CardColor = (typeof CARD_COLORS)[number];

export type CompanyCard = {
  id: string;
  /** "Yazılım kartı" gibi kısa ad */
  name: string;
  /** Yalnızca son 4 hane */
  last4: string;
  color: CardColor;
  holderId: string;
  branchId: string;
  /** Aylık limit (kuruş); yoksa limitsiz */
  monthlyLimit?: number;
  active: boolean;
  /** Gönderilmiş limit uyarıları: "2026-12:80", "2026-12:100" (her eşik ayda bir kez) */
  limitAlerts: string[];
  createdAt: string;
  updatedAt: string;
};

export type Expense = {
  id: string;
  kind: ExpenseKind;
  cardId?: string;
  /** Harcamayı yapan (kartlıda kartı taşıyan, ceptende masrafı yapan) */
  userId: string;
  /** Kaydı giren (patron başkası adına kart harcaması girebilir) */
  createdById: string;
  /** Kuruş */
  amount: number;
  /** "YYYY-MM-DD" */
  date: string;
  merchant: string;
  category: string;
  note?: string;
  receiptId?: string;
  status: ExpenseStatus;
  decidedById?: string;
  decidedAt?: string;
  decisionNote?: string;
  paidById?: string;
  paidAt?: string;
  createdAt: string;
  updatedAt: string;
};

/** Tarayıcıya giden hal: fişin kendisi değil, yalnızca var/yok bilgisi */
export type ExpenseView = Omit<Expense, "receiptId"> & { receipt: boolean };

export type MonthClose = {
  /** "YYYY-MM" */
  month: string;
  closedAt?: string;
  closedById?: string;
  reopenedAt?: string;
  reopenedById?: string;
};

export const isClosed = (m?: MonthClose | null) => !!m?.closedAt && (!m.reopenedAt || m.reopenedAt < m.closedAt);

export type Category = { id: string; label: string; emoji: string; custom?: boolean };

export const BASE_CATEGORIES: Category[] = [
  { id: "yemek", label: "Yemek", emoji: "🍽️" },
  { id: "yol", label: "Yol", emoji: "🚕" },
  { id: "yazilim", label: "Yazılım", emoji: "💻" },
  { id: "ofis", label: "Ofis", emoji: "📎" },
  { id: "temsil", label: "Temsil", emoji: "🤝" },
  { id: "diger", label: "Diğer", emoji: "🧾" },
];

/** Zarfa giren harcama: kartlılar + onaylanmış/ödenmiş cepten masraflar (bekleyen ve reddedilen girmez) */
export const counts = (e: Pick<Expense, "status">) =>
  e.status === "RECORDED" || e.status === "APPROVED" || e.status === "PAID";

export const STATUS_LABEL: Record<ExpenseStatus, string> = {
  RECORDED: "Kartla",
  SUBMITTED: "Onay bekliyor",
  APPROVED: "Ödenecek",
  REJECTED: "Geri çevrildi",
  PAID: "Ödendi",
};

/* ─── Para ─────────────────────────────────────────────── */

const TRY = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });
const TRY0 = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 });
const NUM = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Ekran: "₺1.234,50" */
export const formatTRY = (kurus: number) => TRY.format(kurus / 100);
/** Ekran, kuruşsuz: "₺1.235" */
export const formatTRY0 = (kurus: number) => TRY0.format(Math.round(kurus / 100));
/** PDF/CSV (yazı tipinde ₺ yok): "1.234,50 TL" */
export const formatTL = (kurus: number) => `${NUM.format(kurus / 100)} TL`;
/** CSV sayısı: "1234,50" (Excel tr-TR sayı olarak okur) */
export const plainAmount = (kurus: number) => (kurus / 100).toFixed(2).replace(".", ",");

/** Kullanıcının yazdığı tutar → kuruş. "1.234,50", "1234,5", "1234.50", "₺ 85" … Geçersizse null. */
export function parseAmount(raw: string): number | null {
  let s = raw.replace(/[\s₺]|TL|tl/g, "");
  if (!s) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/\.\d{3}$/.test(s) || (s.match(/\./g)?.length ?? 0) > 1) s = s.replace(/\./g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const k = Math.round(Number(s) * 100);
  return Number.isFinite(k) && k > 0 ? k : null;
}

/** Tutar ekranda yazılırken: 123456 → "1.234,56" */
export const amountInput = (kurus: number) => NUM.format(kurus / 100);

/**
 * Yazılırken biçimlenen tutar: "1223123" → "1.223.123", "1234,5" → "1.234,5". Ondalık ayırıcı virgül
 * (en fazla 2 hane); yazılan noktalar binlik sayılıp atılır, binlikleri alan kendisi koyar.
 */
export function typingAmount(raw: string): string {
  const s = raw.replace(/[^\d,]/g, "");
  const comma = s.indexOf(",");
  const int = (comma < 0 ? s : s.slice(0, comma)).replace(/^0+(?=\d)/, "").slice(0, 9);
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  if (comma < 0) return grouped;
  return `${grouped || "0"},${s
    .slice(comma + 1)
    .replace(/,/g, "")
    .slice(0, 2)}`;
}

/** Kart numarası kuralı: yalnızca 4 hane */
export const LAST4 = /^\d{4}$/;

/* ─── Ay ───────────────────────────────────────────────── */

export const MONTH_NAMES = [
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

export const isMonth = (s: unknown): s is string => typeof s === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
export const isDay = (s: unknown): s is string =>
  typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T12:00:00Z`));
export const monthOf = (day: string) => day.slice(0, 7);
/** "2026-12" → "Aralık 2026" */
export const monthLabel = (m: string) => `${MONTH_NAMES[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;
/** "2026-12" → "Aralık" */
export const monthName = (m: string) => MONTH_NAMES[Number(m.slice(5, 7)) - 1];
export function shiftMonth(m: string, delta: number) {
  const d = new Date(Number(m.slice(0, 4)), Number(m.slice(5, 7)) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
/** "2026-12-05" → "5 Ara" */
export const shortDay = (day: string) =>
  `${Number(day.slice(8, 10))} ${MONTH_NAMES[Number(day.slice(5, 7)) - 1].slice(0, 3)}`;
export const localYmd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Kartın bu ayki harcaması (yalnızca kartlı kayıtlar) */
export const cardSpent = (
  cardId: string,
  month: string,
  list: Pick<Expense, "cardId" | "date" | "amount" | "kind">[],
) =>
  list.reduce((s, e) => (e.kind === "CARD" && e.cardId === cardId && monthOf(e.date) === month ? s + e.amount : s), 0);
