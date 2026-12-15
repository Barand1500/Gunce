"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { addDays, keyOf } from "./parse";

/**
 * Masam — kişiye özel yapılacaklar ve notlar.
 *
 * Yalnızca sahibi görür (patron dahil kimse göremez). Tarayıcıda kişi başına ayrı anahtarda
 * saklanır: "gunce-desk:<kullanıcıId>". Aynı tarayıcıda başka biri giriş yaparsa
 * `bindDesk()` depoyu boşaltıp o kişinin masasını yükler.
 *
 * TODO(Aşama 1): `DeskItem` tablosuna taşınacak (ownerId zorunlu; okuma/yazma yalnızca sahibi).
 */

export type Todo = {
  id: string;
  title: string;
  /** "YYYY-MM-DD" (Türkiye saati); yoksa "Bir gün" */
  due?: string;
  /** "HH:MM" */
  time?: string;
  /** Bölüm içindeki sıra (küçük olan üstte) */
  order: number;
  createdAt: string;
  doneAt?: string;
  /** Saati gelince hatırlatıldı mı */
  remindedAt?: string;
};

export type NoteTint = 0 | 1 | 2;
export type Note = {
  id: string;
  text: string;
  pinned: boolean;
  tint: NoteTint;
  createdAt: string;
  updatedAt: string;
};

type Data = { todos: Todo[]; notes: Note[]; seeded: boolean };

type State = Data & {
  /** Bu kişinin masası yüklendi mi (yüklenmeden çizilmez, üzerine yazılmaz) */
  ready: boolean;
  owner: string | null;
  addTodo: (t: Pick<Todo, "title" | "due" | "time">) => Todo;
  updateTodo: (id: string, patch: Partial<Todo>) => void;
  toggleTodo: (id: string) => void;
  removeTodo: (id: string) => Todo | undefined;
  restoreTodo: (t: Todo) => void;
  clearDone: () => void;
  /** Bugünün yarım kalanlarını yarına taşır */
  carryOver: (ids: string[], to: string) => void;
  addNote: (text: string, tint?: NoteTint) => Note;
  updateNote: (id: string, patch: Partial<Note>) => void;
  removeNote: (id: string) => Note | undefined;
  restoreNote: (n: Note) => void;
  /** Nottaki n. "[ ]" satırını işaretler / kaldırır */
  toggleCheck: (id: string, line: number) => void;
};

const EMPTY: Data = { todos: [], notes: [], seeded: false };
const uid = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `d-${Date.now()}-${Math.random()}`);
const iso = () => new Date().toISOString();

/** Yükleme bitmeden yazmayı engeller: aksi hâlde boş durum kayıtlı masanın üzerine yazılır */
let writable = false;

export const useDesk = create<State>()(
  persist(
    (set, get) => ({
      ...EMPTY,
      ready: false,
      owner: null,

      addTodo: (t) => {
        const orders = get().todos.map((x) => x.order);
        const todo: Todo = {
          id: uid(),
          title: t.title,
          due: t.due,
          time: t.time,
          // Yeni iş bölümünün en üstüne
          order: (orders.length ? Math.min(...orders) : 0) - 1,
          createdAt: iso(),
        };
        set((s) => ({ todos: [...s.todos, todo] }));
        return todo;
      },
      updateTodo: (id, patch) => set((s) => ({ todos: s.todos.map((t) => (t.id === id ? { ...t, ...patch } : t)) })),
      toggleTodo: (id) =>
        set((s) => ({ todos: s.todos.map((t) => (t.id === id ? { ...t, doneAt: t.doneAt ? undefined : iso() } : t)) })),
      removeTodo: (id) => {
        const t = get().todos.find((x) => x.id === id);
        set((s) => ({ todos: s.todos.filter((x) => x.id !== id) }));
        return t;
      },
      restoreTodo: (t) => set((s) => (s.todos.some((x) => x.id === t.id) ? s : { todos: [...s.todos, t] })),
      clearDone: () => set((s) => ({ todos: s.todos.filter((t) => !t.doneAt) })),
      carryOver: (ids, to) =>
        set((s) => ({ todos: s.todos.map((t) => (ids.includes(t.id) ? { ...t, due: to, remindedAt: undefined } : t)) })),

      addNote: (text, tint = 0) => {
        const n: Note = { id: uid(), text, pinned: false, tint, createdAt: iso(), updatedAt: iso() };
        set((s) => ({ notes: [n, ...s.notes] }));
        return n;
      },
      updateNote: (id, patch) =>
        set((s) => ({ notes: s.notes.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: iso() } : n)) })),
      removeNote: (id) => {
        const n = get().notes.find((x) => x.id === id);
        set((s) => ({ notes: s.notes.filter((x) => x.id !== id) }));
        return n;
      },
      restoreNote: (n) => set((s) => (s.notes.some((x) => x.id === n.id) ? s : { notes: [...s.notes, n] })),
      toggleCheck: (id, line) =>
        set((s) => ({
          notes: s.notes.map((n) => {
            if (n.id !== id) return n;
            const lines = n.text.split("\n");
            const l = lines[line] ?? "";
            lines[line] = /^\s*\[\s\]/.test(l) ? l.replace("[ ]", "[x]") : l.replace(/\[[xX]\]/, "[ ]");
            return { ...n, text: lines.join("\n"), updatedAt: iso() };
          }),
        })),
    }),
    {
      name: "gunce-desk",
      skipHydration: true,
      storage: createJSONStorage(() => ({
        getItem: (k) => localStorage.getItem(k),
        setItem: (k, v) => {
          if (writable) localStorage.setItem(k, v);
        },
        removeItem: (k) => localStorage.removeItem(k),
      })),
      partialize: (s): Data => ({ todos: s.todos, notes: s.notes, seeded: s.seeded }),
    },
  ),
);

/**
 * Masayı oturumdaki kişiye bağlar. Kişi değişince (başka biri giriş yaptı) önceki kişinin
 * masası bellekten silinir ve yenisinin masası kendi anahtarından yüklenir.
 */
export function bindDesk(userId: string) {
  if (useDesk.getState().owner === userId) return;
  writable = false;
  useDesk.setState({ ...EMPTY, ready: false, owner: userId });
  useDesk.persist.setOptions({ name: `gunce-desk:${userId}` });
  void Promise.resolve(useDesk.persist.rehydrate()).then(() => {
    // Bu arada başka bir kişiye geçildiyse dokunma
    if (useDesk.getState().owner !== userId) return;
    writable = true;
    if (!useDesk.getState().seeded) seed();
    useDesk.setState({ ready: true });
  });
}

/** İlk açılışta masada birkaç tatlı örnek dursun */
function seed() {
  const today = keyOf(Date.now());
  const now = iso();
  const todos: Todo[] = [
    { id: uid(), title: "Güni'yi tanı 👋 Sağ üstteki G'ye tıkla", due: today, order: -3, createdAt: now },
    { id: uid(), title: "Yukarıya “yarın 15:00 müşteriyi ara” yazmayı dene", due: today, order: -2, createdAt: now },
    { id: uid(), title: "Haftalık yedekleri kontrol et", due: addDays(today, 1), time: "10:00", order: -1, createdAt: now },
    { id: uid(), title: "Kitaplıktaki o kitabı bitir 📚", order: 0, createdAt: now },
  ];
  const notes: Note[] = [
    {
      id: uid(),
      text: "Bu hafta #plan\n[ ] Bayi portalı demosu\n[x] Sunucu yedeği\n[ ] Ofise çay siparişi 🍵",
      pinned: true,
      tint: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: uid(),
      text: "Müşteri raporlarını tek tıkla PDF olarak indirme fikri. Patrona sunarken Kapadokya fotoğrafı ekle 🎈 #fikir",
      pinned: false,
      tint: 2,
      createdAt: now,
      updatedAt: now,
    },
  ];
  useDesk.setState({ todos, notes, seeded: true });
}

/* ── Arayüz durumu (saklanmaz) ───────────────────────────── */

type Ui = { padOpen: boolean; setPad: (open: boolean) => void };
export const useDeskUi = create<Ui>()((set) => ({ padOpen: false, setPad: (padOpen) => set({ padOpen }) }));
export const openQuickNote = () => useDeskUi.getState().setPad(true);

/** Notun içindeki #etiketler */
export function tagsOf(text: string) {
  return [...new Set([...text.matchAll(/(?:^|\s)#([\p{L}\p{N}_-]+)/gu)].map((m) => m[1].toLocaleLowerCase("tr-TR")))];
}
