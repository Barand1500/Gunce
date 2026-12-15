import type { ServerEvent } from "@/features/meet/protocol";
import { meetHub } from "@/server/meet-hub";
import { moduleClosedResponse } from "@/server/modules";

/**
 * Toplantı olay akışı (Server-Sent Events).
 * GET /api/meet/events?me=<userId>&sid=<sekme kimliği>&name=<ad>
 *
 * ⚠️ Kimlik şimdilik istemciden gelir (giriş sistemi Aşama 1'de). O zamana kadar bu uç,
 * yalnızca iç ağda / demo için uygundur; `me` oturumdaki kullanıcıdan okunacak.
 */
export async function GET(request: Request) {
  const closed = await moduleClosedResponse("toplanti");
  if (closed) return closed;
  const url = new URL(request.url);
  const me = url.searchParams.get("me")?.slice(0, 80);
  const sid = url.searchParams.get("sid")?.slice(0, 80);
  const name = (url.searchParams.get("name") ?? "Misafir").slice(0, 80);
  if (!me || !sid) return new Response("me ve sid gerekli", { status: 400 });

  const encoder = new TextEncoder();
  let cleanup = () => {};

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let open = true;
      const write = (chunk: string) => {
        if (!open) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          cleanup();
        }
      };
      const sub = {
        sid,
        userId: me,
        name,
        send: (ev: ServerEvent) => write(`data: ${JSON.stringify(ev)}\n\n`),
        close: () => cleanup(),
      };
      // Bazı tarayıcılar/vekiller ilk ~2 KB'ı tamponlar: dolgu yorumu
      write(`: ${" ".repeat(2048)}\nretry: 2000\n\n`);
      const beat = setInterval(() => write(`: kalp ${Date.now()}\n\n`), 15_000);
      cleanup = () => {
        if (!open) return;
        open = false;
        clearInterval(beat);
        meetHub.unsubscribe(sub);
        try {
          controller.close();
        } catch {}
      };
      request.signal.addEventListener("abort", cleanup);
      meetHub.subscribe(sub);
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
