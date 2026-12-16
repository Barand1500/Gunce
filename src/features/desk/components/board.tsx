"use client";

import { AnimatePresence, animate, motion, useMotionValue } from "motion/react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { FileText, MoreHorizontal, Move, Pencil, Pin, PinOff, Plus, Trash2, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Floating } from "@/components/ui/floating";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/stores/workspace";
import { sendToReport } from "../bridge";
import { TINTS, tagsOf, useDesk, type Note, type NoteTint } from "../store";

/**
 * Pano: yapışkan notların serbestçe durduğu yer.
 *  • sürükle-bırak (yer kişi başına saklanır), raptiyeli not yerinden oynamaz
 *  • boş bir yere çift tıkla → oraya yeni not; köşedeki çöpe sürükle → sil (geri alınabilir)
 *  • klavye: not seçiliyken oklar taşır (Shift ile hızlı), Enter düzenler, Delete siler
 * Telefonda serbest pano yerine iki sütunluk bir yığın olur.
 */

const W = 212; // not genişliği
const H_EST = 188; // yerleşim için tahmini yükseklik
const GAP = 22;
const PAD = 18;
const MIN_H = 520;

const TINT_BG: Record<NoteTint, string> = {
  0: "bg-sticky-1",
  1: "bg-sticky-2",
  2: "bg-sticky-3",
  3: "bg-sticky-4",
};
const TINT_NAME: Record<NoteTint, string> = { 0: "Tereyağı", 1: "Şeftali", 2: "Adaçayı", 3: "Kraft" };

/** Kimliğe göre sabit, küçük bir eğiklik (hidrasyon dostu: rastgele değil) */
function tilt(id: string, pinned: boolean) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  const r = ((Math.abs(h) % 1000) / 1000) * 2 - 1; // -1..1
  return Math.round(r * (pinned ? 1.2 : 3.2) * 10) / 10;
}

type Rect = { x: number; y: number };

/** Yeri olmayan notları, yerleşmiş notlara çarpmayan ilk boşluğa dizer */
export function layoutNotes(notes: Note[], width: number) {
  // Sağ kenardan taşmasın: pencere daralınca yalnızca kenardaki notlar içeri itilir, gerisi yerinde kalır
  const maxX = Math.max(PAD, width - W - PAD);
  const pos = new Map<string, Rect>();
  const taken: Rect[] = [];
  for (const n of notes) {
    if (n.x == null || n.y == null) continue;
    const p = { x: Math.min(Math.max(PAD, n.x), maxX), y: n.y };
    pos.set(n.id, p);
    taken.push(p);
  }
  const cols = Math.max(1, Math.floor((width - PAD * 2 + GAP) / (W + GAP)));
  const hits = (p: Rect) => taken.some((t) => Math.abs(t.x - p.x) < W + 6 && Math.abs(t.y - p.y) < H_EST);
  let slot = 0;
  for (const n of notes) {
    if (pos.has(n.id)) continue;
    let p: Rect;
    do {
      const c = slot % cols;
      const r = Math.floor(slot / cols);
      p = { x: PAD + c * (W + GAP), y: PAD + r * (H_EST + GAP) };
      slot++;
    } while (hits(p) && slot < 400);
    pos.set(n.id, p);
    taken.push(p);
  }
  return { pos };
}

export function Board() {
  const notes = useDesk((s) => s.notes);
  const addNote = useDesk((s) => s.addNote);
  const removeNote = useDesk((s) => s.removeNote);
  const restoreNote = useDesk((s) => s.restoreNote);
  const toast = useWorkspace((s) => s.toast);
  const board = useRef<HTMLDivElement>(null);
  const trash = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [desktop, setDesktop] = useState(true);
  const [editing, setEditing] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [trashHot, setTrashHot] = useState(false);
  const [tag, setTag] = useState<string | null>(null);

  // Pano genişliği (yerleşim oranla saklanır: ekran daralınca notlar sığar)
  useLayoutEffect(() => {
    const el = board.current;
    if (!el) return;
    const mq = window.matchMedia("(min-width: 1024px)");
    const sync = () => {
      setDesktop(mq.matches);
      setWidth(el.clientWidth);
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    mq.addEventListener("change", sync);
    return () => {
      ro.disconnect();
      mq.removeEventListener("change", sync);
    };
  }, []);

  const { pos } = layoutNotes(notes, width || 900);
  const placeNotes = useDesk((s) => s.placeNotes);

  // Kendiliğinden dizilen notların yeri ilk ölçümde kalıcı olur: pencere sonra daralıp genişlese de kaymazlar
  useEffect(() => {
    if (!width || !desktop) return;
    const loose = notes.filter((n) => n.x == null || n.y == null);
    if (!loose.length) return;
    const at = layoutNotes(notes, width).pos;
    placeNotes(Object.fromEntries(loose.flatMap((n) => (at.has(n.id) ? [[n.id, at.get(n.id)!]] : []))));
  }, [notes, width, desktop, placeNotes]);
  const bottom = Math.max(0, ...[...pos.values()].map((p) => p.y + H_EST + 40));
  const height = Math.max(MIN_H, bottom);
  const allTags = [...new Set(notes.flatMap((n) => tagsOf(n.text)))].sort((a, b) => a.localeCompare(b, "tr"));

  const nextTint = (): NoteTint => TINTS[notes.length % TINTS.length];

  const dropNew = (at?: Rect) => {
    let p = at;
    if (!p) {
      // İlk boş yuva: yerleşim fonksiyonuna geçici bir not sorulur
      const probe = { id: "__probe", text: "", pinned: false, tint: 0, createdAt: "", updatedAt: "" } as Note;
      p = layoutNotes([...notes, probe], width || 900).pos.get("__probe")!;
    }
    const n = addNote("", nextTint(), { x: Math.round(Math.max(PAD, p.x)), y: Math.max(PAD, p.y) });
    setEditing(n.id);
  };

  const onBoardDouble = (e: React.MouseEvent) => {
    if (!desktop || e.target !== e.currentTarget) return;
    const r = board.current!.getBoundingClientRect();
    dropNew({ x: e.clientX - r.left - W / 2, y: e.clientY - r.top - 24 });
  };

  const trashNote = (id: string) => {
    const n = removeNote(id);
    if (n && n.text.trim()) toast("Not çöpe atıldı", "info", { label: "Geri al", run: () => restoreNote(n) });
  };

  return (
    <section aria-label="Pano" className="relative">
      <div className="mb-2 flex flex-wrap items-center gap-1.5 px-1">
        <h2 className="mr-1 font-display text-[1.05rem] font-semibold tracking-tight">Pano</h2>
        <span className="hidden text-xs text-muted-foreground lg:inline">Boş bir yere çift tıkla, not yapıştır</span>
        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          {allTags.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTag(tag === t ? null : t)}
              className={cn(
                "flex h-7 items-center gap-1 rounded-full border px-2.5 text-xs font-medium transition-colors",
                tag === t ? "border-primary/40 bg-primary/10 text-primary" : "border-border bg-card/50 text-muted-foreground hover:text-foreground",
              )}
            >
              #{t}
              {tag === t && <X className="size-3" />}
            </button>
          ))}
          <button
            type="button"
            onClick={() => dropNew()}
            className="flex h-8 items-center gap-1.5 rounded-full bg-foreground px-3.5 text-xs font-semibold text-background transition-opacity hover:opacity-90"
          >
            <Plus className="size-3.5" /> Not yapıştır
          </button>
        </div>
      </div>

      <div
        ref={board}
        onDoubleClick={onBoardDouble}
        className={cn(
          "relative rounded-[22px] border border-dashed border-desk-edge transition-colors",
          desktop ? "" : "grid grid-cols-2 gap-3 p-3 sm:grid-cols-3",
          dragging && "border-primary/30",
        )}
        style={
          desktop
            ? {
                height,
                backgroundImage: "radial-gradient(var(--desk-dot) 1.2px, transparent 1.4px)",
                backgroundSize: "22px 22px",
              }
            : undefined
        }
      >
        <AnimatePresence>
          {width > 0 &&
            notes.map((n) => (
              <Sticky
                key={n.id}
                note={n}
                at={pos.get(n.id)!}
                width={width}
                desktop={desktop}
                boardHeight={height}
                trashRef={trash}
                editing={editing === n.id}
                dim={!!tag && !tagsOf(n.text).includes(tag)}
                onEdit={(on) => setEditing(on ? n.id : null)}
                onTag={setTag}
                onDragState={(on) => {
                  setDragging(on);
                  if (!on) setTrashHot(false);
                }}
                onTrashHot={setTrashHot}
                onTrash={() => trashNote(n.id)}
              />
            ))}
        </AnimatePresence>

        {notes.length === 0 && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center text-center lg:pointer-events-none">
            <div>
              <p className="font-display text-lg font-semibold">Pano bomboş</p>
              <p className="mt-1 text-sm text-muted-foreground">Bir fikir, bir numara, bir hatırlatma… ilk notu yapıştır.</p>
            </div>
          </div>
        )}

        {/* Çöp köşesi: yalnızca serbest panoda */}
        {desktop && (
          <motion.div
            ref={trash}
            aria-hidden
            animate={{ scale: trashHot ? 1.25 : dragging ? 1.08 : 1, opacity: dragging ? 1 : 0.45 }}
            transition={{ type: "spring", stiffness: 420, damping: 22 }}
            className={cn(
              "absolute right-4 bottom-4 grid size-14 place-items-center rounded-full border-2 border-dashed transition-colors",
              trashHot ? "border-destructive bg-destructive/12 text-destructive" : "border-desk-edge text-muted-foreground",
            )}
          >
            <motion.span animate={trashHot ? { rotate: [-8, 8, -6, 0] } : { rotate: 0 }} transition={{ duration: 0.4 }}>
              <Trash2 className="size-5" />
            </motion.span>
          </motion.div>
        )}
      </div>
    </section>
  );
}

/* ── Yapışkan not ─────────────────────────────────────────── */

function Sticky({
  note,
  at,
  width,
  desktop,
  boardHeight,
  trashRef,
  editing,
  dim,
  onEdit,
  onTag,
  onDragState,
  onTrashHot,
  onTrash,
}: {
  note: Note;
  at: Rect;
  width: number;
  desktop: boolean;
  boardHeight: number;
  trashRef: React.RefObject<HTMLDivElement | null>;
  editing: boolean;
  dim: boolean;
  onEdit: (on: boolean) => void;
  onTag: (t: string) => void;
  onDragState: (on: boolean) => void;
  onTrashHot: (on: boolean) => void;
  onTrash: () => void;
}) {
  const updateNote = useDesk((s) => s.updateNote);
  const moveNote = useDesk((s) => s.moveNote);
  const raiseNote = useDesk((s) => s.raiseNote);
  const toggleCheck = useDesk((s) => s.toggleCheck);
  const removeNote = useDesk((s) => s.removeNote);
  const toast = useWorkspace((s) => s.toast);
  const reduce = useReducedMotion();
  const [text, setText] = useState(note.text);
  const [menu, setMenu] = useState(false);
  const [drag, setDrag] = useState(false);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const self = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  const x = useMotionValue(at.x);
  const y = useMotionValue(at.y);
  const rot = tilt(note.id, note.pinned);
  const r = useMotionValue(rot);
  const fluttering = useRef(false);

  // Eğiklik değişince (raptiye takılınca daha düz durur) yavaşça yerine otursun
  useEffect(() => {
    if (fluttering.current) return;
    const a = animate(r, rot, { type: "spring", stiffness: 200, damping: 18 });
    return () => a.stop();
  }, [rot, r]);

  // Yer dışarıdan değişince (ekran genişledi, klavyeyle taşındı) yumuşakça oraya git
  useEffect(() => {
    if (drag) return;
    if (reduce) {
      x.set(at.x);
      y.set(at.y);
      return;
    }
    const a = animate(x, at.x, { type: "spring", stiffness: 380, damping: 34 });
    const b = animate(y, at.y, { type: "spring", stiffness: 380, damping: 34 });
    return () => {
      a.stop();
      b.stop();
    };
  }, [at.x, at.y, drag, reduce, x, y]);

  const lines = note.text.split("\n");
  const total = lines.filter((l) => /^\s*\[[\sxX]\]/.test(l)).length;
  const checked = lines.filter((l) => /^\s*\[[xX]\]/.test(l)).length;
  const first = lines.find((l) => l.trim())?.replace(/^\s*\[[\sxX]\]\s*/, "") ?? "Boş not";

  const save = () => {
    onEdit(false);
    const t = text.trim();
    if (!t) {
      // Hiç yazılmamış yeni not sessizce kalkar; eskisi geri alınabilir silinir
      if (!note.text.trim()) removeNote(note.id);
      else {
        setText(note.text);
      }
      return;
    }
    if (t !== note.text) updateNote(note.id, { text: t });
  };

  const startEdit = () => {
    setText(note.text);
    raiseNote(note.id);
    onEdit(true);
  };

  const place = (px: number, py: number) => {
    const cx = Math.min(width - W - 4, Math.max(4, px));
    const cy = Math.max(4, py);
    moveNote(note.id, Math.round(cx), Math.round(cy));
  };

  /** Not çöpün üstünde mi: çöpün ortası notun içinde kalıyorsa ya da imleç çöpteyse */
  const overTrash = (e: PointerEvent | MouseEvent | TouchEvent) => {
    const t = trashRef.current?.getBoundingClientRect();
    const me = self.current?.getBoundingClientRect();
    if (!t) return false;
    const cx = t.left + t.width / 2;
    const cy = t.top + t.height / 2;
    if (me && cx > me.left && cx < me.right && cy > me.top && cy < me.bottom) return true;
    const p = "clientX" in e ? { x: e.clientX, y: e.clientY } : { x: e.changedTouches[0]?.clientX ?? 0, y: e.changedTouches[0]?.clientY ?? 0 };
    return p.x > t.left - 12 && p.x < t.right + 12 && p.y > t.top - 12 && p.y < t.bottom + 12;
  };

  const togglePin = () => {
    const pinning = !note.pinned;
    updateNote(note.id, { pinned: pinning });
    // Raptiye takılınca not bir kez çırpınır, sonra düz oturur
    if (pinning && !reduce) {
      const to = tilt(note.id, true);
      fluttering.current = true;
      void animate(r, [r.get(), r.get() - 7, to + 5, to - 2.5, to], { duration: 0.7, ease: "easeOut" }).then(() => {
        fluttering.current = false;
      });
    }
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (editing || e.target !== e.currentTarget) return;
    const step = e.shiftKey ? 64 : 16;
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (d && desktop && !note.pinned) {
      e.preventDefault();
      place(at.x + d[0], at.y + d[1]);
    } else if (e.key === "Enter") {
      e.preventDefault();
      startEdit();
    } else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      onTrash();
    }
  };

  const free = desktop;
  const canDrag = free && !note.pinned && !editing;

  return (
    <motion.div
      ref={self}
      role="group"
      tabIndex={0}
      aria-label={`Not: ${first}${note.pinned ? " (raptiyeli)" : ""}. Oklarla taşı, Enter ile düzenle, Delete ile sil.`}
      onKeyDown={onKey}
      initial={{ opacity: 0, scale: 0.85 }}
      animate={{ opacity: dim ? 0.28 : 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.6, transition: { duration: 0.22 } }}
      transition={{ type: "spring", stiffness: 320, damping: 22 }}
      drag={canDrag}
      dragMomentum={false}
      dragElastic={0.05}
      // Sınır sayıyla verilir: panonun kendisi (ref) verilirse motion pencere boyu değişince
      // notları orantılı kaydırır, bırakıldıkları yerde durmazlar
      dragConstraints={{ left: 4, right: Math.max(4, width - W - 4), top: 4, bottom: Math.max(4, boardHeight - 120) }}
      whileDrag={{ scale: 1.06, cursor: "grabbing" }}
      onPointerDown={() => (moved.current = false)}
      onDragStart={() => {
        moved.current = true;
        setDrag(true);
        raiseNote(note.id);
        onDragState(true);
      }}
      onDrag={(e) => onTrashHot(overTrash(e))}
      onDragEnd={(e) => {
        setDrag(false);
        onDragState(false);
        if (overTrash(e)) return onTrash();
        place(x.get(), y.get());
      }}
      style={
        free
          ? { x, y, rotate: r, zIndex: drag ? 999 : (note.z ?? 0) + 1, position: "absolute", left: 0, top: 0, width: W }
          : { rotate: r }
      }
      className={cn(
        "group/sticky flex min-h-40 flex-col rounded-[3px] text-sticky-ink outline-none select-none",
        TINT_BG[note.tint],
        "focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-desk",
        canDrag && "cursor-grab",
        drag
          ? "shadow-[0_30px_40px_-18px_rgb(var(--shadow-color)/0.55),0_4px_10px_rgb(var(--shadow-color)/0.12)]"
          : "shadow-[0_1px_1px_rgb(var(--shadow-color)/0.08),0_12px_18px_-12px_rgb(var(--shadow-color)/0.5)]",
      )}
    >
      {/* Yapışkan şerit: notun üst kısmı bir ton koyu */}
      <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-6 rounded-t-[3px] bg-gradient-to-b from-[var(--sticky-fold)] to-transparent opacity-60" />
      {note.pinned && <Pushpin />}
      {/* Kıvrık köşe */}
      <span
        aria-hidden
        className="pointer-events-none absolute right-0 bottom-0 size-5"
        style={{ background: "linear-gradient(135deg, transparent 50%, var(--sticky-fold) 50%)", borderTopLeftRadius: 4 }}
      />

      <div className="relative flex-1 px-4 pt-5 pb-1">
        {editing ? (
          <textarea
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            onBlur={save}
            onPointerDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                if (!note.text.trim() && !text.trim()) removeNote(note.id);
                setText(note.text);
                onEdit(false);
              }
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) save();
            }}
            rows={Math.min(12, Math.max(5, text.split("\n").length + 1))}
            placeholder={"Yaz bakalım…\n[ ] ile liste\n#etiket ile düzen"}
            className="w-full resize-none bg-transparent text-[0.95rem] leading-relaxed text-sticky-ink outline-none placeholder:text-sticky-ink/40"
          />
        ) : (
          <div
            className="min-h-16 cursor-text space-y-1 text-[0.95rem] leading-relaxed"
            onClick={() => {
              if (moved.current) return;
              startEdit();
            }}
          >
            {note.text.trim() ? (
              lines.map((l, i) => {
                const box = /^\s*\[([\sxX])\]\s?(.*)$/.exec(l);
                if (box) {
                  const on = box[1] !== " ";
                  return (
                    <div key={i} className="flex items-start gap-2">
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleCheck(note.id, i);
                        }}
                        aria-label={on ? "İşareti kaldır" : "İşaretle"}
                        className={cn(
                          "mt-[4px] grid size-4 shrink-0 place-items-center rounded-[4px] border-[1.5px] transition-colors",
                          on ? "border-sticky-ink/70 bg-sticky-ink/80 text-[var(--sticky-1)]" : "border-sticky-ink/40 hover:border-sticky-ink",
                        )}
                      >
                        <motion.svg viewBox="0 0 16 16" className="size-3" fill="none" initial={false} animate={{ scale: on ? 1 : 0 }}>
                          <path d="M3.5 8.5 6.5 11.2 12.5 4.8" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
                        </motion.svg>
                      </button>
                      <span className={cn("min-w-0 break-words transition-colors", on && "text-sticky-ink/45 line-through decoration-sticky-ink/40")}>
                        <Rich text={box[2]} onTag={onTag} />
                      </span>
                    </div>
                  );
                }
                return l.trim() ? (
                  <p key={i} className={cn("break-words whitespace-pre-wrap", i === 0 && "font-semibold")}>
                    <Rich text={l} onTag={onTag} />
                  </p>
                ) : (
                  <div key={i} className="h-2" />
                );
              })
            ) : (
              <p className="text-sticky-ink/40">Boş not — yazmak için dokun</p>
            )}
          </div>
        )}
      </div>

      {total > 0 && !editing && (
        <div className="flex items-center gap-2 px-4 pt-1">
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-sticky-ink/10">
            <motion.div
              className="h-full rounded-full bg-sticky-ink/60"
              initial={false}
              animate={{ width: `${(checked / total) * 100}%` }}
              transition={{ type: "spring", stiffness: 200, damping: 26 }}
            />
          </div>
          <span className="text-[11px] text-sticky-ink/60 tabular-nums">
            {checked}/{total}
          </span>
        </div>
      )}

      {/* Alt eylemler: üzerine gelince */}
      <footer className="flex items-center gap-0.5 px-2 pt-1 pb-2 text-sticky-ink/60">
        <IconBtn label={note.pinned ? "Raptiyeyi çıkar" : "Raptiye tak"} onClick={togglePin}>
          {note.pinned ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />}
        </IconBtn>
        <IconBtn
          label="Rapora ekle"
          onClick={() => {
            if (note.text.trim()) sendToReport(note.text);
          }}
        >
          <FileText className="size-3.5" />
        </IconBtn>
        <span className="flex-1" />
        <button
          ref={menuBtn}
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => setMenu(true)}
          aria-label="Not seçenekleri"
          title="Seçenekler"
          className="grid size-8 place-items-center rounded-full transition-[opacity,background-color] hover:bg-sticky-ink/10 hover:text-sticky-ink lg:opacity-0 lg:group-hover/sticky:opacity-100 lg:group-focus-within/sticky:opacity-100"
        >
          <MoreHorizontal className="size-4" />
        </button>
      </footer>

      <Floating anchor={menuBtn} open={menu} onClose={() => setMenu(false)} width={220} label="Not seçenekleri">
        <div className="p-1.5">
          <MenuItem
            icon={Pencil}
            label="Düzenle"
            onClick={() => {
              setMenu(false);
              startEdit();
            }}
          />
          <MenuItem
            icon={note.pinned ? PinOff : Pin}
            label={note.pinned ? "Raptiyeyi çıkar" : "Raptiye tak"}
            onClick={() => {
              setMenu(false);
              togglePin();
            }}
          />
          <MenuItem
            icon={FileText}
            label="Rapora ekle"
            onClick={() => {
              setMenu(false);
              if (note.text.trim()) sendToReport(note.text);
            }}
          />
          {desktop && !note.pinned && (
            <p className="flex items-center gap-2.5 px-2.5 py-1.5 text-xs text-muted-foreground">
              <Move className="size-4" /> Taşımak için seçip ok tuşları
            </p>
          )}
          <div className="flex items-center gap-1.5 px-2.5 py-2" role="radiogroup" aria-label="Renk">
            {TINTS.map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={note.tint === t}
                aria-label={TINT_NAME[t]}
                title={TINT_NAME[t]}
                onClick={() => updateNote(note.id, { tint: t })}
                className={cn(
                  "size-7 rounded-full border border-border transition-transform hover:scale-110",
                  TINT_BG[t],
                  note.tint === t && "ring-2 ring-foreground ring-offset-2 ring-offset-popover",
                )}
              />
            ))}
          </div>
          <MenuItem
            icon={Trash2}
            label="Sil"
            danger
            onClick={() => {
              setMenu(false);
              const n = removeNote(note.id);
              if (n) toast("Not silindi", "info", { label: "Geri al", run: () => useDesk.getState().restoreNote(n) });
            }}
          />
        </div>
      </Floating>
    </motion.div>
  );
}

/** Raptiye: kırmızı başlı, gölgeli */
function Pushpin() {
  return (
    <span aria-hidden className="pointer-events-none absolute -top-2.5 left-1/2 z-10 -translate-x-1/2">
      <svg width="22" height="26" viewBox="0 0 22 26">
        <ellipse cx="12.5" cy="22" rx="4" ry="1.6" fill="rgb(0 0 0 / 0.18)" />
        <path d="M11 13 L11.6 22" stroke="var(--sticky-ink)" strokeOpacity="0.5" strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="11" cy="9" r="7" fill="var(--pin)" />
        <circle cx="8.6" cy="6.6" r="2.2" fill="white" fillOpacity="0.45" />
      </svg>
    </span>
  );
}

/** #etiketleri tıklanabilir yapar */
function Rich({ text, onTag }: { text: string; onTag: (t: string) => void }) {
  const parts = text.split(/((?:^|\s)#[\p{L}\p{N}_-]+)/u);
  return (
    <>
      {parts.map((p, i) => {
        const m = /^(\s?)#([\p{L}\p{N}_-]+)$/u.exec(p);
        if (!m) return <span key={i}>{p}</span>;
        return (
          <span key={i}>
            {m[1]}
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onTag(m[2].toLocaleLowerCase("tr-TR"));
              }}
              className="font-medium underline decoration-sticky-ink/30 underline-offset-2 hover:decoration-sticky-ink"
            >
              #{m[2]}
            </button>
          </span>
        );
      })}
    </>
  );
}

function IconBtn({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={onClick}
      aria-label={label}
      title={label}
      className="grid size-8 place-items-center rounded-full transition-[opacity,background-color] hover:bg-sticky-ink/10 hover:text-sticky-ink lg:opacity-0 lg:group-hover/sticky:opacity-100 lg:group-focus-within/sticky:opacity-100"
    >
      {children}
    </button>
  );
}

function MenuItem({
  icon: Icon,
  label,
  onClick,
  danger,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-sm transition-colors",
        danger ? "text-destructive hover:bg-destructive/10" : "hover:bg-muted",
      )}
    >
      <Icon className="size-4" />
      {label}
    </button>
  );
}
