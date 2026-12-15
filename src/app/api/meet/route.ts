import { clientMessage, envelope } from "@/features/meet/protocol";
import { meetHub } from "@/server/meet-hub";
import { moduleClosedResponse } from "@/server/modules";

/**
 * Toplantı komutları: oluştur, katıl, ayrıl, sinyal (SDP/ICE), durum, tepki, sohbet,
 * işaretleme, davet ve yönetici işlemleri. Gövde zod ile doğrulanır; yönetici yetkisi hub'da kontrol edilir.
 *
 * ⚠️ Kimlik şimdilik istemciden gelir — Aşama 1'de oturumdan okunacak.
 */
export async function POST(request: Request) {
  // Toplantı modülü kapalıysa (Ayarlar › Modüller) uç da kapalı
  const closed = await moduleClosedResponse("toplanti");
  if (closed) return closed;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Geçersiz istek" }, { status: 400 });
  }
  const env = envelope.safeParse(body);
  if (!env.success) return Response.json({ ok: false, error: "Geçersiz istek" }, { status: 400 });
  const msg = clientMessage.safeParse(env.data.msg);
  if (!msg.success) return Response.json({ ok: false, error: "Geçersiz mesaj" }, { status: 400 });

  const res = meetHub.handle(env.data.sid, env.data.me, env.data.name, msg.data);
  return Response.json(res, { status: res.ok ? 200 : 409 });
}
