"use client";

import { useMemo } from "react";
import { SCREENS } from "@/components/shell/nav";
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

  return useMemo(() => {
    const all = [...data.messages, ...sent].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const userOf = (id: string) => data.users.find((u) => u.id === id);

    const infos: ThreadInfo[] = [...data.threads, ...groups].map((thread) => {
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
  }, [data, sent, readAt, pins, groups]);
}

/** "çevrimiçi · Görevler ekranında" / "son görülme 2 saat önce" */
export function statusLine(p: Presence | undefined, now: string) {
  if (!p) return "";
  if (p.status === "OFFLINE") return `son görülme ${relativeTime(p.since, now)}`;
  const where = SCREENS[p.screen]?.label;
  return `${p.status === "IDLE" ? "uzakta" : "çevrimiçi"}${where ? ` · ${where} ekranında` : ""}`;
}

const EMOJI_ONLY = /^(\p{Extended_Pictographic}|\p{Emoji_Component}|\s)+$/u;
export const isEmojiOnly = (s: string) => s.length <= 12 && EMOJI_ONLY.test(s) && !/^[\d\s#*]+$/.test(s);
