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
} from "@dnd-kit/core";
import { AnimatePresence, motion } from "motion/react";
import { Hand, RotateCcw, Utensils } from "lucide-react";
import { useId, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

const FOODS = [
  { id: "testi", emoji: "🏺", name: "Testi kebabı" },
  { id: "manti", emoji: "🥟", name: "Mantı" },
  { id: "lahmacun", emoji: "🫓", name: "Lahmacun" },
  { id: "pide", emoji: "🥖", name: "Pide" },
  { id: "doner", emoji: "🌯", name: "Döner" },
  { id: "menemen", emoji: "🍳", name: "Menemen" },
  { id: "kumpir", emoji: "🥔", name: "Kumpir" },
  { id: "cigkofte", emoji: "🌶️", name: "Çiğ köfte" },
  { id: "iskender", emoji: "🍖", name: "İskender" },
  { id: "simit", emoji: "🥯", name: "Simit" },
  { id: "baklava", emoji: "🍯", name: "Baklava" },
  { id: "kunefe", emoji: "🧀", name: "Künefe" },
];

const TIERS = [
  { id: "S", label: "Efsane", bg: "linear-gradient(160deg, var(--destructive), var(--chart-1))" },
  { id: "A", label: "Çok iyi", bg: "linear-gradient(160deg, var(--sunset-1), var(--sunset-2))" },
  { id: "B", label: "Olur", bg: "linear-gradient(160deg, var(--sunset-3), var(--warning))" },
  { id: "C", label: "Eh işte", bg: "linear-gradient(160deg, var(--success), var(--chart-4))" },
  { id: "D", label: "Asla", bg: "linear-gradient(160deg, var(--info), var(--chart-3))" },
];

const POOL = "pool";
const noop = () => () => {};
type Cols = Record<string, string[]>;
const initial = (): Cols => ({ ...Object.fromEntries(TIERS.map((t) => [t.id, [] as string[]])), [POOL]: FOODS.map((f) => f.id) });
const food = (id: string) => FOODS.find((f) => f.id === id)!;

function move(c: Cols, id: string, to: string): Cols {
  const from = Object.keys(c).find((k) => c[k].includes(id));
  if (!from || from === to) return c;
  return { ...c, [from]: c[from].filter((x) => x !== id), [to]: [...c[to], id] };
}

function FoodCard({ id, dragging, overlay, selected }: { id: string; dragging?: boolean; overlay?: boolean; selected?: boolean }) {
  const f = food(id);
  return (
    <div
      className={cn(
        "flex w-16 flex-col items-center gap-0.5 rounded-xl border bg-card px-1 pt-1.5 pb-1 shadow-soft transition-[opacity,transform,box-shadow] select-none sm:w-[4.5rem]",
        dragging ? "opacity-30" : "border-border",
        selected && "-translate-y-1 border-primary/60 ring-2 ring-primary/40",
        overlay && "scale-105 rotate-[5deg] border-primary/40 shadow-[0_20px_40px_-12px_rgb(var(--shadow-color)/0.45)]",
      )}
    >
      <span className="text-2xl leading-none sm:text-[1.75rem]">{f.emoji}</span>
      <span className="w-full truncate text-center text-[10px] font-medium sm:text-[10.5px]">{f.name}</span>
    </div>
  );
}

function Draggable({ id, selected, onTap }: { id: string; selected: boolean; onTap: (id: string) => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id });
  return (
    <motion.button
      type="button"
      layout="position"
      layoutId={`food-${id}`}
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onClick={(e) => {
        e.stopPropagation();
        onTap(id);
      }}
      transition={{ type: "spring", stiffness: 500, damping: 36 }}
      className="cursor-grab touch-manipulation rounded-xl active:cursor-grabbing"
      aria-label={food(id).name}
      aria-pressed={selected}
    >
      <FoodCard id={id} dragging={isDragging} selected={selected} />
    </motion.button>
  );
}

function Zone({
  id,
  items,
  selected,
  onTapItem,
  onTapZone,
  children,
  className,
}: {
  id: string;
  items: string[];
  selected: string | null;
  onTapItem: (id: string) => void;
  onTapZone: (zone: string) => void;
  children?: React.ReactNode;
  className?: string;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  const canDrop = !!selected && !items.includes(selected);
  return (
    <div
      ref={setNodeRef}
      data-tier={id}
      onClick={() => canDrop && onTapZone(id)}
      className={cn(
        "relative flex min-h-[4.5rem] flex-wrap content-start items-start gap-1.5 p-1.5 transition-colors sm:min-h-[5rem] sm:gap-2 sm:p-2",
        isOver && "bg-primary/10",
        canDrop && "cursor-pointer hover:bg-primary/5",
        className,
      )}
    >
      {items.map((i) => (
        <Draggable key={i} id={i} selected={selected === i} onTap={onTapItem} />
      ))}
      {(isOver || canDrop) && (
        <div
          className={cn(
            "grid h-[3.9rem] w-16 place-items-center rounded-xl border-2 border-dashed text-[10px] text-primary sm:h-[4.3rem] sm:w-[4.5rem]",
            isOver ? "border-primary/60 bg-primary/5" : "border-primary/25",
          )}
        >
          {!isOver && "Buraya"}
        </div>
      )}
      {children}
    </div>
  );
}

/** Öğle yemeği sıralaması — sürükle bırak ya da dokun-seç-yerleştir. */
export function TierList() {
  const dndId = useId();
  const [cols, setCols] = useState<Cols>(initial);
  const [active, setActive] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  // Sürükleme katmanı body'ye taşınır: üstteki transform/filter/overflow onu kaydırmasın, kesmesin
  const mounted = useSyncExternalStore(noop, () => true, () => false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  );

  const onEnd = (e: DragEndEvent) => {
    setActive(null);
    const to = e.over?.id ? String(e.over.id) : null;
    if (to) setCols((c) => move(c, String(e.active.id), to));
  };

  const tapItem = (id: string) => setSelected((s) => (s === id ? null : id));
  const tapZone = (zone: string) => {
    if (!selected) return;
    setCols((c) => move(c, selected, zone));
    setSelected(null);
  };

  const zoneProps = { selected, onTapItem: tapItem, onTapZone: tapZone };
  const ranked = FOODS.length - cols[POOL].length;

  return (
    <div className="w-full">
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
          <Hand className="size-4 shrink-0" />
          <span className="truncate">
            <span className="hidden sm:inline">Sürükle bırak ya da </span>yemeğe dokun, sonra sıraya.
          </span>
        </p>
        <button
          onClick={() => (setCols(initial()), setSelected(null))}
          disabled={ranked === 0}
          className="flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground disabled:opacity-40"
        >
          <RotateCcw className="size-3.5" />
          Sıfırla
        </button>
      </div>
      <DndContext
        id={dndId}
        sensors={sensors}
        onDragStart={(e) => (setActive(String(e.active.id)), setSelected(null))}
        onDragEnd={onEnd}
        onDragCancel={() => setActive(null)}
      >
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          {TIERS.map((t, i) => (
            <div key={t.id} className={cn("flex", i > 0 && "border-t border-border")}>
              <div
                className="flex w-12 shrink-0 flex-col items-center justify-center gap-0.5 text-brand-foreground sm:w-16"
                style={{ background: t.bg }}
              >
                <span className="font-display text-xl leading-none font-bold">{t.id}</span>
                <span className="hidden text-[9px] font-medium opacity-80 sm:block">{t.label}</span>
              </div>
              <Zone id={t.id} items={cols[t.id]} className="min-w-0 flex-1 bg-muted/30" {...zoneProps} />
            </div>
          ))}
        </div>
        <div className="mt-3 rounded-2xl border border-border bg-card">
          <p className="flex items-center gap-2 px-3 pt-3 font-mono text-[10px] tracking-[0.2em] text-muted-foreground uppercase">
            <Utensils className="size-3.5" />
            Sırasız
            <span className="rounded-full bg-muted px-1.5 tracking-normal">{cols[POOL].length}</span>
          </p>
          <Zone id={POOL} items={cols[POOL]} {...zoneProps}>
            <AnimatePresence>
              {cols[POOL].length === 0 && (
                <motion.p initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="w-full py-4 text-center text-sm text-muted-foreground">
                  Hepsi sıralandı 👌 Afiyet olsun!
                </motion.p>
              )}
            </AnimatePresence>
          </Zone>
        </div>
        {mounted &&
          createPortal(
            <DragOverlay zIndex={80} dropAnimation={{ duration: 200, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }}>
              {active && <FoodCard id={active} overlay />}
            </DragOverlay>,
            document.body,
          )}
      </DndContext>
    </div>
  );
}
