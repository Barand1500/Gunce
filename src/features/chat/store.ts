"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Attachment, ChatMessage, ChatThread } from "@/server/types";

/**
 * Sessiz saatler: mesai dışındaki birine yazılan, sabah iletilmeyi bekleyen mesaj.
 * TODO(Aşama 8): sıra sunucuda tutulacak, zamanı gelince sunucudaki zamanlanmış iş (cron) iletecek.
 * Şimdilik tarayıcı iletir: Günce açıkken zamanı gelince, kapalıysa bir sonraki açılışta (mesajın
 * zamanı yine planlanan an olur).
 */
export type QueuedMessage = {
  id: string;
  threadId: string;
  authorId: string;
  body: string;
  attachments: Attachment[];
  /** İletileceği an (ISO) */
  sendAt: string;
  /** "yarın sabah 09:00'da" */
  sendLabel: string;
  createdAt: string;
};

/**
 * Sohbet istemci durumu — veritabanı/gerçek zamanlı bağlantı gelene kadar
 * gönderilen mesajlar, okundu bilgisi ve "yazıyor…" göstergesi burada tutulur.
 * Hazır yanıtlar, sabitlemeler ve oluşturulan gruplar tarayıcıda saklanır
 * (TODO(Aşama 8): kullanıcı kaydına / veritabanına taşınacak).
 */
type State = {
  sent: ChatMessage[];
  /** threadId → okundu olarak işaretlendiği an (ISO) */
  readAt: Record<string, string>;
  /** threadId → yazan kişi kimliği */
  typing: Record<string, string | undefined>;
  /** Kullanıcının hazır yanıtları */
  quickReplies: string[];
  /** threadId → sabit mi (sunucu değerini ezer) */
  pins: Record<string, boolean>;
  /** Bu tarayıcıda oluşturulan gruplar ve başlatılan birebir sohbetler */
  groups: ChatThread[];
  /** Dosyalar'a kaydedilen (süresi dolmayacak) sohbet eklerinin kimlikleri */
  kept: string[];
  /** Sabah iletilmeyi bekleyenler (Sessiz saatler) */
  queued: QueuedMessage[];
  enqueue: (q: QueuedMessage) => void;
  /** Sıradan çıkarır (iptal / düzenle / şimdi gönder) ve çıkanı döner */
  dequeue: (id: string) => QueuedMessage | undefined;
  send: (m: ChatMessage) => void;
  keep: (attachmentId: string) => void;
  markRead: (threadId: string, at: string) => void;
  setTyping: (threadId: string, userId?: string) => void;
  addQuickReply: (text: string) => void;
  removeQuickReply: (text: string) => void;
  setPinned: (threadId: string, pinned: boolean) => void;
  addGroup: (t: ChatThread) => void;
};

export const DEFAULT_QUICK_REPLIES = [
  "Eline sağlık 👏",
  "Toplantıda konuşalım",
  "Bugünkü raporunu girer misin?",
  "Harika iş, devam!",
  "Müsait olunca arar mısın?",
];

export const useChat = create<State>()(
  persist(
    (set, get) => ({
      sent: [],
      readAt: {},
      typing: {},
      quickReplies: DEFAULT_QUICK_REPLIES,
      pins: {},
      groups: [],
      kept: [],
      queued: [],
      enqueue: (q) => set((s) => ({ queued: [...s.queued.filter((x) => x.id !== q.id), q] })),
      dequeue: (id) => {
        const q = get().queued.find((x) => x.id === id);
        set((s) => ({ queued: s.queued.filter((x) => x.id !== id) }));
        return q;
      },
      send: (m) => set((s) => ({ sent: [...s.sent, m] })),
      keep: (id) => set((s) => (s.kept.includes(id) ? s : { kept: [...s.kept, id] })),
      markRead: (threadId, at) => set((s) => ({ readAt: { ...s.readAt, [threadId]: at } })),
      setTyping: (threadId, userId) => set((s) => ({ typing: { ...s.typing, [threadId]: userId } })),
      addQuickReply: (text) =>
        set((s) => {
          const t = text.trim().slice(0, 200);
          if (!t || s.quickReplies.includes(t)) return s;
          return { quickReplies: [...s.quickReplies, t] };
        }),
      removeQuickReply: (text) => set((s) => ({ quickReplies: s.quickReplies.filter((q) => q !== text) })),
      setPinned: (threadId, pinned) => set((s) => ({ pins: { ...s.pins, [threadId]: pinned } })),
      // Aynı kimlik iki kez eklenmez (birebir sohbetin kimliği iki kişiden türer)
      addGroup: (t) => set((s) => (s.groups.some((g) => g.id === t.id) ? s : { groups: [...s.groups, t] })),
    }),
    {
      name: "gunce-chat",
      skipHydration: true,
      // Depodan okunmadan önce yapılan bir yazma (ör. okundu işareti) saklananı ezmesin
      storage: createJSONStorage(() => ({
        getItem: (n) => localStorage.getItem(n),
        setItem: (n, v) => {
          if (useChat.persist.hasHydrated()) localStorage.setItem(n, v);
        },
        removeItem: (n) => localStorage.removeItem(n),
      })),
      partialize: (s) => ({
        // Gönderilen mesajlar da saklanır (son 500). Tarayıcıdaki geçici dosya
        // bağlantıları (blob:) yenilemeden sonra çalışmaz: adı/boyutu kalır, bağlantı düşer.
        sent: s.sent.slice(-500).map((m) =>
          m.attachment?.url?.startsWith("blob:") ? { ...m, attachment: { ...m.attachment, url: undefined } } : m,
        ),
        quickReplies: s.quickReplies,
        pins: s.pins,
        groups: s.groups,
        kept: s.kept,
        // Bekleyenler de yenilemede kalır (geçici dosya bağlantıları düşer)
        queued: s.queued.map((q) => ({
          ...q,
          attachments: q.attachments.map((a) => (a.url?.startsWith("blob:") ? { ...a, url: undefined } : a)),
        })),
      }),
    },
  ),
);

export const EMOJIS = ["👍", "👏", "🙏", "😄", "🎉", "☕"];

/** Grup simgesi seçenekleri */
export const GROUP_EMOJIS = ["💬", "🚀", "🎯", "🛠️", "🎨", "📱", "🧪", "☕", "🔥", "🌙", "📦", "🎈"];

/** Grup renkleri — token'lardan */
export const GROUP_COLORS: Record<string, string> = {
  sunset: "linear-gradient(135deg, var(--sunset-4), var(--sunset-2) 55%, var(--sunset-1))",
  teal: "linear-gradient(135deg, var(--chart-3), color-mix(in srgb, var(--chart-3) 55%, var(--sunset-3)))",
  sage: "linear-gradient(135deg, var(--chart-4), color-mix(in srgb, var(--chart-4) 50%, var(--sunset-3)))",
  plum: "linear-gradient(135deg, var(--chart-5), color-mix(in srgb, var(--chart-5) 50%, var(--sunset-1)))",
  sand: "linear-gradient(135deg, var(--sunset-2), var(--sunset-3))",
};

export const AUTO_REPLIES = [
  "Tamamdır, hemen bakıyorum 👍",
  "Teşekkürler! 🙏",
  "Anlaşıldı, akşama kadar hallederim.",
  "Süper, not aldım ✍️",
  "Olur, birazdan dönüş yapıyorum.",
  "Harika, sağ olun 😊",
];

/** Dosya gelince verilen örnek yanıtlar */
export const AUTO_FILE_REPLIES = [
  "Geldi, teşekkürler! 📥",
  "İndiriyorum, bakıp dönüyorum 👀",
  "Elinize sağlık, hemen inceliyorum.",
  "Tamamdır, aldım 👍",
];

/** "Bak şuna" ekran kaydı gelince örnek yanıtlar */
export const AUTO_CLIP_REPLIES = [
  "Hah, şimdi anladım 👀 Bakıyorum.",
  "Gördüm! 5 dakikaya düzeltiyorum 🔧",
  "Kayıt süper olmuş, AnyDesk'e gerek kalmadı 😄",
  "Tamam, sorun belli. Hemen dönüyorum.",
];
