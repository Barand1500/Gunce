/**
 * El kitabı — "burada işler nasıl yürür?" sorusunun tek adresi.
 *
 * Bölümler > sayfalar. Sayfayı herkes yazar; her kayıt bir sürümdür (yazan, zaman, kısa not) ve geri alınabilir.
 * Önemli sayfalar "okunması gerekli" işaretlenir: çalışan sonunda imza atar; yönetici imzaları yenileyebilir.
 * Bu dosya hem sunucuda hem tarayıcıda kullanılır: yalnızca saf veri ve yardımcılar.
 */

export type HbSection = {
  id: string;
  title: string;
  emoji: string;
  order: number;
};

/** Sohbette mühürlenen bir karardan gelen kuralın kaynağı (sayfa gövdesinde `(karar:ID)` ile anılır) */
export type DecisionRef = {
  threadId?: string;
  messageId?: string;
  /** Konuşmanın üyeleri: "Konuşmada gör" bağlantısı yalnızca onlara gösterilir */
  memberIds?: string[];
  authorId: string;
  decidedAt: string;
};

export type HbPage = {
  id: string;
  sectionId: string;
  title: string;
  order: number;
  /** Gövde: sade yazım (bkz. markup.ts) */
  body: string;
  /** Son sürümün numarası (1'den başlar) */
  version: number;
  /** Sorumlu kişi: "Bunu kime sorarım?" ve tozlanma hatırlatması ona gider */
  ownerId?: string;
  /** Okunması gerekli: sonunda imza istenir */
  required: boolean;
  /** İmza dönemi: "imzalar yenilensin" denince artar; eski dönemin imzaları geçersiz olur */
  signEpoch: number;
  /** Yeni gelen rotasında mı, hangi sırada */
  onboarding: boolean;
  onboardingOrder: number;
  /** Son gözden geçirme (tozlanma buradan sayılır) */
  reviewedAt: string;
  reviewedById?: string;
  /** Tozlanma hatırlatması bu gözden geçirme dönemi için gönderildi mi */
  staleNotifiedAt?: string;
  refs: Record<string, DecisionRef>;
  createdAt: string;
  createdById: string;
  updatedAt: string;
  updatedById: string;
  archived?: boolean;
};

export type VersionKind = "edit" | "create" | "restore" | "decision";

export type HbVersion = {
  id: string;
  pageId: string;
  n: number;
  title: string;
  body: string;
  note?: string;
  kind: VersionKind;
  /** Bu sürümle imzalar yenilendi */
  important?: boolean;
  authorId: string;
  createdAt: string;
};

export type HbRead = { pageId: string; userId: string; version: number; at: string };
export type HbSignature = { pageId: string; userId: string; epoch: number; at: string };

/* ─── Sınırlar ─────────────────────────────────────────── */

export const TITLE_MAX = 80;
export const BODY_MAX = 40_000;
export const NOTE_MAX = 140;
export const SECTION_MAX = 40;

/** Tozlanma: sayfa bu kadar aydır gözden geçirilmediyse "tozlanıyor" */
export const STALE_OPTIONS = [3, 6, 12] as const;
export type StaleMonths = (typeof STALE_OPTIONS)[number];
export const DEFAULT_STALE: StaleMonths = 6;
export const isStaleMonths = (v: unknown): v is StaleMonths => STALE_OPTIONS.includes(v as StaleMonths);

/** Gözden geçirme tarihinden bu yana `months` ay geçti mi */
export function isStale(reviewedAt: string, months: number, nowIso: string) {
  const d = new Date(reviewedAt);
  d.setMonth(d.getMonth() + months);
  return d.getTime() <= Date.parse(nowIso);
}

/** "3 ay önce", "1 yıl önce" — tozlanma için kaba süre */
export function agoMonths(iso: string, nowIso: string) {
  const a = new Date(iso);
  const b = new Date(nowIso);
  const m =
    (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth()) - (b.getDate() < a.getDate() ? 1 : 0);
  if (m < 1) {
    const days = Math.max(0, Math.floor((b.getTime() - a.getTime()) / 86_400_000));
    return days === 0 ? "bugün" : `${days} gün önce`;
  }
  if (m < 12) return `${m} ay önce`;
  const y = Math.floor(m / 12);
  return `${y} yıl önce`;
}

/** Türkçe karakterleri sadeleştirip adres parçası üretir */
export function slugify(s: string) {
  return s
    .toLocaleLowerCase("tr")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Arama için: büyük/küçük harf ve aksan farkı gözetmez (uzunluk korunur, vurgulama konumları doğru kalır) */
export function foldTr(s: string) {
  return s
    .toLocaleLowerCase("tr")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/â/g, "a")
    .replace(/î/g, "i")
    .replace(/û/g, "u");
}
