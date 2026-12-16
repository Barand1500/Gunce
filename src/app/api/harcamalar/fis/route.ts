import { putReceipt, RECEIPT_MAX, sniffImage } from "@/features/expenses/server";
import { routeViewer } from "@/features/expenses/route-auth";

/**
 * Fiş fotoğrafı yükleme. Tarayıcı fotoğrafı küçültüp JPEG'e çevirir; burada yine de türü ilk baytlardan
 * (uzantıya güvenmeden) ve boyutu denetlenir. Dönen kimlik, aynı kişi harcamayı kaydederken bağlanır.
 */
export async function POST(request: Request) {
  const gate = await routeViewer({ write: true });
  if ("res" in gate) return gate.res;
  const len = Number(request.headers.get("content-length") ?? 0);
  if (len > RECEIPT_MAX + 64 * 1024)
    return Response.json({ ok: false, error: "Fotoğraf çok büyük (en fazla 2 MB)" }, { status: 413 });
  const form = await request.formData().catch(() => null);
  const file = form?.get("fis");
  if (!(file instanceof File)) return Response.json({ ok: false, error: "Fotoğraf gelmedi" }, { status: 400 });
  if (file.size > RECEIPT_MAX)
    return Response.json({ ok: false, error: "Fotoğraf çok büyük (en fazla 2 MB)" }, { status: 413 });
  const data = Buffer.from(await file.arrayBuffer());
  const mime = sniffImage(data);
  if (!mime) return Response.json({ ok: false, error: "Yalnızca JPEG ya da PNG fotoğraf" }, { status: 415 });
  const id = await putReceipt(data, mime, gate.viewer.id);
  return Response.json({ ok: true, id });
}
