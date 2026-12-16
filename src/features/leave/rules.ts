import type { Role } from "@/server/types";
import type { Leave } from "./types";

/*
 * İzinler — kim neyi görür, kim neye karar verir. Saf fonksiyonlar: sunucu karar verir, arayüz yalnızca
 * aynı kuralla düğmeleri gizler.
 *
 *   Çalışan → kendi dilekçeleri. Şube arkadaşlarının yalnızca "izinde" olduğunu görür (tür ve not asla).
 *   Müdür   → kendi + şubesindeki kişilerin dilekçeleri; şubesindekilere karar verir.
 *   Patron  → hepsi; herkese karar verir (müdürün dilekçesi patrona gelir).
 *   Kimse kendi dilekçesine karar veremez.
 */

export type Actor = { id: string; role: Role; branchId: string };
export type Person = { id: string; name: string; role: Role; branchId: string };

const branchOf = (id: string, people: Person[]) => people.find((p) => p.id === id)?.branchId;

/** Dilekçenin tamamını (tür, not, karar notu) görebilir mi */
export function canSeeLeave(l: Pick<Leave, "userId">, v: Actor, people: Person[]): boolean {
  if (v.role === "OWNER" || l.userId === v.id) return true;
  return v.role === "MANAGER" && branchOf(l.userId, people) === v.branchId;
}

/** Yalnızca "izinde" bilgisi (takvimde kim yok): kendi şubesi */
export function canSeeAway(l: Pick<Leave, "userId">, v: Actor, people: Person[]): boolean {
  return canSeeLeave(l, v, people) || branchOf(l.userId, people) === v.branchId;
}

export function canDecide(l: Pick<Leave, "userId" | "status">, a: Actor, people: Person[]): boolean {
  if (l.status !== "PENDING" || l.userId === a.id) return false;
  if (a.role === "OWNER") return true;
  if (a.role !== "MANAGER") return false;
  const p = people.find((x) => x.id === l.userId);
  // Müdür başka bir müdüre karar vermez: müdürlerin dilekçesi patrona gider
  return !!p && p.role === "EMPLOYEE" && p.branchId === a.branchId;
}

/** Dilekçeye kimler karar verir (bildirim alıcıları): patronlar + (çalışansa) şubesinin müdürleri */
export function approversOf(userId: string, people: Person[]): string[] {
  const me = people.find((p) => p.id === userId);
  return people
    .filter(
      (p) =>
        p.id !== userId &&
        (p.role === "OWNER" || (me?.role === "EMPLOYEE" && p.role === "MANAGER" && p.branchId === me.branchId)),
    )
    .map((p) => p.id);
}

/** Yıllık izin hakkını değiştirebilir mi: patron herkesin (patronlar hariç), müdür şubesindeki çalışanların */
export function canSetAllowance(userId: string, a: Actor, people: Person[]): boolean {
  const p = people.find((x) => x.id === userId);
  // Patronun kumbarası yok
  if (p?.role === "OWNER") return false;
  if (a.role === "OWNER") return true;
  return a.role === "MANAGER" && !!p && p.role === "EMPLOYEE" && p.branchId === a.branchId;
}

/** Kişi listesi (Kim yok şeridi, kumbaralar): patron herkes, müdür şubesi, çalışan kendi şubesi */
export function visiblePeople(v: Actor, people: Person[]): Person[] {
  if (v.role === "OWNER") return people;
  return people.filter((p) => p.branchId === v.branchId || p.id === v.id);
}
