import type { Role } from "@/server/types";
import type { HbPage } from "./types";

/*
 * El kitabı yetkileri. Sunucu (actions.ts) ve arayüz aynı kuralları kullanır; arayüzde gizlemek yalnızca kolaylık.
 *
 * - Okumak, yazmak, yeni sayfa / bölüm açmak, eski sürüme dönmek, karar eklemek: herkes (bakış modu hariç)
 * - "Okunması gerekli", imzaları yenileme, sorumlu atama, yeni gelen rotası, sayfayı kaldırma: patron ve müdür
 * - "Gözden geçirdim": sayfanın sorumlusu, patron ve müdür
 */

export type Actor = { id: string; role: Role; branchId: string };
export type Person = { id: string; name: string; role: Role; branchId: string };

export const canManage = (a: Pick<Actor, "role">) => a.role === "OWNER" || a.role === "MANAGER";

export const canReview = (p: Pick<HbPage, "ownerId">, a: Actor) => p.ownerId === a.id || canManage(a);

/** İmza raporunda ve hatırlatmada görülen kişiler: patron herkesi, müdür kendi şubesini */
export function reportPeople(a: Actor, people: Person[]) {
  if (a.role === "OWNER") return people;
  if (a.role === "MANAGER") return people.filter((p) => p.branchId === a.branchId);
  return people.filter((p) => p.id === a.id);
}
