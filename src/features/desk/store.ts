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

/** Yapışkan not renkleri: 0 tereyağı · 1 şeftali · 2 adaçayı · 3 kraft */
export type NoteTint = 0 | 1 | 2 | 3;
export const TINTS: NoteTint[] = [0, 1, 2, 3];
export type Note = {
  id: string;
  text: string;
  /** Raptiyeli: panoda yerinden oynamaz */
  pinned: boolean;
  tint: NoteTint;
  createdAt: string;
  updatedAt: string;
  /**
   * Panodaki yer (piksel, panonun sol üstünden). Gerçek bir masadaki gibi not bırakıldığı yerde
   * kalır; pencere daralınca yalnızca sağ kenardan taşan not içeri itilir. Yoksa boş bir yere dizilir.
   */
  x?: number;
  y?: number;
  /** Üst üste binince hangisi üstte */
  z?: number;
};

/** Yer imlerim: müşteri panelleri, sunucu adresleri, dokümanlar */
export type DeskLink = { id: string; title: string; url: string; createdAt: string };

type Data = { todos: Todo[]; notes: Note[]; links: DeskLink[]; seeded: boolean; linksSeeded: boolean };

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
  addNote: (text: string, tint?: NoteTint, pos?: { x: number; y: number }) => Note;
  updateNote: (id: string, patch: Partial<Note>) => void;
  /** Panoda taşı (yazı değişmediği için "güncellendi" sayılmaz) ve en üste al */
  moveNote: (id: string, x: number, y: number) => void;
  raiseNote: (id: string) => void;
  /** Yeri olmayan notlara kendiliğinden dizildikleri yeri kalıcı yazar (sonra genişlik değişse de kaymazlar) */
  placeNotes: (pos: Record<string, { x: number; y: number }>) => void;
  removeNote: (id: string) => Note | undefined;
  restoreNote: (n: Note) => void;
  /** Nottaki n. "[ ]" satırını işaretler / kaldırır */
  toggleCheck: (id: string, line: number) => void;
  addLink: (l: Pick<DeskLink, "title" | "url">) => DeskLink;
  updateLink: (id: string, patch: Partial<DeskLink>) => void;
  removeLink: (id: string) => DeskLink | undefined;
  restoreLink: (l: DeskLink) => void;
};

const EMPTY: Data = { todos: [], notes: [], links: [], seeded: false, linksSeeded: false };
const topZ = (notes: Note[]) => notes.reduce((m, n) => Math.max(m, n.z ?? 0), 0);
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

      addNote: (text, tint = 0, pos) => {
        const n: Note = {
          id: uid(),
          text,
          pinned: false,
          tint,
          createdAt: iso(),
          updatedAt: iso(),
          ...(pos ? { x: pos.x, y: pos.y } : {}),
          z: topZ(get().notes) + 1,
        };
        set((s) => ({ notes: [n, ...s.notes] }));
        return n;
      },
      moveNote: (id, x, y) =>
        set((s) => {
          const z = topZ(s.notes) + 1;
          return { notes: s.notes.map((n) => (n.id === id ? { ...n, x, y, z } : n)) };
        }),
      placeNotes: (pos) =>
        set((s) => ({
          notes: s.notes.map((n) => (n.x == null && pos[n.id] ? { ...n, x: Math.round(pos[n.id].x), y: Math.round(pos[n.id].y) } : n)),
        })),
      raiseNote: (id) =>
        set((s) => {
          const me = s.notes.find((n) => n.id === id);
          const z = topZ(s.notes);
          if (!me || (me.z ?? 0) === z) return s;
          return { notes: s.notes.map((n) => (n.id === id ? { ...n, z: z + 1 } : n)) };
        }),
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

      addLink: (l) => {
        const link: DeskLink = { id: uid(), title: l.title, url: l.url, createdAt: iso() };
        set((s) => ({ links: [...s.links, link] }));
        return link;
      },
      updateLink: (id, patch) => set((s) => ({ links: s.links.map((l) => (l.id === id ? { ...l, ...patch } : l)) })),
      removeLink: (id) => {
        const l = get().links.find((x) => x.id === id);
        set((s) => ({ links: s.links.filter((x) => x.id !== id) }));
        return l;
      },
      restoreLink: (l) => set((s) => (s.links.some((x) => x.id === l.id) ? s : { links: [...s.links, l] })),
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
      version: 3,
      // v1 → v2: yer imleri eklendi; notların yeri ilk açılışta kendiliğinden dizilir
      // v2 → v3: x oran (0–1) yerine piksel; eski oran ~1000 px genişlikteki panoya göre çevrilir
      migrate: (persisted, from) => {
        const p = (persisted ?? {}) as Partial<Data>;
        const notes =
          from < 3
            ? (p.notes ?? []).map((n) => (n.x == null ? n : { ...n, x: Math.round(18 + n.x * (1000 - 212 - 36)) }))
            : (p.notes ?? []);
        return { ...EMPTY, ...p, notes, links: p.links ?? [], linksSeeded: p.linksSeeded ?? false } as State;
      },
      partialize: (s): Data => ({
        todos: s.todos,
        notes: s.notes,
        links: s.links,
        seeded: s.seeded,
        linksSeeded: s.linksSeeded,
      }),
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
    if (!useDesk.getState().linksSeeded) seedLinks();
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
    {
      id: uid(),
      text: "Emre'nin doğum günü cuma 🎂\nPasta: #ofis",
      pinned: false,
      tint: 0,
      createdAt: now,
      updatedAt: now,
    },
  ];
  useDesk.setState({ todos, notes, seeded: true });
}

/** Yer imleri için birkaç örnek: silinebilir, değiştirilebilir */
function seedLinks() {
  const now = iso();
  const links: DeskLink[] = [
    { id: uid(), title: "Sunucu paneli", url: "https://panel.guzelteknoloji.com", createdAt: now },
    { id: uid(), title: "Kasa Pro · test", url: "https://kasa-test.guzelteknoloji.com", createdAt: now },
    { id: uid(), title: "Bayi portalı", url: "https://bayi.guzelteknoloji.com", createdAt: now },
  ];
  useDesk.setState((s) => ({ links: [...s.links, ...links], linksSeeded: true }));
}

/* ── Arayüz durumu (saklanmaz) ───────────────────────────── */

type Ui = { padOpen: boolean; setPad: (open: boolean) => void };
export const useDeskUi = create<Ui>()((set) => ({ padOpen: false, setPad: (padOpen) => set({ padOpen }) }));
export const openQuickNote = () => useDeskUi.getState().setPad(true);

/** Notun içindeki #etiketler */
export function tagsOf(text: string) {
  return [...new Set([...text.matchAll(/(?:^|\s)#([\p{L}\p{N}_-]+)/gu)].map((m) => m[1].toLocaleLowerCase("tr-TR")))];
}
