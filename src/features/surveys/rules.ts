import type { Role } from "@/server/types";
import type { Audience, Survey } from "./types";

/*
 * Anketler — kim kime sorabilir, kim neyi görür. Saf fonksiyonlar: SUNUCU karar verir, arayüz aynı kuralla
 * yalnızca seçenekleri gizler.
 *
 *   Patron  → herkese, herhangi bir şubeye ya da seçtiği kişilere sorar. Bütün anketlerin sonuçlarını görür.
 *   Müdür   → kendi şubesine ya da şubesinden seçtiği kişilere sorar; şubesinden çıkan anketlerin sonuçlarını görür.
 *   Çalışan → hızlı anket: kendi şubesine ya da şubesinden seçtiği arkadaşlarına.
 *   Yanıtlayan, "sonuçları yanıtlayanlar da görsün" açıksa yanıtladıktan sonra (ya da anket bitince) görür.
 *   İsimsiz ankette kimse (patron dahil) kimin ne dediğini göremez: yanıt kişiye hiç bağlanmaz.
 */

export type Actor = { id: string; role: Role; branchId: string };
export type Person = { id: string; name: string; role: Role; branchId: string };

/** Sorulabilecek kişiler (kitle seçicide listelenenler) */
export function askablePeople(a: Actor, people: Person[]): Person[] {
  return people.filter((p) => p.id !== a.id && (a.role === "OWNER" || p.branchId === a.branchId));
}

/** Bu kitleye sorabilir mi */
export function canAsk(a: Actor, audience: Audience, people: Person[]): string | null {
  if (audience.kind === "ALL") return a.role === "OWNER" ? null : "Herkese yalnızca patron sorabilir";
  if (audience.kind === "BRANCH") {
    if (a.role === "OWNER") return people.some((p) => p.branchId === audience.branchId) ? null : "Şube bulunamadı";
    return audience.branchId === a.branchId ? null : "Yalnızca kendi şubene sorabilirsin";
  }
  if (!audience.ids.length) return "En az bir kişi seç";
  const ok = new Set(askablePeople(a, people).map((p) => p.id));
  return audience.ids.every((id) => ok.has(id)) ? null : "Seçtiğin kişilerden bazılarına soramazsın";
}

/** Anketin yanıtlayıcıları (soran hariç) */
export function recipientsOf(s: Pick<Survey, "audience" | "authorId">, people: Person[]): string[] {
  const a = s.audience;
  const list =
    a.kind === "ALL"
      ? people
      : a.kind === "BRANCH"
        ? people.filter((p) => p.branchId === a.branchId)
        : people.filter((p) => a.ids.includes(p.id));
  return list.filter((p) => p.id !== s.authorId).map((p) => p.id);
}

/** Yöneten: soran, patron, ya da sorandan şubesinin müdürü (sonuçlar, hatırlat, bitir, CSV) */
export function canManage(s: Pick<Survey, "authorId">, v: Actor, people: Person[]): boolean {
  if (s.authorId === v.id || v.role === "OWNER") return true;
  if (v.role !== "MANAGER") return false;
  const author = people.find((p) => p.id === s.authorId);
  return !!author && author.role === "EMPLOYEE" && author.branchId === v.branchId;
}

/** Ankete erişebilir mi (listede görünür): yanıtlayıcısı ya da yöneteni */
export function canSee(s: Survey, v: Actor, people: Person[]): boolean {
  if (s.status === "DRAFT") return s.authorId === v.id;
  return canManage(s, v, people) || recipientsOf(s, people).includes(v.id);
}

/** Sonuçları görebilir mi: yöneten her zaman; yanıtlayıcı yalnızca açıksa ve yanıtladıysa ya da bittiyse */
export function canSeeResults(
  s: Survey,
  v: Actor,
  people: Person[],
  ctx: { responded: boolean; closed: boolean },
): boolean {
  if (s.status === "DRAFT") return false;
  if (canManage(s, v, people)) return true;
  return s.showResults && recipientsOf(s, people).includes(v.id) && (ctx.responded || ctx.closed);
}

/** Kitle cümlesi: "Herkese", "Nevşehir şubesine", "4 kişiye" */
export function audienceText(a: Audience, branchName: (id: string) => string): string {
  if (a.kind === "ALL") return "Herkese";
  if (a.kind === "BRANCH") return `${branchName(a.branchId)} şubesine`;
  return `${a.ids.length} kişiye`;
}
