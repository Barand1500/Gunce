/*
 * Hedefler — veri türleri ve saf hesaplar (sunucu ve tarayıcı birlikte kullanır).
 *
 * Dönem: takvim çeyreği ("2027-Q1"). Hedef: şirket geneli (branchId null) ya da bir şubenin.
 * Anahtar sonuç üç türlüdür:
 *   PROJECT — bağlı projenin görev ilerlemesi (saklanmaz, okunurken hesaplanır)
 *   NUMBER  — başlangıç → hedef, güncel değer (azaltma hedefi de olur: 12 → 4 gün)
 *   CHECK   — yapıldı / yapılmadı
 * Hedefin ilerlemesi = anahtar sonuçların ortalaması.
 */

export type ResultKind = "PROJECT" | "NUMBER" | "CHECK";
/** Gidişat: Yolunda · Riskli · Zor */
export type Mood = "ON" | "RISK" | "OFF";

export type KeyResult = {
  id: string;
  title: string;
  kind: ResultKind;
  ownerId?: string;
  projectId?: string;
  start?: number;
  target?: number;
  current?: number;
  unit?: string;
  done?: boolean;
};

export type Checkin = {
  id: string;
  goalId: string;
  /** Hangi anahtar sonuç güncellendi (yoksa hedefin geneli için not) */
  resultId?: string;
  userId: string;
  at: string;
  /** Sayı güncellemesinde yeni değer */
  value?: number;
  /** Yapıldı/yapılmadı güncellemesinde */
  done?: boolean;
  mood: Mood;
  note?: string;
};

export type Goal = {
  id: string;
  period: string;
  title: string;
  why?: string;
  /** null = şirket geneli */
  branchId: string | null;
  ownerId: string;
  createdById: string;
  createdAt: string;
  results: KeyResult[];
  /** Tamamlandı bildirimi gitti mi (bir kez) */
  celebratedAt?: string;
};

export const MOODS: Record<Mood, { label: string; tone: string; dot: string }> = {
  ON: { label: "Yolunda", tone: "text-success", dot: "bg-success" },
  RISK: { label: "Riskli", tone: "text-warning", dot: "bg-warning" },
  OFF: { label: "Zor", tone: "text-destructive", dot: "bg-destructive" },
};

export const UNITS = ["", "müşteri", "₺", "%", "adet", "kişi", "puan", "gün", "saat"];

export const TITLE_MAX = 90;
export const WHY_MAX = 200;
export const RESULT_TITLE_MAX = 90;
export const NOTE_MAX = 280;
export const MAX_RESULTS = 5;

/* ─── Dönem ─────────────────────────────────────────────── */

export const isPeriod = (v: unknown): v is string => typeof v === "string" && /^\d{4}-Q[1-4]$/.test(v);

export function periodOf(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return `${d.getFullYear()}-Q${Math.floor(d.getMonth() / 3) + 1}`;
}

export function shiftPeriod(p: string, n: number): string {
  const [y, q] = [Number(p.slice(0, 4)), Number(p.slice(6))];
  const i = y * 4 + (q - 1) + n;
  return `${Math.floor(i / 4)}-Q${(i % 4) + 1}`;
}

/** Dönemin başı (dahil) ve sonu (hariç), yerel saat */
export function periodRange(p: string): { start: Date; end: Date } {
  const y = Number(p.slice(0, 4));
  const q = Number(p.slice(6)) - 1;
  return { start: new Date(y, q * 3, 1), end: new Date(y, q * 3 + 3, 1) };
}

/** "2027 · 1. çeyrek" */
export const periodLabel = (p: string) => `${p.slice(0, 4)} · ${p.slice(6)}. çeyrek`;
/** "Oca – Mar" */
export function periodMonths(p: string) {
  const { start, end } = periodRange(p);
  const last = new Date(end.getTime() - 86_400_000);
  const m = (d: Date) => d.toLocaleDateString("tr-TR", { month: "short" });
  return `${m(start)} – ${m(last)}`;
}

/** Dönemin geçen kısmı (0–1): gelecek dönem 0, geçmiş dönem 1 */
export function elapsed(p: string, now: string | Date): number {
  const { start, end } = periodRange(p);
  const t = new Date(now).getTime();
  return Math.min(1, Math.max(0, (t - start.getTime()) / (end.getTime() - start.getTime())));
}

/** Dönemin bitmesine kalan gün (geçmişse 0) */
export function daysLeft(p: string, now: string | Date): number {
  const { end } = periodRange(p);
  return Math.max(0, Math.ceil((end.getTime() - new Date(now).getTime()) / 86_400_000));
}

/* ─── İlerleme ──────────────────────────────────────────── */

const clamp = (n: number) => Math.min(100, Math.max(0, n));

/** Anahtar sonucun yüzdesi. Projeye bağlıysa projenin yüzdesi verilir (görevi yoksa 0). */
export function resultPercent(r: KeyResult, projectPercent?: number | null): number {
  if (r.kind === "CHECK") return r.done ? 100 : 0;
  if (r.kind === "PROJECT") return clamp(projectPercent ?? 0);
  const start = r.start ?? 0;
  const target = r.target ?? 0;
  const cur = r.current ?? start;
  if (target === start) return cur === target ? 100 : 0;
  return clamp(Math.round(((cur - start) / (target - start)) * 100));
}

export function goalPercent(results: number[]): number {
  if (!results.length) return 0;
  return Math.round(results.reduce((a, b) => a + b, 0) / results.length);
}

/**
 * Nazik gidişat ipucu: dönem sürerken ilerleme beklenen hızın 15 puandan fazla gerisindeyse "Geride".
 * Bitmiş dönemde %100 değilse "Kaldı"; %100 ise "Zirvede".
 */
export function paceOf(percent: number, period: string, now: string): "summit" | "behind" | "ok" | "missed" | "ahead" {
  if (percent >= 100) return "summit";
  const e = elapsed(period, now);
  if (e >= 1) return "missed";
  if (percent < e * 100 - 15) return "behind";
  if (percent > e * 100 + 15) return "ahead";
  return "ok";
}

/** 1.250 · 12,5 — Türkçe sayı */
export const num = (n: number | undefined) =>
  n === undefined ? "—" : n.toLocaleString("tr-TR", { maximumFractionDigits: 1 });

/** Birimli sayı: "₺1.250" · "%4" · "17 müşteri" */
export function withUnit(n: number | undefined, unit?: string) {
  const u = unit ?? "";
  return u === "₺" ? `₺${num(n)}` : u === "%" ? `%${num(n)}` : u ? `${num(n)} ${u}` : num(n);
}

/** "17 / 20 müşteri" · azaltma hedefinde "5 saat · hedef 4" */
export function valueLine(r: KeyResult): string {
  if (r.kind !== "NUMBER") return "";
  const cur = r.current ?? r.start;
  if ((r.target ?? 0) < (r.start ?? 0)) return `${withUnit(cur, r.unit)} · hedef ${withUnit(r.target, r.unit)}`;
  const u = r.unit ?? "";
  const f = (n: number | undefined) => (u === "₺" ? `₺${num(n)}` : u === "%" ? `%${num(n)}` : num(n));
  return `${f(cur)} / ${f(r.target)}${u && u !== "₺" && u !== "%" ? ` ${u}` : ""}`;
}

/**
 * Türkçe sayı girişi: "1.250" (binlik) · "8,5" · "1.250,75" · "8.5" (tek nokta, ardında 3 hane yoksa ondalık).
 * Geçersizse NaN.
 */
export function parseNum(s: string): number {
  const v = s.trim().replace(/\s|₺|%/g, "");
  if (!v) return NaN;
  if (v.includes(",")) return Number(v.replace(/\./g, "").replace(",", "."));
  const dots = v.split(".").length - 1;
  if (dots === 1 && !/\.\d{3}$/.test(v)) return Number(v);
  return Number(v.replace(/\./g, ""));
}

/** Sayıyı giriş kutusuna: 8,5 */
export const numInput = (n?: number) => (n === undefined ? "" : String(n).replace(".", ","));

/* ─── Sayfaya giden görünüm ─────────────────────────────── */

export type ResultView = KeyResult & {
  percent: number;
  project?: { id: string; name: string; color: number; customColor?: string; linkable: boolean };
  /** Bakan bu anahtar sonucu güncelleyebilir mi */
  canUpdate: boolean;
};

export type GoalView = Omit<Goal, "results"> & {
  results: ResultView[];
  percent: number;
  /** Son güncellemenin gidişatı (hiç yoksa "Yolunda") */
  mood: Mood;
  checkins: Checkin[];
  canEdit: boolean;
  /** Bakan genel not düşebilir mi (sorumlu ya da yönetici) */
  canNote: boolean;
};
