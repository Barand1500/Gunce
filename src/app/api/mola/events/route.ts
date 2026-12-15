import { randomUUID } from "node:crypto";
import type { MolaEvent } from "@/features/mola/protocol";
import { getSession } from "@/server/auth/session";
import { molaHub } from "@/server/mola-hub";
import { moduleClosedResponse } from "@/server/modules";

/**
 * Mola odası olay akışı (Server-Sent Events): çevrimiçi olanlar, davetler, süren düello.
 * GET /api/mola/events — kimlik oturumdan okunur.
 */
export async function GET(request: Request) {
  const closed = await moduleClosedResponse("mola");
  if (closed) return closed;
  const session = await getSession();
  if (!session) return new Response("Oturum yok", { status: 401 });
  const user = { id: session.user.id, name: session.user.name };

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
        key: randomUUID(),
        user,
        send: (ev: MolaEvent) => write(`data: ${JSON.stringify(ev)}\n\n`),
        close: () => cleanup(),
      };
      // Bazı tarayıcılar/vekiller ilk ~2 KB'ı tamponlar: dolgu yorumu
      write(`: ${" ".repeat(2048)}\nretry: 2000\n\n`);
      const beat = setInterval(() => write(`: kalp ${Date.now()}\n\n`), 15_000);
      cleanup = () => {
        if (!open) return;
        open = false;
        clearInterval(beat);
        molaHub.unsubscribe(sub);
        try {
          controller.close();
        } catch {}
      };
      request.signal.addEventListener("abort", cleanup);
      molaHub.subscribe(sub);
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
