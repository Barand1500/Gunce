import { buildEnvelopePdf } from "@/features/expenses/pdf";
import { exportScope, receiptFor, routeViewer } from "@/features/expenses/route-auth";
import { toView } from "@/features/expenses/server";

/**
 * Ay sonu zarfı (PDF): ?ay=YYYY-MM&kart=<id>&kisi=<id>. Kapsam her zaman isteyenin yetkisiyle süzülür;
 * çalışan yalnızca kendi kartını ve masraflarını, müdür şubesini, patron hepsini indirir.
 */
export async function GET(request: Request) {
  const gate = await routeViewer();
  if ("res" in gate) return gate.res;
  const s = await exportScope(gate.viewer, new URL(request.url));
  if ("error" in s)
    return Response.json({ ok: false, error: s.error }, { status: s.error === "Geçersiz ay" ? 400 : 404 });
  const pdf = await buildEnvelopePdf({
    month: s.month,
    scope: s.scope,
    closedText: s.closedText,
    generatedBy: gate.viewer.name,
    expenses: s.data.expenses.map(toView),
    names: s.names,
    cards: s.data.cards,
    categories: s.data.categories,
    receipt: (id) => receiptFor(gate.viewer, id),
  });
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="ay-sonu-zarfi-${s.month}${s.slug}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
