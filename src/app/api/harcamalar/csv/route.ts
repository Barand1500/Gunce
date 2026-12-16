import { exportScope, routeViewer } from "@/features/expenses/route-auth";
import { plainAmount, STATUS_LABEL } from "@/features/expenses/types";

/** Harcamalar CSV (Excel): UTF-8 BOM + ";" ayraç + "1234,50" tutar; kapsam PDF ile aynı süzgeçten geçer */
export async function GET(request: Request) {
  const gate = await routeViewer();
  if ("res" in gate) return gate.res;
  const s = await exportScope(gate.viewer, new URL(request.url));
  if ("error" in s)
    return Response.json({ ok: false, error: s.error }, { status: s.error === "Geçersiz ay" ? 400 : 404 });
  // Formül enjeksiyonuna karşı: = + - @ ile başlayan hücreler metin olarak kalsın
  const q = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;
  const cat = (id: string) => s.data.categories.find((c) => c.id === id)?.label ?? id;
  const card = (id?: string) => s.data.cards.find((c) => c.id === id);
  const rows = [...s.data.expenses]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((e) => {
      const c = card(e.cardId);
      return [
        e.date,
        s.names[e.userId] ?? "",
        e.kind === "CARD" ? "Kart" : "Cepten",
        c ? `${c.name} •••• ${c.last4}` : "",
        e.merchant,
        cat(e.category),
        e.note ?? "",
        STATUS_LABEL[e.status],
        e.receiptId ? "Var" : "Yok",
      ]
        .map(q)
        .concat(plainAmount(e.amount))
        .join(";");
    });
  const body = "\uFEFF" + ["Tarih;Kişi;Tür;Kart;Nereden;Kategori;Not;Durum;Fiş;Tutar (TL)", ...rows].join("\r\n");
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="harcamalar-${s.month}${s.slug}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
