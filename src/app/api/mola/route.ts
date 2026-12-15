import { molaAction } from "@/features/mola/protocol";
import { getSession, viewOnlyBlock } from "@/server/auth/session";
import { molaHub } from "@/server/mola-hub";
import { moduleClosedResponse } from "@/server/modules";

/**
 * Mola odası komutları: meydan oku, kabul/ret, hamle, pes, rövanş, masadan kalk.
 * Gövde zod ile doğrulanır; kimlik oturumdan gelir, hamleyi hub motorla doğrular.
 */
export async function POST(request: Request) {
  const closed = await moduleClosedResponse("mola");
  if (closed) return closed;
  const session = await getSession();
  if (!session) return Response.json({ ok: false, error: "Oturumun kapanmış" }, { status: 401 });
  // Bakış modunda başkası adına oynanmaz
  const blocked = await viewOnlyBlock();
  if (blocked) return Response.json({ ok: false, error: blocked }, { status: 403 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Geçersiz istek" }, { status: 400 });
  }
  const act = molaAction.safeParse(body);
  if (!act.success) return Response.json({ ok: false, error: "Geçersiz istek" }, { status: 400 });

  const res = molaHub.handle({ id: session.user.id, name: session.user.name }, act.data);
  return Response.json(res, { status: res.ok ? 200 : 409 });
}
