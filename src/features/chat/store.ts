"use client";

import { create } from "zustand";
import type { ChatMessage } from "@/server/types";

/**
 * Sohbet istemci durumu — veritabanı/gerçek zamanlı bağlantı gelene kadar
 * gönderilen mesajlar, okundu bilgisi ve "yazıyor…" göstergesi burada tutulur.
 */
type State = {
  sent: ChatMessage[];
  /** threadId → okundu olarak işaretlendiği an (ISO) */
  readAt: Record<string, string>;
  /** threadId → yazan kişi kimliği */
  typing: Record<string, string | undefined>;
  send: (m: ChatMessage) => void;
  markRead: (threadId: string, at: string) => void;
  setTyping: (threadId: string, userId?: string) => void;
};

export const useChat = create<State>((set) => ({
  sent: [],
  readAt: {},
  typing: {},
  send: (m) => set((s) => ({ sent: [...s.sent, m] })),
  markRead: (threadId, at) => set((s) => ({ readAt: { ...s.readAt, [threadId]: at } })),
  setTyping: (threadId, userId) => set((s) => ({ typing: { ...s.typing, [threadId]: userId } })),
}));

export const QUICK_REPLIES = [
  "Eline sağlık 👏",
  "Toplantıda konuşalım",
  "Bugünkü raporunu girer misin?",
  "Harika iş, devam!",
  "Müsait olunca arar mısın?",
];

export const EMOJIS = ["👍", "👏", "🙏", "😄", "🎉", "☕"];

export const AUTO_REPLIES = [
  "Tamamdır, hemen bakıyorum 👍",
  "Teşekkürler! 🙏",
  "Anlaşıldı, akşama kadar hallederim.",
  "Süper, not aldım ✍️",
  "Olur, birazdan dönüş yapıyorum.",
  "Harika, sağ olun 😊",
];
