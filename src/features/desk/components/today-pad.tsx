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
import { AnimatePresence, motion } from "motion/react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { ArrowRight, CalendarDays, ChevronDown, Clock3, CornerDownLeft, ListChecks, MoreHorizontal, Pencil, Plus, SunMedium, Trash2, Undo2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Floating } from "@/components/ui/floating";
import { Mascot } from "@/features/tour/mascot";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/stores/workspace";
import { addDays, dayLabelOf, keyOf, parseTodo } from "../parse";
import { useDesk, type Todo } from "../store";

/**
 * Bugün defterciği — masanın sol üstüne bantlanmış, çizgili bir not kâğıdı.
 * Sekmeler: Bugün (gecikmişler de burada, kırmızı tarihle) · Yarın · Bir gün.
 * İşler sürüklenip sıralanır ya da bir sekmenin üstüne bırakılıp o güne taşınır.
 */

export type TabId = "today" | "tomorrow" | "someday";
type Section = "overdue" | TabId;

const TABS: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "today", label: "Bugün", icon: SunMedium },
  { id: "tomorrow", label: "Yarın", icon: CalendarDays },
  { id: "someday", label: "Bir gün", icon: ListChecks },
];

/** Çizgi aralığı (px): satırlar ve kâğıt çizgileri aynı ritimde */
const LINE = 40;

export function sectionOf(t: Todo, today: string): Section {
  if (!t.due) return "someday";
  if (t.due < today) return "overdue";
  if (t.due === today) return "today";
  if (t.due === addDays(today, 1)) return "tomorrow";
  return "someday";
}
const tabOf = (s: Section): TabId => (s === "overdue" ? "today" : s);

export function TodayPad({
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
  const clearDone = useDesk((s) => s.clearDone);
  const toast = useWorkspace((s) => s.toast);
  const [tab, setTab] = useState<TabId>("today");
  const [dragId, setDragId] = useState<string | null>(null);
  const [showDone, setShowDone] = useState(false);
  const [flash, setFlash] = useState<TabId | null>(null);

  const open = todos.filter((t) => !t.doneAt);
  const done = todos.filter((t) => t.doneAt).sort((a, b) => (b.doneAt! > a.doneAt! ? 1 : -1));
  const inTab = (id: TabId) =>
    open
      .filter((t) => tabOf(sectionOf(t, today)) === id)
      // Gecikmişler en üstte, sonra kendi sırası
      .sort((a, b) => Number(sectionOf(b, today) === "overdue") - Number(sectionOf(a, today) === "overdue") || a.order - b.order);
  const items = inTab(tab);
  const overdueCount = open.filter((t) => sectionOf(t, today) === "overdue").length;
  const doneToday = done.filter((t) => keyOf(t.doneAt!) === today).length;

  // "Bitti" mührü yalnızca son iş işaretlendiği anda vurulur; sonra sessizce durur
  const todayOpen = inTab("today").length;
  const prevOpen = useRef(todayOpen);
  const [stampNow, setStampNow] = useState(false);
  // Yarına taşıyınca sayfa boşalır ama iş bitmedi: mühür vurulmaz
  const carried = useRef(false);
  useEffect(() => {
    if (prevOpen.current > 0 && todayOpen === 0 && !carried.current) setStampNow(true);
    carried.current = false;
    prevOpen.current = todayOpen;
  }, [todayOpen]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor),
  );

  const moveTo = (t: Todo, target: TabId): Partial<Todo> => ({
    due: target === "today" ? today : target === "tomorrow" ? addDays(today, 1) : undefined,
    ...(target === "someday" ? { time: undefined } : {}),
    remindedAt: undefined,
  });

  const onStart = (e: DragStartEvent) => setDragId(String(e.active.id));
  const onEnd = (e: DragEndEvent) => {
    setDragId(null);
    const id = String(e.active.id);
    const over = e.over ? String(e.over.id) : null;
    const t = todos.find((x) => x.id === id);
    if (!t || !over) return;

    if (over.startsWith("tab:")) {
      const target = over.slice(4) as TabId;
      if (target === tabOf(sectionOf(t, today))) return;
      const list = inTab(target);
      updateTodo(id, { ...moveTo(t, target), order: list.length ? list[list.length - 1].order + 1 : 0 });
      pulse(target);
      return;
    }
    const beforeId = over.slice(5);
    if (beforeId === id) return;
    const list = items.filter((x) => x.id !== id);
    const i = list.findIndex((x) => x.id === beforeId);
    if (i < 0) return;
    const before = list[i];
    const prev = list[i - 1];
    updateTodo(id, { order: prev ? (prev.order + before.order) / 2 : before.order - 1 });
  };

  const pulse = (id: TabId) => {
    setFlash(id);
    setTimeout(() => setFlash((f) => (f === id ? null : f)), 1200);
  };

  /** Bugün sekmesinde kalan her şeyi (gecikmişler dahil) yarının sonuna taşır; Geri al eski günlerine döndürür */
  const carryAll = () => {
    const moving = inTab("today");
    if (!moving.length) return;
    carried.current = true;
    const before = moving.map((t) => ({ id: t.id, due: t.due, order: t.order, remindedAt: t.remindedAt }));
    const tail = inTab("tomorrow");
    let order = tail.length ? tail[tail.length - 1].order + 1 : 0;
    for (const t of moving) updateTodo(t.id, { due: addDays(today, 1), remindedAt: undefined, order: order++ });
    pulse("tomorrow");
    toast(`${moving.length} iş yarının sayfasına geçti`, "success", {
      label: "Geri al",
      run: () => before.forEach(({ id, ...prev }) => updateTodo(id, prev)),
    });
  };

  const dragging = dragId ? todos.find((t) => t.id === dragId) : null;

  return (
    <div className="relative pt-3">
      {/* Kâğıt bant */}
      <span
        aria-hidden
        className="absolute top-0 left-1/2 z-10 h-7 w-28 -translate-x-1/2 -rotate-2 rounded-[3px] border border-[var(--tape-edge)] bg-tape backdrop-blur-[1px]"
      />
      <div className="relative rounded-[18px] rounded-t-md bg-paper text-paper-ink shadow-[0_1px_1px_rgb(var(--shadow-color)/0.05),0_14px_30px_-16px_rgb(var(--shadow-color)/0.45)]">
        {/* Koparılan yaprağın delikli üst kenarı */}
        <div
          aria-hidden
          className="h-3 rounded-t-md"
          style={{
            backgroundImage: "radial-gradient(circle at 6px 3px, var(--desk) 2.2px, transparent 2.6px)",
            backgroundSize: "14px 8px",
            backgroundRepeat: "repeat-x",
          }}
        />

        <header className="flex items-center gap-2 px-5 pt-2 pb-3">
          <h2 className="font-display text-[1.35rem] leading-none font-semibold tracking-tight">Yapılacaklar</h2>
          {doneToday > 0 && (
            <span className="ml-auto text-xs font-medium text-paper-ink/60 tabular-nums">
              bugün {doneToday} iş bitti
            </span>
          )}
        </header>

        <DndContext sensors={sensors} onDragStart={onStart} onDragEnd={onEnd} onDragCancel={() => setDragId(null)}>
          {/* Sekmeler: iş sürüklenip üstlerine bırakılabilir */}
          <div role="tablist" aria-label="Gün" className="flex gap-1 px-4">
            {TABS.map((x) => (
              <TabButton
                key={x.id}
                id={x.id}
                label={x.label}
                icon={x.icon}
                count={inTab(x.id).length}
                alert={x.id === "today" ? overdueCount : 0}
                active={tab === x.id}
                dragging={!!dragId}
                flash={flash === x.id}
                onClick={() => setTab(x.id)}
              />
            ))}
          </div>

          {/* Çizgili sayfa */}
          <div
            className="relative mt-2 min-h-[240px] pr-3 pl-11"
            style={{
              backgroundImage: `repeating-linear-gradient(to bottom, transparent 0, transparent ${LINE - 1}px, var(--paper-line) ${LINE - 1}px, var(--paper-line) ${LINE}px)`,
            }}
          >
            {/* Kırmızı kenar çizgisi */}
            <span aria-hidden className="absolute inset-y-0 left-8 w-px bg-paper-margin/70" />
            <ul>
              <AnimatePresence initial={false}>
                {items.map((t) => (
                  <TodoRow key={t.id} todo={t} today={today} overdue={sectionOf(t, today) === "overdue"} tab={tab} onConvert={onConvert} />
                ))}
              </AnimatePresence>
            </ul>
            {tab === "today" && items.length > 0 && !dragId && (
              <div className="flex h-10 items-center justify-end">
                <button
                  type="button"
                  onClick={carryAll}
                  title="Bugün bitmeyen işlerin hepsi (gecikmişler dahil) yarının sayfasına geçer"
                  className="group/carry flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-paper-ink/55 transition-colors hover:bg-paper-line/60 hover:text-paper-ink"
                >
                  Bitmeyenleri yarına taşı
                  <ArrowRight className="size-3.5 transition-transform group-hover/carry:translate-x-0.5" />
                </button>
              </div>
            )}
            {items.length === 0 &&
              (tab === "today" && doneToday > 0 ? (
                <DoneStamp animate={stampNow} />
              ) : (
                <p className="flex h-10 items-center text-sm text-paper-ink/45">
                  {dragId ? "Buraya bırak" : tab === "today" ? "Bugün için bir şey yok" : tab === "tomorrow" ? "Yarın boş" : "Aklındakileri buraya at"}
                </p>
              ))}
          </div>

          <DragOverlay dropAnimation={{ duration: 180, easing: "cubic-bezier(.2,.8,.2,1)" }}>
            {dragging && (
              <div className="flex h-10 items-center gap-3 rounded-lg bg-paper px-3 text-sm font-medium text-paper-ink shadow-soft">
                <span className="size-5 rounded-full border-2 border-paper-ink/30" />
                {dragging.title}
              </div>
            )}
          </DragOverlay>
        </DndContext>

        <QuickAdd
          nowIso={nowIso}
          tab={tab}
          defaultDue={tab === "today" ? today : tab === "tomorrow" ? addDays(today, 1) : undefined}
          onAdded={(t) => {
            const target = tabOf(sectionOf(t, today));
            if (target !== tab) pulse(target);
          }}
        />

        {done.length > 0 && (
          <div className="border-t border-dashed border-paper-line px-4 pt-1.5 pb-3">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setShowDone((v) => !v)}
                className="flex h-8 items-center gap-1.5 text-sm font-medium text-paper-ink/60 transition-colors hover:text-paper-ink"
                aria-expanded={showDone}
              >
                <ChevronDown className={cn("size-4 transition-transform", !showDone && "-rotate-90")} />
                Bitti
                <span className="rounded-full bg-paper-line/70 px-1.5 text-xs tabular-nums">{done.length}</span>
              </button>
              {showDone && (
                <button type="button" onClick={clearDone} className="text-xs font-medium text-paper-ink/55 hover:text-destructive">
                  Temizle
                </button>
              )}
            </div>
            <AnimatePresence initial={false}>
              {showDone && (
                <motion.ul initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                  {done.map((t) => (
                    <DoneRow key={t.id} todo={t} />
                  ))}
                </motion.ul>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Sekme ─────────────────────────────────────────────── */

function TabButton({
  id,
  label,
  icon: Icon,
  count,
  alert,
  active,
  dragging,
  flash,
  onClick,
}: {
  id: TabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  count: number;
  alert: number;
  active: boolean;
  dragging: boolean;
  flash: boolean;
  onClick: () => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `tab:${id}` });
  return (
    <motion.button
      ref={setNodeRef}
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      animate={flash ? { scale: [1, 1.12, 1] } : { scale: 1 }}
      transition={{ duration: 0.45 }}
      className={cn(
        "relative flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium transition-colors",
        active ? "bg-paper-ink text-paper" : "text-paper-ink/60 hover:bg-paper-line/60 hover:text-paper-ink",
        dragging && !active && "ring-1 ring-paper-margin/50 ring-dashed",
        isOver && "bg-primary text-primary-foreground",
        flash && !active && "bg-primary/15 text-primary",
      )}
    >
      <Icon className="size-3.5" />
      {label}
      {count > 0 && <span className={cn("text-xs tabular-nums", active ? "opacity-70" : "opacity-60")}>{count}</span>}
      {alert > 0 && (
        <span className="absolute -top-1 -right-1 grid size-4 place-items-center rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground" title={`${alert} gecikmiş`}>
          {alert}
        </span>
      )}
    </motion.button>
  );
}

/* ── Hızlı ekleme: sayfanın son çizgisi ───────────────────── */

function QuickAdd({
  nowIso,
  tab,
  defaultDue,
  onAdded,
}: {
  nowIso: string;
  tab: TabId;
  /** Tarih yazılmazsa açık sekmenin günü */
  defaultDue?: string;
  onAdded: (t: Todo) => void;
}) {
  const addTodo = useDesk((s) => s.addTodo);
  const [text, setText] = useState("");
  const parsed = text.trim() ? parseTodo(text, nowIso) : null;

  const add = () => {
    if (!parsed) return;
    const t = addTodo({ title: parsed.title, due: parsed.due ?? defaultDue, time: parsed.time });
    setText("");
    onAdded(t);
  };

  return (
    <div className="px-4 pt-1 pb-2">
      <div className="group relative flex items-center">
        <Plus className="pointer-events-none absolute left-2 size-4 text-paper-ink/45 transition-colors group-focus-within:text-primary" />
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          placeholder="Yeni iş… “yarın 15:00 müşteriyi ara”"
          aria-label="Yeni iş"
          className="h-10 w-full border-b-2 border-paper-line bg-transparent pr-20 pl-8 text-sm text-paper-ink transition-colors outline-none placeholder:text-paper-ink/40 focus:border-primary"
        />
        <AnimatePresence>
          {parsed && (
            <motion.button
              type="button"
              onClick={add}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="absolute right-0 flex h-8 items-center gap-1.5 rounded-full bg-primary px-3 text-xs font-semibold text-primary-foreground"
            >
              Ekle <CornerDownLeft className="size-3.5" />
            </motion.button>
          )}
        </AnimatePresence>
      </div>
      <div className="flex min-h-7 flex-wrap items-center gap-1.5 pt-1.5">
        <AnimatePresence mode="popLayout">
          {parsed?.chips.map((c) => (
            <motion.span
              key={`${c.kind}-${c.label}`}
              layout
              initial={{ opacity: 0, y: -4, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ type: "spring", stiffness: 500, damping: 30 }}
              className="flex h-6 items-center gap-1 rounded-full bg-primary/12 px-2 text-xs font-medium text-primary"
            >
              {c.kind === "date" ? <CalendarDays className="size-3" /> : <Clock3 className="size-3" />}
              {c.label}
            </motion.span>
          ))}
          {parsed && !parsed.chips.some((c) => c.kind === "date") && (
            <motion.span key="nodate" layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-xs text-paper-ink/50">
              → {TABS.find((x) => x.id === tab)!.label}
            </motion.span>
          )}
          {!parsed && (
            <motion.span key="hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-xs text-paper-ink/45">
              “cuma”, “haftaya pazartesi”, “akşam” yazabilirsin
            </motion.span>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ── Satır ─────────────────────────────────────────────── */

function TodoRow({
  todo,
  today,
  overdue,
  tab,
  onConvert,
}: {
  todo: Todo;
  today: string;
  overdue: boolean;
  tab: TabId;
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

  const showDate = todo.due && (tab === "someday" || overdue);

  return (
    <motion.li
      ref={dropRef}
      layout
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: isDragging ? 0.35 : 1, y: 0 }}
      exit={{ opacity: 0, height: 0, x: 24, transition: { duration: 0.25 } }}
      style={{ minHeight: LINE }}
      className={cn(
        "group/row relative -ml-9 flex items-center gap-2 pl-0.5",
        isOver && !isDragging && "before:absolute before:inset-x-9 before:top-0 before:h-0.5 before:rounded-full before:bg-primary",
      )}
    >
      {/* Tutamaç: kenar çizgisinin solunda */}
      <button
        type="button"
        ref={dragRef}
        {...listeners}
        {...attributes}
        aria-label={`${todo.title}: taşı`}
        className="grid h-8 w-5 shrink-0 cursor-grab touch-none place-items-center text-paper-ink/35 transition-opacity active:cursor-grabbing lg:opacity-0 lg:group-hover/row:opacity-100"
      >
        <svg viewBox="0 0 8 14" className="h-3.5 w-2" fill="currentColor" aria-hidden>
          {[2, 7, 12].flatMap((y) => [<circle key={`a${y}`} cx="2" cy={y} r="1.2" />, <circle key={`b${y}`} cx="6" cy={y} r="1.2" />])}
        </svg>
      </button>

      {/* Mürekkep tiki */}
      <button
        type="button"
        onClick={check}
        aria-label={`${todo.title}: bitti olarak işaretle`}
        className={cn(
          "relative ml-2.5 grid size-5 shrink-0 place-items-center rounded-full border-2 transition-colors",
          checking ? "border-primary bg-primary" : overdue ? "border-destructive/60 hover:border-primary" : "border-paper-ink/30 hover:border-primary",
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

      <div className="min-w-0 flex-1">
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
            className="h-8 w-full rounded-md border border-primary bg-paper px-2 text-sm text-paper-ink outline-none"
          />
        ) : (
          <button type="button" onDoubleClick={() => setEditing(true)} className="relative block max-w-full text-left text-[0.95rem] leading-5">
            <span className={cn("transition-colors duration-300", checking && "text-paper-ink/45")}>{todo.title}</span>
            {/* Üstünü çizen mürekkep */}
            <motion.span
              aria-hidden
              className="absolute top-1/2 left-0 h-[1.5px] w-full origin-left rounded-full bg-paper-ink/60"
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
            overdue ? "bg-destructive/12 text-destructive" : "bg-paper-line/70 text-paper-ink/65",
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
        className="grid size-8 shrink-0 place-items-center rounded-full text-paper-ink/50 transition-opacity hover:bg-paper-line/60 hover:text-paper-ink lg:opacity-0 lg:group-hover/row:opacity-100 lg:focus-visible:opacity-100"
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
          {tab !== "today" || overdue ? (
            <MenuItem
              icon={SunMedium}
              label="Bugüne al"
              onClick={() => {
                setMenu(false);
                updateTodo(todo.id, { due: today, remindedAt: undefined });
              }}
            />
          ) : null}
          {tab !== "tomorrow" && (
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
    <li className="group/done flex min-h-9 items-center gap-2 rounded-lg pr-1 pl-6 text-sm text-paper-ink/55">
      <span className="grid size-4 shrink-0 place-items-center rounded-full bg-primary/70 text-primary-foreground">
        <svg viewBox="0 0 16 16" className="size-2.5" fill="none">
          <path d="M3.5 8.5 6.5 11.2 12.5 4.8" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span className="min-w-0 flex-1 truncate line-through decoration-paper-ink/35">{todo.title}</span>
      <button
        type="button"
        onClick={() => toggleTodo(todo.id)}
        aria-label="Geri al"
        title="Geri al"
        className="grid size-7 place-items-center rounded-full transition-opacity hover:bg-paper-line/60 hover:text-paper-ink lg:opacity-0 lg:group-hover/done:opacity-100"
      >
        <Undo2 className="size-3.5" />
      </button>
    </li>
  );
}

/* ── "Bitti ✨" mührü: Güni bugünün sayfasına basar ───────── */

function DoneStamp({ animate }: { animate: boolean }) {
  const reduce = useReducedMotion();
  const hit = animate && !reduce;
  return (
    <div className="flex flex-col items-center py-4">
      <motion.div
        initial={hit ? { scale: 2.2, rotate: -30, opacity: 0 } : false}
        animate={{ scale: 1, rotate: -9, opacity: 1 }}
        transition={{ type: "spring", stiffness: 520, damping: 17, delay: 0.1 }}
        className="relative grid size-32 place-items-center rounded-full border-[3px] border-stamp text-stamp"
      >
        <span aria-hidden className="absolute inset-[7px] rounded-full border-[1.5px] border-dashed border-stamp/55" />
        <div className="flex flex-col items-center">
          <Mascot mood="cheer" size={46} still />
          <span className="mt-0.5 font-display text-[1.05rem] font-bold tracking-wide">BİTTİ ✨</span>
        </div>
        {/* Mürekkep sıçraması */}
        {hit && (
          <motion.span
            aria-hidden
            className="absolute inset-0 rounded-full bg-stamp/20"
            initial={{ scale: 0.8, opacity: 0.6 }}
            animate={{ scale: 1.7, opacity: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
          />
        )}
      </motion.div>
      <p className="mt-3 text-sm font-medium text-paper-ink/70">Bugün masan tertemiz.</p>
      <p className="text-xs text-paper-ink/50">Yarına bir şey bırakmak istersen aşağıya yaz.</p>
    </div>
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
