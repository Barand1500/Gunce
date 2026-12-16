import type { Role } from "@/server/types";
import type { CompanyCard, Expense } from "./types";

/*
 * Harcamalar — kim neyi görür, kim neyi yapar. Saf fonksiyonlar: sunucu karar verir, arayüz yalnızca
 * aynı kuralla düğmeleri gizler.
 *
 *   Çalışan → kendi masrafları + taşıdığı kartın harcamaları
 *   Müdür   → kendi + şubesindeki kişilerin ve şube kartlarının harcamaları
 *   Patron  → hepsi
 */

export type Actor = { id: string; role: Role; branchId: string };
export type Person = { id: string; name: string; role: Role; branchId: string };

const branchOf = (id: string, people: Person[]) => people.find((p) => p.id === id)?.branchId;

export function canSeeCard(c: CompanyCard, v: Actor): boolean {
  if (v.role === "OWNER") return true;
  if (c.holderId === v.id) return true;
  return v.role === "MANAGER" && c.branchId === v.branchId;
}

export function canSeeExpense(e: Expense, v: Actor, cards: CompanyCard[], people: Person[]): boolean {
  if (v.role === "OWNER") return true;
  if (e.userId === v.id) return true;
  const card = e.cardId ? cards.find((c) => c.id === e.cardId) : undefined;
  if (card && card.holderId === v.id) return true;
  if (v.role !== "MANAGER") return false;
  return branchOf(e.userId, people) === v.branchId || (!!card && card.branchId === v.branchId);
}

/** Kartla harcama girebilir mi: kartı taşıyan ya da patron (kart etkin olmalı) */
export const canUseCard = (c: CompanyCard, a: Actor) => c.active && (c.holderId === a.id || a.role === "OWNER");

/** Kart ekleme / düzenleme: yalnızca patron */
export const canManageCards = (a: Actor) => a.role === "OWNER";

/**
 * Düzenleme / silme (ay açıksa):
 *  • Kartlı: harcamayı yapan ya da patron
 *  • Cepten: yazan, karar verilmeden ya da geri çevrildiyse; patron ödenmemiş olanları
 */
export function canEditExpense(e: Expense, a: Actor, monthClosed: boolean): boolean {
  if (monthClosed) return false;
  if (e.kind === "CARD") return e.userId === a.id || a.role === "OWNER";
  if (e.status === "PAID") return false;
  if (a.role === "OWNER") return true;
  return e.userId === a.id && (e.status === "SUBMITTED" || e.status === "REJECTED");
}

/** Cepten masrafı onaylayabilir / geri çevirebilir / ödendi diyebilir mi (kendi masrafına karar veremez) */
export function canDecide(e: Pick<Expense, "kind" | "userId">, a: Actor, people: Person[]): boolean {
  if (e.kind !== "POCKET" || e.userId === a.id) return false;
  if (a.role === "OWNER") return true;
  return a.role === "MANAGER" && branchOf(e.userId, people) === a.branchId;
}

/** Bir kişinin masrafına kimler karar verir (bildirim alıcıları): patronlar + kişinin şube müdürleri */
export function approversOf(userId: string, people: Person[]): string[] {
  const branch = branchOf(userId, people);
  return people
    .filter((p) => p.id !== userId && (p.role === "OWNER" || (p.role === "MANAGER" && p.branchId === branch)))
    .map((p) => p.id);
}

/** Kişi filtresinde görünenler */
export function visiblePeople(v: Actor, people: Person[]): Person[] {
  if (v.role === "OWNER") return people;
  if (v.role === "MANAGER") return people.filter((p) => p.branchId === v.branchId || p.id === v.id);
  return people.filter((p) => p.id === v.id);
}

/** Ayı kapatma / yeniden açma: yalnızca patron */
export const canCloseMonth = (a: Actor) => a.role === "OWNER";
