import "server-only";
import { getSession } from "@/server/auth/session";
import { moduleClosedResponse } from "@/server/modules";
import { activePeople, findExpense, getReceipt, listCards, listMonths, scopedExpenses } from "./server";
import { canSeeExpense } from "./rules";
import { isClosed, isMonth, localYmd, monthOf, type MonthClose } from "./types";

/*
 * Harcamalar API uçları için ortak kapı. /api yolları proxy'den geçmez: oturum, modül ve yetki
 * her uçta burada yeniden denetlenir. Bakış modunda okuma serbest, yazma yasak.
 */

export type RouteViewer = { id: string; name: string; role: "OWNER" | "MANAGER" | "EMPLOYEE"; branchId: string };

export async function routeViewer(
  opts: { write?: boolean } = {},
): Promise<{ viewer: RouteViewer } | { res: Response }> {
  const closed = await moduleClosedResponse("harcamalar");
  if (closed) return { res: closed };
  const s = await getSession();
  if (!s) return { res: Response.json({ ok: false, error: "Oturum yok" }, { status: 401 }) };
  if (opts.write && s.impersonatedBy)
    return {
      res: Response.json({ ok: false, error: "Bakış modundasın: burada yalnızca bakabilirsin." }, { status: 403 }),
    };
  const u = s.user;
  return { viewer: { id: u.id, name: u.name, role: u.role, branchId: u.branchId } };
}

/** Bir harcamanın fişi — yalnızca o harcamayı görebilene */
export async function receiptFor(viewer: RouteViewer, expenseId: string) {
  const [e, people, cards] = await Promise.all([findExpense(expenseId), activePeople(), listCards()]);
  if (!e?.receiptId || !canSeeExpense(e, viewer, cards, people)) return null;
  return getReceipt(e.receiptId);
}

/** PDF / CSV için: ay + (isteğe bağlı) kart ve kişi süzgeci, kişinin yetkisine göre */
export async function exportScope(viewer: RouteViewer, url: URL) {
  const month = url.searchParams.get("ay") ?? monthOf(localYmd(new Date()));
  if (!isMonth(month)) return { error: "Geçersiz ay" } as const;
  const card = url.searchParams.get("kart") || undefined;
  const person = url.searchParams.get("kisi") || undefined;
  const data = await scopedExpenses(viewer, month, { card, person });
  // Görmediği kart / kişi istenirse boş belge değil, açık hata (varlığı da sızmasın: aynı mesaj)
  if (card && !data.cards.some((c) => c.id === card)) return { error: "Bulunamadı" } as const;
  if (person && !data.filterPeople.some((p) => p.id === person)) return { error: "Bulunamadı" } as const;
  const names = Object.fromEntries(data.people.map((p) => [p.id, p.name]));
  const c = card ? data.cards.find((x) => x.id === card) : undefined;
  const scope = c
    ? `${c.name} · •••• ${c.last4} · ${names[c.holderId] ?? ""}`
    : person
      ? `${names[person] ?? ""}: kart harcamaları ve masraflar`
      : viewer.role === "OWNER"
        ? "Tüm şirket: kartlar ve cepten masraflar"
        : viewer.role === "MANAGER"
          ? "Şube: kartlar ve cepten masraflar"
          : `${viewer.name}: kartın ve masrafların`;
  const close: MonthClose | undefined = (await listMonths()).find((m) => m.month === month);
  const closedText =
    close && isClosed(close)
      ? `Kapandı: ${new Intl.DateTimeFormat("tr-TR", { dateStyle: "long", timeZone: "Europe/Istanbul" }).format(new Date(close.closedAt!))} · ${names[close.closedById ?? ""] ?? ""}`
      : undefined;
  return { month, data, names, scope, closedText, slug: c ? `-${c.last4}` : "" } as const;
}
