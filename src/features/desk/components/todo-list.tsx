"use client";

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  CalendarDays,
  ChevronDown,
  Clock3,
  CornerDownLeft,
  GripVertical,
  ListChecks,
  MoreHorizontal,
  Pencil,
  Plus,
  SunMedium,
  Trash2,
  Undo2,
} from "lucide-react";
import { useRef, useState } from "react";
import { Floating } from "@/components/ui/floating";
import { GuniEmpty } from "@/features/guni/empty";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/stores/workspace";
import { addDays, dayLabelOf, keyOf, parseTodo } from "../parse";
import { useDesk, type Todo } from "../store";

export type SectionId = "overdue" | "today" | "tomorrow" | "someday";
const SECTIONS: { id: SectionId; label: string }[] = [
  { id: "overdue", label: "Gecikmiş" },
  { id: "today", label: "Bugün" },
  { id: "tomorrow", label: "Yarın" },
  { id: "someday", label: "Bir gün" },
];

export function sectionOf(t: Todo, today: string): SectionId {
  if (!t.due) return "someday";
  if (t.due < today) return "overdue";
  if (t.due === today) return "today";
  if (t.due === addDays(today, 1)) return "tomorrow";
  return "someday";
}

/** Yapılacaklarım: doğal dille ekle, sürükle, işaretle. */
export function TodoList({
  today,
  nowIso,
  onConvert,
}: {
  today: string;
  nowIso: string;
  onConvert: (t: Todo) => void;
}) {
  const todos = useDesk((s) => s.todos);
  const updateTodo = useDesk((s) => s.updateTodo);
  const [dragId, setDragId] = useState<string | null>(null);
  const [showDone, setShowDone] = useState(false);
  const clearDone = useDesk((s) => s.clearDone);

  const open = todos.filter((t) => !t.doneAt);
  const done = todos.filter((t) => t.doneAt).sort((a, b) => (b.doneAt! > a.doneAt! ? 1 : -1));
  const bySection = (id: SectionId) => open.filter((t) => sectionOf(t, today) === id).sort((a, b) => a.order - b.order);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor),
  );

  const onStart = (e: DragStartEvent) => setDragId(String(e.active.id));
  const onEnd = (e: DragEndEvent) => {
    setDragId(null);
    const id = String(e.active.id);
    const over = e.over ? String(e.over.id) : null;
    const t = todos.find((x) => x.id === id);
    if (!t || !over) return;

    let target: SectionId;
    let order: number;
    if (over.startsWith("sec:")) {
      target = over.slice(4) as SectionId;
      const list = bySection(target).filter((x) => x.id !== id);
      order = list.length ? list[list.length - 1].order + 1 : 0;
    } else {
      const beforeId = over.slice(5);
      if (beforeId === id) return;
      const before = todos.find((x) => x.id === beforeId);
      if (!before) return;
      target = sectionOf(before, today);
      const list = bySection(target).filter((x) => x.id !== id);
      const i = list.findIndex((x) => x.id === beforeId);
      const prev = list[i - 1];
      order = prev ? (prev.order + before.order) / 2 : before.order - 1;
    }
    if (target === "overdue") target = sectionOf(t, today) === "overdue" ? "overdue" : "today";

    const from = sectionOf(t, today);
    const patch: Partial<Todo> = { order };
    if (target !== from) {
      patch.due = target === "today" ? today : target === "tomorrow" ? addDays(today, 1) : target === "someday" ? undefined : t.due;
      if (target === "someday") patch.time = undefined;
      patch.remindedAt = undefined;
    }
    updateTodo(id, patch);
  };

  const dragging = dragId ? todos.find((t) => t.id === dragId) : null;
  const visible = SECTIONS.filter((s) => s.id !== "overdue" || bySection("overdue").length > 0);
  const todayOpen = bySection("today").length;

  return (
    <div>
      <QuickAdd nowIso={nowIso} />

      <DndContext sensors={sensors} onDragStart={onStart} onDragEnd={onEnd} onDragCancel={() => setDragId(null)}>
        <div className="mt-2 space-y-1">
          {visible.map((s) => (
            <Section
              key={s.id}
              id={s.id}
              label={s.label}
              items={bySection(s.id)}
              today={today}
              dragging={!!dragId}
              onConvert={onConvert}
              empty={
                s.id === "today" && todayOpen === 0 && done.some((t) => keyOf(t.doneAt!) === today) ? (
                  <GuniEmpty mood="relax" size="sm" title="Bugün masan tertemiz ✨" text="Yarına bir şey bırakmak istersen yukarıya yaz." />
                ) : undefined
              }
            />
          ))}
        </div>
        <DragOverlay dropAnimation={{ duration: 180, easing: "cubic-bezier(.2,.8,.2,1)" }}>
          {dragging && (
            <div className="shadow-soft flex h-11 items-center gap-3 rounded-xl border border-border bg-card px-3 text-sm font-medium">
              <span className="size-5 rounded-full border-2 border-muted-foreground/40" />
              {dragging.title}
            </div>
          )}
        </DragOverlay>
      </DndContext>

      {done.length > 0 && (
        <div className="mt-3 border-t border-border pt-2">
          <div className="flex items-center justify-between px-1">
            <button
              type="button"
              onClick={() => setShowDone((v) => !v)}
              className="flex h-8 items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              aria-expanded={showDone}
            >
              <ChevronDown className={cn("size-4 transition-transform", !showDone && "-rotate-90")} />
              Bitti
              <span className="rounded-full bg-muted px-1.5 text-xs tabular-nums">{done.length}</span>
            </button>
            {showDone && (
              <button type="button" onClick={clearDone} className="text-xs font-medium text-muted-foreground hover:text-destructive">
                Temizle
              </button>
            )}
          </div>
          <AnimatePresence initial={false}>
            {showDone && (
              <motion.ul
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                {done.map((t) => (
                  <DoneRow key={t.id} todo={t} />
                ))}
              </motion.ul>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}

/* ── Hızlı ekleme: yazarken tarih/saat çipleri canlı belirir ── */

function QuickAdd({ nowIso }: { nowIso: string }) {
  const addTodo = useDesk((s) => s.addTodo);
  const [text, setText] = useState("");
  const parsed = text.trim() ? parseTodo(text, nowIso) : null;

  const add = () => {
    if (!parsed) return;
    addTodo({ title: parsed.title, due: parsed.due, time: parsed.time });
    setText("");
  };

  return (
    <div>
      <div className="group relative flex items-center">
        <Plus className="pointer-events-none absolute left-3.5 size-4 text-muted-foreground transition-colors group-focus-within:text-primary" />
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          placeholder="Ne yapacaksın? Örn. “yarın 15:00 müşteriyi ara”"
          aria-label="Yeni iş"
          className="h-12 w-full rounded-xl border border-input bg-background/50 pr-24 pl-10 text-sm transition-[border-color,box-shadow] outline-none placeholder:text-muted-foreground/70 focus:border-primary focus:shadow-[0_0_0_4px_color-mix(in_srgb,var(--primary)_14%,transparent)]"
        />
        <AnimatePresence>
          {parsed && (
            <motion.button
              type="button"
              onClick={add}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="absolute right-1.5 flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground"
            >
              Ekle <CornerDownLeft className="size-3.5" />
            </motion.button>
          )}
        </AnimatePresence>
      </div>
      {/* Tanınan tarih / saat: yazarken belirir */}
      <div className="flex min-h-8 flex-wrap items-center gap-1.5 px-1 pt-1.5">
        <AnimatePresence mode="popLayout">
          {parsed?.chips.map((c) => (
            <motion.span
              key={`${c.kind}-${c.label}`}
              layout
              initial={{ opacity: 0, y: -4, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ type: "spring", stiffness: 500, damping: 30 }}
              className="flex h-6 items-center gap-1 rounded-full bg-primary/10 px-2 text-xs font-medium text-primary"
            >
              {c.kind === "date" ? <CalendarDays className="size-3" /> : <Clock3 className="size-3" />}
              {c.label}
            </motion.span>
          ))}
          {parsed && (
            <motion.span key="title" layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="truncate text-xs text-muted-foreground">
              → {parsed.title}
            </motion.span>
          )}
          {!parsed && (
            <motion.span key="hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-xs text-muted-foreground/80">
              “cuma”, “haftaya pazartesi”, “3 gün sonra”, “akşam” gibi yazabilirsin
            </motion.span>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ── Bölüm ─────────────────────────────────────────────── */

function Section({
  id,
  label,
  items,
  today,
  dragging,
  onConvert,
  empty,
}: {
  id: SectionId;
  label: string;
  items: Todo[];
  today: string;
  dragging: boolean;
  onConvert: (t: Todo) => void;
  empty?: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `sec:${id}`, disabled: id === "overdue" });
  const Icon = id === "today" ? SunMedium : id === "overdue" ? Clock3 : id === "tomorrow" ? CalendarDays : ListChecks;
  return (
    <section ref={setNodeRef} className={cn("rounded-xl px-1 py-1.5 transition-colors", isOver && "bg-primary/[0.06]")}>
      <h3
        className={cn(
          "flex items-center gap-1.5 px-2 pb-1 text-sm font-semibold",
          id === "overdue" ? "text-destructive" : "text-foreground",
        )}
      >
        <Icon className={cn("size-4", id === "overdue" ? "text-destructive" : "text-muted-foreground")} />
        {label}
        {items.length > 0 && <span className="text-xs font-medium text-muted-foreground tabular-nums">{items.length}</span>}
      </h3>
      <ul>
        <AnimatePresence initial={false}>
          {items.map((t) => (
            <TodoRow key={t.id} todo={t} today={today} section={id} onConvert={onConvert} />
          ))}
        </AnimatePresence>
      </ul>
      {items.length === 0 &&
        (empty ?? (
          <p
            className={cn(
              "mx-2 rounded-lg border border-dashed px-3 py-2 text-xs transition-colors",
              dragging ? "border-primary/40 text-primary" : "border-transparent text-muted-foreground/70",
            )}
          >
            {dragging ? "Buraya bırak" : id === "today" ? "Bugün için bir şey yok" : id === "tomorrow" ? "Yarın boş" : "Aklındakileri buraya at"}
          </p>
        ))}
    </section>
  );
}

/* ── Satır ─────────────────────────────────────────────── */

function TodoRow({
  todo,
  today,
  section,
  onConvert,
}: {
  todo: Todo;
  today: string;
  section: SectionId;
  onConvert: (t: Todo) => void;
}) {
  const toggleTodo = useDesk((s) => s.toggleTodo);
  const updateTodo = useDesk((s) => s.updateTodo);
  const removeTodo = useDesk((s) => s.removeTodo);
  const restoreTodo = useDesk((s) => s.restoreTodo);
  const toast = useWorkspace((s) => s.toast);
  const reduce = useReducedMotion();
  const [checking, setChecking] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(todo.title);
  const [menu, setMenu] = useState(false);
  const menuBtn = useRef<HTMLButtonElement>(null);

  const { attributes, listeners, setNodeRef: dragRef, isDragging } = useDraggable({ id: todo.id });
  const { setNodeRef: dropRef, isOver } = useDroppable({ id: `item:${todo.id}` });

  const check = () => {
    if (checking) return;
    if (reduce) return toggleTodo(todo.id);
    setChecking(true);
    // Mürekkep tiki + çizgi çekilsin, sonra "Bitti"ye kaysın
    setTimeout(() => toggleTodo(todo.id), 650);
  };

  const saveEdit = () => {
    setEditing(false);
    const p = parseTodo(draft, Date.now());
    if (!p.title.trim()) return setDraft(todo.title);
    updateTodo(todo.id, {
      title: p.title,
      ...(p.due ? { due: p.due, remindedAt: undefined } : {}),
      ...(p.time ? { time: p.time } : {}),
    });
  };

  const remove = () => {
    const t = removeTodo(todo.id);
    if (t) toast(`“${t.title}” silindi`, "info", { label: "Geri al", run: () => restoreTodo(t) });
  };

  const showDate = todo.due && (section === "someday" || section === "overdue");

  return (
    <motion.li
      ref={dropRef}
      layout
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: isDragging ? 0.35 : 1, y: 0 }}
      exit={{ opacity: 0, height: 0, x: 24, transition: { duration: 0.25 } }}
      className={cn(
        "group/row relative flex min-h-11 items-center gap-2 rounded-xl pr-1 pl-0.5 transition-colors hover:bg-muted/60",
        isOver && !isDragging && "before:absolute before:inset-x-3 before:-top-px before:h-0.5 before:rounded-full before:bg-primary",
      )}
    >
      <button
        type="button"
        ref={dragRef}
        {...listeners}
        {...attributes}
        aria-label="Sürükle"
        className="grid h-8 w-5 shrink-0 cursor-grab touch-none place-items-center text-muted-foreground/50 transition-opacity active:cursor-grabbing lg:opacity-0 lg:group-hover/row:opacity-100"
      >
        <GripVertical className="size-4" />
      </button>

      {/* Mürekkep tiki */}
      <button
        type="button"
        onClick={check}
        aria-label={`${todo.title}: bitti olarak işaretle`}
        className={cn(
          "relative grid size-5 shrink-0 place-items-center rounded-full border-2 transition-colors",
          checking ? "border-primary bg-primary" : "border-muted-foreground/40 hover:border-primary",
        )}
      >
        <svg viewBox="0 0 16 16" className="size-3.5 text-primary-foreground" fill="none">
          <motion.path
            d="M3.5 8.5 6.5 11.2 12.5 4.8"
            stroke="currentColor"
            strokeWidth={2.4}
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={false}
            animate={{ pathLength: checking ? 1 : 0, opacity: checking ? 1 : 0 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
          />
        </svg>
        {checking && (
          <motion.span
            className="absolute inset-0 rounded-full border-2 border-primary"
            initial={{ scale: 1, opacity: 0.6 }}
            animate={{ scale: 2.1, opacity: 0 }}
            transition={{ duration: 0.5 }}
          />
        )}
      </button>

      <div className="min-w-0 flex-1 py-2">
        {editing ? (
          <input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={saveEdit}
            onKeyDown={(e) => {
              if (e.key === "Enter") saveEdit();
              if (e.key === "Escape") {
                setDraft(todo.title);
                setEditing(false);
              }
            }}
            className="h-8 w-full rounded-lg border border-primary bg-card px-2 text-sm outline-none"
          />
        ) : (
          <button type="button" onDoubleClick={() => setEditing(true)} className="relative block max-w-full text-left text-sm">
            <span className={cn("transition-colors duration-300", checking && "text-muted-foreground")}>{todo.title}</span>
            {/* Üstünü çizen mürekkep */}
            <motion.span
              aria-hidden
              className="absolute top-1/2 left-0 h-[1.5px] w-full origin-left rounded-full bg-muted-foreground"
              initial={false}
              animate={{ scaleX: checking ? 1 : 0 }}
              transition={{ duration: 0.35, delay: 0.15, ease: "easeOut" }}
            />
          </button>
        )}
      </div>

      {(showDate || todo.time) && !editing && (
        <span
          className={cn(
            "flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs tabular-nums",
            section === "overdue" ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground",
          )}
        >
          {showDate && dayLabelOf(todo.due!, today)}
          {showDate && todo.time && " · "}
          {todo.time && (
            <>
              <Clock3 className="size-3" />
              {todo.time}
            </>
          )}
        </span>
      )}

      <button
        ref={menuBtn}
        type="button"
        onClick={() => setMenu(true)}
        aria-label="Seçenekler"
        className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-opacity hover:bg-card hover:text-foreground lg:opacity-0 lg:group-hover/row:opacity-100 lg:focus-visible:opacity-100"
      >
        <MoreHorizontal className="size-4" />
      </button>
      <Floating anchor={menuBtn} open={menu} onClose={() => setMenu(false)} width={210} label="İş seçenekleri">
        <div className="p-1.5">
          <MenuItem
            icon={Pencil}
            label="Düzenle"
            onClick={() => {
              setMenu(false);
              setDraft(todo.title);
              setEditing(true);
            }}
          />
          {section !== "tomorrow" && (
            <MenuItem
              icon={CalendarDays}
              label="Yarına at"
              onClick={() => {
                setMenu(false);
                updateTodo(todo.id, { due: addDays(today, 1), remindedAt: undefined });
              }}
            />
          )}
          <MenuItem
            icon={ListChecks}
            label="Göreve çevir"
            onClick={() => {
              setMenu(false);
              onConvert(todo);
            }}
          />
          <MenuItem
            icon={Trash2}
            label="Sil"
            danger
            onClick={() => {
              setMenu(false);
              remove();
            }}
          />
        </div>
      </Floating>
    </motion.li>
  );
}

function DoneRow({ todo }: { todo: Todo }) {
  const toggleTodo = useDesk((s) => s.toggleTodo);
  return (
    <li className="group/done flex min-h-9 items-center gap-2 rounded-lg pr-1 pl-6 text-sm text-muted-foreground">
      <span className="grid size-4 shrink-0 place-items-center rounded-full bg-primary/70 text-primary-foreground">
        <svg viewBox="0 0 16 16" className="size-2.5" fill="none">
          <path d="M3.5 8.5 6.5 11.2 12.5 4.8" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span className="min-w-0 flex-1 truncate line-through decoration-muted-foreground/50">{todo.title}</span>
      <button
        type="button"
        onClick={() => toggleTodo(todo.id)}
        aria-label="Geri al"
        title="Geri al"
        className="grid size-7 place-items-center rounded-full transition-opacity hover:bg-muted hover:text-foreground lg:opacity-0 lg:group-hover/done:opacity-100"
      >
        <Undo2 className="size-3.5" />
      </button>
    </li>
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
