import { z } from "zod";
import { moduleClosedResponse } from "@/server/modules";

const schema = z.object({
  roomId: z.string().min(1).max(80),
  title: z.string().max(120),
  emails: z.array(z.string().email()).min(1).max(30),
  link: z.string().url().max(500),
  from: z.string().max(80),
});

/**
 * Toplantı e-posta daveti.
 * SMTP henüz bağlı değil (Ayarlar › E-posta, Aşama 7): istek doğrulanır ve "kuyruğa alındı" yanıtı döner.
 * TODO(Aşama 7): nodemailer + Ayarlar'daki SMTP bilgileriyle gerçekten gönder.
 */
export async function POST(request: Request) {
  const closed = await moduleClosedResponse("toplanti");
  if (closed) return closed;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ ok: false, error: "E-posta adreslerini kontrol et" }, { status: 400 });
  return Response.json({ ok: true, queued: parsed.data.emails.length, sent: 0, note: "SMTP bağlanınca gönderilecek" });
}
