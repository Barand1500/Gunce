"use client";

import { useEffect } from "react";
import { useChat, type QueuedMessage } from "@/features/chat/store";

/** Bekleyen mesajı sohbete iletir (zamanı planlanan an olur; şimdi gönderilirse şu an). */
export function deliverQueued(q: QueuedMessage, at?: Date) {
  const when = at ?? new Date(Math.min(Date.parse(q.sendAt), Date.now()));
  const parts = q.attachments.length ? q.attachments : [undefined];
  parts.forEach((a, i) =>
    useChat.getState().send({
      id: `local-${when.getTime()}-q${q.id.slice(-4)}-${i}`,
      threadId: q.threadId,
      authorId: q.authorId,
      body: i === 0 ? q.body : "",
      createdAt: new Date(when.getTime() + i).toISOString(),
      readBy: [q.authorId],
      attachment: a,
      scheduled: true,
    }),
  );
}

/**
 * Sessiz saatler: zamanı gelen bekleyen mesajları iletir. Sohbet sayfası kendi içinde çalıştırır;
 * kabukta (her sayfada) da çalıştırılabilir.
 * TODO(Aşama 8): iletim sunucudaki zamanlanmış işe (cron) taşınacak; bu bileşen kalkacak.
 */
export function QuietQueueRunner() {
  useEffect(() => {
    const tick = () => {
      if (!useChat.persist.hasHydrated()) return;
      const now = Date.now();
      const due = useChat.getState().queued.filter((q) => Date.parse(q.sendAt) <= now);
      for (const q of due) {
        const taken = useChat.getState().dequeue(q.id);
        if (taken) deliverQueued(taken);
      }
    };
    // Depodan okununca hemen bir kez bak (kapalıyken zamanı geçenler iletilsin)
    void Promise.resolve(useChat.persist.rehydrate()).then(tick);
    const id = window.setInterval(tick, 20_000);
    return () => window.clearInterval(id);
  }, []);
  return null;
}
