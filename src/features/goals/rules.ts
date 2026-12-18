import type { Role } from "@/server/types";
import type { Goal, KeyResult } from "./types";

/*
 * Hedefler — kim neyi görür, kim neyi değiştirir. Saf fonksiyonlar: sunucu karar verir,
 * arayüz yalnızca aynı kuralla düğmeleri gizler.
 *
 *   Patron  → şirket geneli + tüm şubelerin hedeflerini görür, oluşturur, düzenler.
 *   Müdür   → şirket geneli + kendi şubesi görür; yalnızca kendi şubesinin hedefini oluşturur/düzenler.
 *   Çalışan → şirket geneli + kendi şubesi görür; yalnızca sorumlusu olduğu anahtar sonucu
 *             (ya da sorumlusu olduğu hedefin anahtar sonuçlarını) günceller.
 */

export type Actor = { id: string; role: Role; branchId: string };

export function canSeeGoal(g: Pick<Goal, "branchId">, a: Actor): boolean {
  return a.role === "OWNER" || g.branchId === null || g.branchId === a.branchId;
}

/** Bu kapsamda (null = şirket geneli) hedef koyabilir mi */
export function canCreateIn(branchId: string | null, a: Actor): boolean {
  if (a.role === "OWNER") return true;
  return a.role === "MANAGER" && branchId !== null && branchId === a.branchId;
}

export function canEditGoal(g: Pick<Goal, "branchId">, a: Actor): boolean {
  return canCreateIn(g.branchId, a);
}

export function canUpdateResult(g: Pick<Goal, "branchId" | "ownerId">, r: Pick<KeyResult, "ownerId">, a: Actor) {
  return canEditGoal(g, a) || g.ownerId === a.id || r.ownerId === a.id;
}

/** Hedefin geneline not / gidişat düşebilir mi */
export function canNoteGoal(g: Pick<Goal, "branchId" | "ownerId" | "results">, a: Actor) {
  return canEditGoal(g, a) || g.ownerId === a.id || g.results.some((r) => r.ownerId === a.id);
}

/** Hedef tamamlanınca kutlama bildirimi kime gider: kapsamındaki herkes */
export function audienceOf(g: Pick<Goal, "branchId">, people: { id: string; branchId: string; role: Role }[]) {
  return people.filter((p) => canSeeGoal(g, { id: p.id, role: p.role, branchId: p.branchId })).map((p) => p.id);
}
