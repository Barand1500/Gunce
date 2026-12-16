import { headers } from "next/headers";
import { buildFeed, feedOwner } from "@/features/calendar/feed";
import { hit } from "@/server/auth/limiter";
import { moduleClosedResponse } from "@/server/modules";

/**
 * Takvim aboneliği: GET /api/takvim/<gizli-belirteç>.ics
 * Oturum çerezi istemez (takvim uygulamaları giriş yapamaz); belirteç imzalıdır ve kişi yenileyince ölür.
 * Geçersiz her durumda aynı 404 döner: bağlantının var olup olmadığı sızmaz.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ dosya: string }> }) {
  const closed = await moduleClosedResponse("takvim");
  if (closed) return closed;
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "yerel";
  // Takvim uygulamaları saatte bir okur; deneme yanılmaya karşı IP başına dakikada 30 istek
  if (!hit(`ics:${ip}`, 30, 60_000)) return new Response("Çok fazla istek", { status: 429, headers: { "Retry-After": "60" } });

  const { dosya } = await params;
  const token = dosya.replace(/\.ics$/i, "");
  const owner = await feedOwner(token);
  if (!owner) return new Response("Bulunamadı", { status: 404, headers: { "Cache-Control": "no-store" } });

  const body = await buildFeed(owner);
  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="gunce.ics"',
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex",
    },
  });
}
