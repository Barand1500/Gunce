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
import { motion } from "motion/react";
import { RotateCcw, Utensils } from "lucide-react";
import { useId, useState } from "react";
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
  { id: "S", bg: "linear-gradient(160deg, var(--destructive), var(--chart-1))" },
  { id: "A", bg: "linear-gradient(160deg, var(--sunset-1), var(--sunset-2))" },
  { id: "B", bg: "linear-gradient(160deg, var(--sunset-3), var(--warning))" },
  { id: "C", bg: "linear-gradient(160deg, var(--success), var(--chart-4))" },
  { id: "D", bg: "linear-gradient(160deg, var(--info), var(--chart-3))" },
];

const POOL = "pool";
const initial = () => ({ ...Object.fromEntries(TIERS.map((t) => [t.id, [] as string[]])), [POOL]: FOODS.map((f) => f.id) });
const food = (id: string) => FOODS.find((f) => f.id === id)!;

function FoodCard({ id, dragging, overlay }: { id: string; dragging?: boolean; overlay?: boolean }) {
  const f = food(id);
  return (
    <div
      className={cn(
        "flex w-[4.5rem] flex-col items-center gap-1 rounded-xl border border-border bg-card px-1 pt-2 pb-1.5 shadow-soft select-none sm:w-20",
        dragging && "opacity-0",
        overlay && "rotate-[6deg] shadow-[0_20px_40px_-12px_rgb(var(--shadow-color)/0.4)] ring-2 ring-primary/40",
      )}
    >
      <span className="text-2xl leading-none sm:text-3xl">{f.emoji}</span>
      <span className="w-full truncate text-center text-[10.5px] font-medium">{f.name}</span>
    </div>
  );
}

function Draggable({ id }: { id: string }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id });
  return (
    <motion.div layout layoutId={`food-${id}`} ref={setNodeRef} {...attributes} {...listeners} className="cursor-grab touch-manipulation active:cursor-grabbing" aria-label={food(id).name}>
      <FoodCard id={id} dragging={isDragging} />
    </motion.div>
  );
}

function Zone({ id, items, children, className }: { id: string; items: string[]; children?: React.ReactNode; className?: string }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div ref={setNodeRef} className={cn("flex min-h-[5.5rem] flex-wrap content-start gap-2 p-2 transition-colors", isOver && "bg-primary/8", className)}>
      {items.map((i) => (
        <Draggable key={i} id={i} />
      ))}
      {isOver && <div className="h-[4.6rem] w-[4.5rem] rounded-xl border-2 border-dashed border-primary/50 sm:w-20" />}
      {children}
    </div>
  );
}

/** Öğle yemeği sıralaması — sürükle bırak tier listesi. */
export function TierList() {
  const dndId = useId();
  const [cols, setCols] = useState<Record<string, string[]>>(initial);
  const [active, setActive] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  );

  const onEnd = (e: DragEndEvent) => {
    setActive(null);
    const id = String(e.active.id);
    const to = e.over?.id ? String(e.over.id) : null;
    if (!to) return;
    setCols((c) => {
      const from = Object.keys(c).find((k) => c[k].includes(id))!;
      if (from === to) return c;
      return { ...c, [from]: c[from].filter((x) => x !== id), [to]: [...c[to], id] };
    });
  };

  return (
    <div className="mx-auto w-full max-w-xl">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm text-muted-foreground">Bugün ne yesek? Sürükle, sırala.</p>
        <button
          onClick={() => setCols(initial())}
          className="flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <RotateCcw className="size-3.5" />
          Sıfırla
        </button>
      </div>
      <DndContext id={dndId} sensors={sensors} onDragStart={(e) => setActive(String(e.active.id))} onDragEnd={onEnd} onDragCancel={() => setActive(null)}>
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          {TIERS.map((t, i) => (
            <div key={t.id} className={cn("flex", i > 0 && "border-t border-border")}>
              <div className="grid w-14 shrink-0 place-items-center font-display text-xl font-bold text-brand-foreground sm:w-16" style={{ background: t.bg }}>
                {t.id}
              </div>
              <Zone id={t.id} items={cols[t.id]} className="flex-1 bg-muted/30" />
            </div>
          ))}
        </div>
        <div className="mt-3 rounded-2xl border border-border bg-card">
          <p className="flex items-center gap-2 px-3 pt-3 font-mono text-[10px] tracking-[0.2em] text-muted-foreground uppercase">
            <Utensils className="size-3.5" />
            Sırasız
            <span className="rounded-full bg-muted px-1.5 tracking-normal">{cols[POOL].length}</span>
          </p>
          <Zone id={POOL} items={cols[POOL]}>
            {cols[POOL].length === 0 && <p className="w-full py-4 text-center text-sm text-muted-foreground">Hepsi sıralandı 👌</p>}
          </Zone>
        </div>
        <DragOverlay dropAnimation={{ duration: 200, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }}>{active && <FoodCard id={active} overlay />}</DragOverlay>
      </DndContext>
    </div>
  );
}
