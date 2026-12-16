import "server-only";
import { db, hasDatabase } from "@/server/db";
import type { DailyReport, User } from "@/server/types";

/*
 * Rapor beğenileri — sunucu tarafı. Veritabanı varsa report_like tablosu; yoksa (demo modu) bellek
 * (globalThis; sunucu yeniden başlayınca örnek beğenilere döner).
 *
 * Demo raporlarının kimliği "kaç gün önce" bilgisini taşır (r-0-…, r-1-…) ve gece yarısı kayar.
 * Beğeni o yüzden bellekte "kişi@gün" anahtarıyla tutulur: rapor ertesi gün başka kimliğe geçse de
 * beğenileri onunla kalır. Veritabanında anahtar doğrudan rapor kimliğidir.
 */

type ReportRef = Pick<DailyReport, "id" | "userId" | "createdAt">;
type Person = Pick<User, "id" | "role" | "branchId">;

const g = globalThis as unknown as { __gunceLikes?: Map<string, string[]> };
const memory = (): Map<string, string[]> => (g.__gunceLikes ??= new Map());

const ymd = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const keyOf = (r: ReportRef) => (hasDatabase ? r.id : `${r.userId}@${ymd(r.createdAt)}`);

/** Sunucu her seferinde aynı sayıyı üretsin: anahtar + kişiden 0–1 arası bir değer */
function hash01(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10_000) / 10_000;
}

/**
 * Örnek beğeniler: raporu akışta görebilecek kişilerden (yazarın şubesi + patron) birkaçı.
 * Yazar kendi raporunu beğenmez. Ortalama 1–2 beğeni; bazı raporlar sıfır kalır.
 */
function seeded(r: ReportRef, people: Person[]) {
  const author = people.find((p) => p.id === r.userId);
  return people
    .filter((p) => p.id !== r.userId && (p.role === "OWNER" || p.branchId === author?.branchId))
    .filter((p) => hash01(`${keyOf(r)}|${p.id}`) < 0.24)
    .map((p) => p.id);
}

/** Raporların beğenenleri (rapor kimliği → kişi kimlikleri, en eski beğenen önce) */
export async function likesOf(reports: ReportRef[], people: Person[]): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>();
  if (!reports.length) return out;
  if (!hasDatabase) {
    const m = memory();
    for (const r of reports) out.set(r.id, m.get(keyOf(r)) ?? seeded(r, people));
    return out;
  }
  const rows = await db().reportLike.findMany({
    where: { reportId: { in: reports.map((r) => r.id) } },
    orderBy: { createdAt: "asc" },
  });
  for (const r of reports) out.set(r.id, []);
  for (const row of rows) out.get(row.reportId)?.push(row.userId);
  return out;
}

/** Beğeniyi aç/kapat; güncel beğenen listesini döndürür */
export async function toggleLike(r: ReportRef, userId: string, people: Person[]): Promise<string[]> {
  if (!hasDatabase) {
    const m = memory();
    const k = keyOf(r);
    const cur = m.get(k) ?? seeded(r, people);
    const next = cur.includes(userId) ? cur.filter((id) => id !== userId) : [...cur, userId];
    m.set(k, next);
    return next;
  }
  const where = { reportId_userId: { reportId: r.id, userId } };
  const had = await db().reportLike.findUnique({ where });
  if (had) await db().reportLike.delete({ where });
  else await db().reportLike.create({ data: { reportId: r.id, userId } });
  return (await likesOf([r], people)).get(r.id) ?? [];
}

/** Kişilerin aldığı toplam beğeni (kendi raporlarına gelen) */
export async function likesReceived(reports: ReportRef[], people: Person[]): Promise<Map<string, number>> {
  const likes = await likesOf(reports, people);
  const out = new Map<string, number>();
  for (const r of reports) out.set(r.userId, (out.get(r.userId) ?? 0) + (likes.get(r.id)?.length ?? 0));
  return out;
}
