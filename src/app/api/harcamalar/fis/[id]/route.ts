import { receiptFor, routeViewer } from "@/features/expenses/route-auth";

/** Bir harcamanın fiş fotoğrafı: yalnızca o harcamayı görebilen kişiye (kimlik harcamanın kimliğidir) */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const gate = await routeViewer();
  if ("res" in gate) return gate.res;
  const { id } = await params;
  const r = id.length <= 64 ? await receiptFor(gate.viewer, id) : null;
  if (!r) return new Response("Bulunamadı", { status: 404 });
  return new Response(new Uint8Array(r.data), {
    headers: {
      "Content-Type": r.mime,
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": "inline",
    },
  });
}
