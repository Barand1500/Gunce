"use client";

import { useMemo } from "react";
import { SCREENS } from "@/components/shell/nav";
import { useShell } from "@/components/shell/shell-context";
import { relativeTime } from "@/lib/format";
import type { ChatData } from "@/server/repo";
import type { ChatMessage, ChatThread, Presence, User } from "@/server/types";
import { useChat } from "./store";

export type ThreadInfo = {
  thread: ChatThread;
  title: string;
  /** DM'deki karşı taraf */
  other?: User;
  presence?: Presence;
  messages: ChatMessage[];
  last?: ChatMessage;
  unread: number;
  /** Sabit mi (kullanıcı tercihi sunucu değerini ezer) */
  pinned: boolean;
};

/** Sunucu mesajlarını istemcide gönderilenlerle birleştirir; konuşma özetlerini çıkarır. */
export function useThreads(data: ChatData) {
  const sent = useChat((s) => s.sent);
  const readAt = useChat((s) => s.readAt);
  const pins = useChat((s) => s.pins);
  const groups = useChat((s) => s.groups);
  // Bakış modu: patron başkasının gözünden bakarken o kişinin özel (DM) sohbetleri gösterilmez
  const viewOnly = !!useShell().impersonator;

  return useMemo(() => {
    const all = [...data.messages, ...sent].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const userOf = (id: string) => data.users.find((u) => u.id === id);

    const threads = [...data.threads, ...groups].filter((t) => !(viewOnly && t.kind === "DM"));
    const infos: ThreadInfo[] = threads.map((thread) => {
      const otherId = thread.kind === "DM" ? thread.memberIds.find((id) => id !== data.viewer.id) : undefined;
      const other = otherId ? userOf(otherId) : undefined;
      const messages = all.filter((m) => m.threadId === thread.id);
      const r = readAt[thread.id];
      const unread = messages.filter(
        (m) => m.authorId !== data.viewer.id && !m.readBy.includes(data.viewer.id) && (!r || m.createdAt > r),
      ).length;
      return {
        thread,
        title: thread.name ?? other?.name ?? "Sohbet",
        other,
        presence: other ? data.presence.find((p) => p.userId === other.id) : undefined,
        messages,
        last: messages.at(-1),
        unread,
        pinned: pins[thread.id] ?? !!thread.pinned,
      };
    });

    infos.sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return (b.last?.createdAt ?? "").localeCompare(a.last?.createdAt ?? "");
    });
    return infos;
  }, [data, sent, readAt, pins, groups, viewOnly]);
}

/** "çevrimiçi · Görevler ekranında" / "son görülme 2 saat önce" */
export function statusLine(p: Presence | undefined, now: string) {
  if (!p) return "";
  if (p.status === "OFFLINE") return `son görülme ${relativeTime(p.since, now)}`;
  const where = SCREENS[p.screen]?.label;
  return `${p.status === "IDLE" ? "uzakta" : "çevrimiçi"}${where ? ` · ${where} ekranında` : ""}`;
}

/* ─── Süreli ekler ──────────────────────────────────────── */

const DAY = 86_400_000;

/**
 * Sohbet eklerinin ömrü: Ayarlar › Depolama'daki gün sayısı kadar saklanır, sonra silinir.
 * Dosyalar'a kaydedilen ek süresiz kalır. Tarayıcıda yalnızca gösterilir;
 * TODO(Aşama 3): gerçek silme sunucuda her gece çalışan zamanlanmış iş (cron) ile yapılacak.
 */
export type AttachmentLife =
  | { state: "kept" }
  | { state: "forever" }
  | { state: "alive" | "soon"; left: number; ratio: number }
  | { state: "expired" };

export function attachmentLife(createdAt: string, days: number, now: string, kept: boolean): AttachmentLife {
  if (kept) return { state: "kept" };
  if (!days) return { state: "forever" };
  const born = Date.parse(createdAt);
  // Saat dakikada bir ilerler; yeni gönderilen ek "şimdi"den ileride olabilir
  const leftMs = born + days * DAY - Math.max(Date.parse(now), born);
  if (leftMs <= 0) return { state: "expired" };
  const left = Math.min(days, Math.ceil(leftMs / DAY));
  return { state: left <= 3 ? "soon" : "alive", left, ratio: Math.min(1, leftMs / (days * DAY)) };
}

export function lifeLabel(l: AttachmentLife) {
  if (l.state === "kept") return "Dosyalar'da saklanıyor";
  if (l.state === "expired") return "süresi doldu";
  if (l.state === "forever") return "";
  return l.left <= 1 ? "yarın silinecek" : `${l.left} gün kaldı`;
}

/** Konuşma listesindeki önizleme metni */
export function messagePreview(m: ChatMessage) {
  if (m.body) return m.body;
  const a = m.attachment;
  if (!a) return "";
  if (a.kind === "IMAGE") return "📷 Görsel";
  if (a.clip) return "👀 Ekran kaydı";
  if (a.kind === "VIDEO") return "🎬 Video";
  return `📎 ${a.name}`;
}

const EMOJI_ONLY =/^(\p{Extended_Pictographic}|\p{Emoji_Component}|\s)+$/u;
export const isEmojiOnly = (s: string) => s.length <= 12 && EMOJI_ONLY.test(s) && !/^[\d\s#*]+$/.test(s);
