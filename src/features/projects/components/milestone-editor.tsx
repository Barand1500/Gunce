"use client";

import { Reorder, useDragControls } from "motion/react";
import { ArrowDown, ArrowUp, Check, GripVertical, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { dateToIso, isoToDate } from "@/components/ui/form-bits";
import { cn } from "@/lib/utils";
import type { Milestone } from "@/server/types";
import { MILESTONE_TEMPLATES, type MilestoneProgress } from "../progress";

const DAY = 86_400_000;

/**
 * Aşamaları yerinde düzenleme: ad, tarih, sil, tamamlandı/yeniden aç, sürükleyerek
 * (ya da ok tuşlarıyla) sırala, yeni aşama ekle. Her değişiklik hemen kaydedilir.
 */
export function MilestoneEditor({
  milestones,
  progress,
  projectStart,
  projectDue,
  onChange,
  onToggleDone,
  onRemove,
  onDone,
}: {
  milestones: Milestone[];
  progress: MilestoneProgress[];
  projectStart: string;
  projectDue: string;
  /** details verilirse işlem geçmişine yazılır */
  onChange: (next: Milestone[], details?: string[]) => void;
  onToggleDone: (id: string) => void;
  onRemove: (id: string) => void;
  onDone: () => void;
}) {
  const [draft, setDraft] = useState("");
  const pOf = (id: string) => progress.find((x) => x.milestone.id === id);

  const add = () => {
    const title = draft.trim();
    if (!title) return;
    const last = milestones.at(-1);
    // Yeni aşamanın tarihi: sonuncudan bir hafta sonra (yoksa başlangıçtan iki hafta sonra), bitişi aşmadan
    const base = last ? Date.parse(last.dueDate) + 7 * DAY : Date.parse(projectStart) + 14 * DAY;
    const dueDate = new Date(
      Math.min(base, Math.max(Date.parse(projectDue), Date.parse(last?.dueDate ?? projectStart))),
    );
    const m: Milestone = { id: `m-${Date.now().toString(36)}`, title, dueDate: dueDate.toISOString() };
    onChange([...milestones, m], [`Aşama eklendi: ${title}`]);
    setDraft("");
  };

  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= milestones.length) return;
    const next = [...milestones];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next, [`Aşama sırası: ${next.map((m) => m.title).join(" → ")}`]);
  };

  return (
    <div>
      <Reorder.Group
        axis="y"
        values={milestones}
        onReorder={(next) => onChange(next)}
        className="divide-y divide-border"
      >
        {milestones.map((m, i) => (
          <Row
            key={m.id}
            m={m}
            index={i}
            count={milestones.length}
            p={pOf(m.id)}
            onRename={(title) =>
              onChange(
                milestones.map((x) => (x.id === m.id ? { ...x, title } : x)),
                [`Aşama adı: ${m.title} → ${title}`],
              )
            }
            onDate={(iso) =>
              onChange(
                milestones.map((x) => (x.id === m.id ? { ...x, dueDate: iso } : x)),
                [`${m.title} tarihi değişti`],
              )
            }
            onMove={(d) => move(i, d)}
            onDragEnd={() => onChange(milestones, [`Aşama sırası: ${milestones.map((x) => x.title).join(" → ")}`])}
            onToggleDone={() => onToggleDone(m.id)}
            onRemove={() => onRemove(m.id)}
          />
        ))}
      </Reorder.Group>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
        className="mt-2 flex items-center gap-2"
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-full border-2 border-dashed border-border text-muted-foreground">
          <Plus className="size-3.5" />
        </span>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Aşama ekle ve Enter'a bas…"
          aria-label="Yeni aşama"
          className="h-10 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/70"
        />
        {draft.trim() && (
          <Button type="submit" size="sm" variant="ghost" className="text-primary">
            Ekle
          </Button>
        )}
        <Button type="button" size="sm" onClick={onDone} className="rounded-full">
          Bitti
        </Button>
      </form>
    </div>
  );
}

function Row({
  m,
  index,
  count,
  p,
  onRename,
  onDate,
  onMove,
  onDragEnd,
  onToggleDone,
  onRemove,
}: {
  m: Milestone;
  index: number;
  count: number;
  p?: MilestoneProgress;
  onRename: (title: string) => void;
  onDate: (iso: string) => void;
  onMove: (d: -1 | 1) => void;
  onDragEnd: () => void;
  onToggleDone: () => void;
  onRemove: () => void;
}) {
  const controls = useDragControls();
  const [title, setTitle] = useState(m.title);
  const commit = () => {
    const t = title.trim();
    if (t && t !== m.title) onRename(t);
    else setTitle(m.title);
  };
  const done = !!p?.completed;

  return (
    <Reorder.Item
      value={m}
      dragListener={false}
      dragControls={controls}
      onDragEnd={onDragEnd}
      className="group/row flex flex-wrap items-center gap-x-2 gap-y-1.5 bg-card py-2 sm:flex-nowrap"
      whileDrag={{ scale: 1.02, boxShadow: "0 14px 32px -14px rgb(0 0 0 / 0.35)", borderRadius: 14 }}
    >
      <button
        type="button"
        aria-label={`${m.title} — sürükleyerek sırala`}
        onPointerDown={(e) => controls.start(e)}
        className="grid size-8 shrink-0 cursor-grab touch-none place-items-center rounded-md text-muted-foreground/50 hover:text-muted-foreground active:cursor-grabbing"
      >
        <GripVertical className="size-4" />
      </button>
      <span
        className={cn(
          "grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold tabular-nums",
          done ? "bg-(--pc) text-white" : "border-2 border-border text-muted-foreground",
        )}
      >
        {done ? <Check className="size-3.5" strokeWidth={3} /> : index + 1}
      </span>
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          if (e.key === "Escape") {
            setTitle(m.title);
            (e.target as HTMLInputElement).blur();
          }
        }}
        aria-label={`${index + 1}. aşamanın adı`}
        className="h-9 min-w-0 flex-1 rounded-lg bg-transparent px-2 text-sm font-medium outline-none hover:bg-muted/60 focus:bg-muted/60"
      />
      <div className="flex w-full items-center gap-1 pl-10 sm:w-auto sm:pl-0">
        <DatePicker
          value={isoToDate(m.dueDate)}
          onChange={(v) => v && onDate(dateToIso(v)!)}
          clearable={false}
          className="min-w-0 flex-1 sm:w-[12.5rem] sm:flex-none"
        />
        <IconBtn
          label={index === 0 ? "En üstte" : `${m.title} yukarı`}
          disabled={index === 0}
          onClick={() => onMove(-1)}
          className="opacity-60 group-hover/row:opacity-100 focus-visible:opacity-100 max-sm:hidden"
        >
          <ArrowUp />
        </IconBtn>
        <IconBtn
          label={index === count - 1 ? "En altta" : `${m.title} aşağı`}
          disabled={index === count - 1}
          onClick={() => onMove(1)}
          className="opacity-60 group-hover/row:opacity-100 focus-visible:opacity-100 max-sm:hidden"
        >
          <ArrowDown />
        </IconBtn>
        <IconBtn
          label={done ? `${m.title} — yeniden aç` : `${m.title} — tamamlandı say`}
          onClick={onToggleDone}
          className={done ? "text-(--pc)" : undefined}
        >
          {done ? <RotateCcw /> : <Check />}
        </IconBtn>
        <IconBtn label={`${m.title} — sil`} onClick={onRemove} className="hover:text-destructive">
          <Trash2 />
        </IconBtn>
      </div>
    </Reorder.Item>
  );
}

function IconBtn({ label, className, children, ...props }: React.ComponentProps<"button"> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-25 [&_svg]:size-4",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

/** Aşaması olmayan projede: şablondan başlat ya da kendin ekle */
export function MilestoneTemplates({
  onPick,
  onCustom,
}: {
  onPick: (steps: string[], label: string) => void;
  onCustom: () => void;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="font-medium">Bu projenin aşamaları yok</p>
        <p className="text-sm text-muted-foreground">Bir şablondan başla; adları ve tarihleri sonra değiştirirsin.</p>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {MILESTONE_TEMPLATES.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onPick(t.steps, t.label)}
            title={t.steps.join(" → ")}
            className="flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-sm font-medium transition-colors hover:border-(--pc) hover:text-(--pc)"
          >
            <span aria-hidden>{t.emoji}</span>
            {t.label}
          </button>
        ))}
        <button
          type="button"
          onClick={onCustom}
          className="flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <Plus className="size-4" /> Kendim eklerim
        </button>
      </div>
    </div>
  );
}
