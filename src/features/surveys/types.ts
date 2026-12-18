/*
 * Anketler — ortak türler ve sınırlar. Hem sunucuda hem tarayıcıda kullanılır: yalnızca saf veri.
 *
 * Soru tanımları anketin içinde tek parça (JSON) tutulur; yanıtlar ayrı. Koşullu akış (if/else)
 * her sorunun `rules` listesindedir: ilk eşleşen kural nereye gidileceğini söyler, hiçbiri eşleşmezse
 * `otherwise` (yoksa sıradaki soru). Yalnızca İLERİ atlanır; döngü yoktur (bkz. logic.ts).
 */

export type QKind = "single" | "multi" | "yesno" | "scale" | "nps" | "text";

export type Option = { id: string; label: string };

/** Kural koşulu. Seçimli sorularda seçenek kimliği, ölçeklerde sayı karşılaştırması. */
export type Cond =
  | { op: "is"; value: string }
  | { op: "includes"; value: string }
  | { op: "lte"; value: number }
  | { op: "gte"; value: number }
  | { op: "skipped" };

/** Hedef: bir sorunun kimliği ya da anketin sonu */
export type Target = string;
export const END = "__end";
/** "Değilse" hedefi verilmemişse sıradaki soruya geçilir */
export const NEXT = "__next";

export type Rule = { id: string; when: Cond; goto: Target };

export type Question = {
  id: string;
  kind: QKind;
  title: string;
  help?: string;
  required: boolean;
  /** single / multi */
  options?: Option[];
  /** single / multi: "Diğer" + kısa yazı */
  other?: boolean;
  /** scale: yüz ifadeleri ya da yıldız */
  look?: "face" | "star";
  rules: Rule[];
  /** Hiçbir kural eşleşmezse: NEXT (sıradaki), END ya da bir soru */
  otherwise: Target;
};

export type Audience = { kind: "ALL" } | { kind: "BRANCH"; branchId: string } | { kind: "PEOPLE"; ids: string[] };

export type SurveyStatus = "DRAFT" | "OPEN" | "CLOSED";

export type Survey = {
  id: string;
  title: string;
  intro?: string;
  authorId: string;
  audience: Audience;
  /** İsimsiz: yanıt kişiye bağlanmaz; yalnızca "yanıtladı" bilgisi ayrı tutulur */
  anonymous: boolean;
  /** Yanıtlayanlar da sonuçları görsün */
  showResults: boolean;
  /** Son gün "YYYY-MM-DD" (o gün dahil açık); yoksa sahibi bitirene kadar */
  closesOn?: string;
  status: SurveyStatus;
  questions: Question[];
  createdAt: string;
  sentAt?: string;
  closedAt?: string;
  remindedAt?: string;
};

/** Bir sorunun yanıtı: seçenek kimlikleri (+ Diğer yazısı), sayı ya da metin */
export type AnswerValue = { c?: string[]; other?: string; n?: number; t?: string };
export type Answers = Record<string, AnswerValue>;

export type SurveyResponse = {
  id: string;
  surveyId: string;
  /** İsimsiz ankette HİÇ tutulmaz */
  userId?: string;
  answers: Answers;
  /** İzlenen yol (soru kimlikleri, sırasıyla) */
  path: string[];
  at: string;
};

export const OTHER = "__other";
export const YES = "yes";
export const NO = "no";

export const LIMITS = {
  title: 120,
  intro: 400,
  question: 200,
  help: 200,
  option: 80,
  options: 12,
  questions: 30,
  rules: 8,
  text: 600,
  other: 120,
} as const;

/** İsimsiz ankette bundan az yanıt varken dağılım gösterilmez (kimlik tahmini olmasın) */
export const ANON_MIN = 3;

export const KIND_LABEL: Record<QKind, string> = {
  single: "Tek seçim",
  multi: "Çoklu seçim",
  yesno: "Evet / Hayır",
  scale: "1–5 ölçek",
  nps: "0–10 tavsiye",
  text: "Kısa yazı",
};

export const YESNO: Option[] = [
  { id: YES, label: "Evet" },
  { id: NO, label: "Hayır" },
];

/** Sorunun seçenekleri (Evet/Hayır sabit) */
export const optionsOf = (q: Pick<Question, "kind" | "options">): Option[] =>
  q.kind === "yesno" ? YESNO : q.kind === "single" || q.kind === "multi" ? (q.options ?? []) : [];

export const SCALE_LABELS = ["Çok kötü", "Kötü", "İdare eder", "İyi", "Harika"];

/** Ölçek aralığı */
export const rangeOf = (kind: QKind): [number, number] | null =>
  kind === "scale" ? [1, 5] : kind === "nps" ? [0, 10] : null;

export const isYmd = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** Yerel gün "YYYY-MM-DD" */
export function localYmd(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Gösterilecek durum: son günü geçmiş açık anket bitmiş sayılır */
export function effectiveStatus(s: Pick<Survey, "status" | "closesOn">, today: string): SurveyStatus {
  if (s.status === "OPEN" && s.closesOn && s.closesOn < today) return "CLOSED";
  return s.status;
}

/** Kalan süre: "Bugün son gün", "3 gün kaldı" */
export function timeLeft(closesOn: string | undefined, today: string): string | null {
  if (!closesOn) return null;
  const days = Math.round((Date.parse(`${closesOn}T12:00:00`) - Date.parse(`${today}T12:00:00`)) / 86_400_000);
  if (days < 0) return null;
  if (days === 0) return "Bugün son gün";
  if (days === 1) return "Yarın bitiyor";
  return `${days} gün kaldı`;
}

/** Yaklaşık süre: soru başına ~12 sn */
export function minutesFor(n: number) {
  const m = Math.max(1, Math.round((n * 12) / 60));
  return `~${m} dk`;
}

/** Türkçe katlama (arama): büyük/küçük ve aksan farkı yok */
export const fold = (s: string) =>
  s
    .toLocaleLowerCase("tr")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i");
