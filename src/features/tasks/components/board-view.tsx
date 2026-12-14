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
import { MoreHorizontal, Plus } from "lucide-react";
import { useId, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Badge, ColorDot } from "@/components/ui/badge";
import { Sheet } from "@/components/ui/sheet";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { BoardData } from "@/server/repo";
import type { Task, TaskStatus } from "@/server/types";
import { useMergedTasks, useWorkspace } from "@/stores/workspace";
import { PRIORITY, TASK_COLUMNS } from "../constants";
import { PriorityBars, TaskCard } from "./task-card";

function DraggableTask({ task, children, onOpen }: { task: Task; children: React.ReactNode; onOpen: () => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: task.id });
  return (
    <motion.div
      layout
      layoutId={task.id}
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onClick={onOpen}
      transition={{ type: "spring", stiffness: 500, damping: 40 }}
      className={cn("cursor-grab touch-manipulation active:cursor-grabbing", isDragging && "opacity-30")}
    >
      {children}
    </motion.div>
  );
}

const COL_DOT: Record<TaskStatus, string> = {
  TODO: "bg-muted-foreground",
  IN_PROGRESS: "bg-primary",
  REVIEW: "bg-info",
  DONE: "bg-success",
};

function AddTask({ onAdd }: { onAdd: (title: string) => void }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const submit = () => {
    if (title.trim()) onAdd(title.trim());
    setTitle("");
    setOpen(false);
  };
  return (
    <AnimatePresence mode="wait" initial={false}>
      {open ? (
        <motion.form
          key="form"
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className="shadow-soft rounded-xl border border-primary/40 bg-card p-2"
        >
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={submit}
            onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
            placeholder="Görev adı…"
            className="h-9 w-full bg-transparent px-1.5 text-sm outline-none placeholder:text-muted-foreground"
          />
        </motion.form>
      ) : (
        <motion.button
          key="btn"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          onClick={() => setOpen(true)}
          className="flex h-9 items-center gap-2 rounded-xl px-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <Plus className="size-4" />
          Görev ekle
        </motion.button>
      )}
    </AnimatePresence>
  );
}

function Column({
  id,
  children,
  count,
  onAdd,
}: {
  id: TaskStatus;
  children: React.ReactNode;
  count: number;
  onAdd: (title: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  const col = TASK_COLUMNS.find((c) => c.id === id)!;
  return (
    <div
      className={cn(
        "flex w-[84vw] shrink-0 snap-center flex-col rounded-2xl border bg-muted/35 p-2.5 transition-colors duration-200 sm:w-80 lg:w-auto lg:min-w-0 lg:flex-1",
        isOver ? "border-primary/50 bg-primary/5" : "border-border/70",
      )}
    >
      <div className="mb-2.5 flex items-center gap-2 px-1.5 pt-1">
        <span className={cn("size-2 rounded-full", COL_DOT[id])} />
        <h2 className="text-sm font-semibold">{col.label}</h2>
        <span className="rounded-md bg-card px-1.5 font-mono text-[11px] text-muted-foreground ring-1 ring-border">
          {count}
        </span>
        <span className="flex-1" />
        <button
          aria-label="Sütun seçenekleri"
          className="grid size-7 place-items-center rounded-lg text-muted-foreground hover:bg-card hover:text-foreground"
        >
          <MoreHorizontal className="size-4" />
        </button>
      </div>
      <div ref={setNodeRef} className="flex min-h-32 flex-1 flex-col gap-2.5">
        {children}
      </div>
      <div className="mt-2">
        <AddTask onAdd={onAdd} />
      </div>
    </div>
  );
}

export function BoardView({ data }: { data: BoardData }) {
  const overrides = useWorkspace((s) => s.taskStatus);
  const addTask = useWorkspace((s) => s.addTask);
  const merged = useMergedTasks(data.tasks);
  const moveTask = useWorkspace((s) => s.moveTask);
  const toast = useWorkspace((s) => s.toast);
  const dndId = useId();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [projectFilter, setProjectFilter] = useState<string | null>(null);
  const [personFilter, setPersonFilter] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  );

  const tasks = merged.filter(
    (t) => (!projectFilter || t.projectId === projectFilter) && (!personFilter || t.assigneeId === personFilter),
  );
  const projectOf = (id: string) => data.projects.find((p) => p.id === id);
  const userOf = (id: string) => data.users.find((u) => u.id === id);
  const active = tasks.find((t) => t.id === activeId);
  const opened = merged.find((t) => t.id === openId);
  const assignees = data.users.filter((u) => data.tasks.some((t) => t.assigneeId === u.id));

  const move = (id: string, status: TaskStatus) => {
    const task = merged.find((t) => t.id === id);
    const current = overrides[id] ?? task?.status;
    if (!task || current === status) return;
    moveTask(id, status);
    const label = TASK_COLUMNS.find((c) => c.id === status)!.label;
    toast(status === "DONE" ? `Tebrikler! “${task.title}” tamamlandı` : `${label} sütununa taşındı`);
  };

  const onDragEnd = (e: DragEndEvent) => {
    setActiveId(null);
    if (e.over) move(String(e.active.id), e.over.id as TaskStatus);
  };

  return (
    <div>
      {/* Araç satırı: proje filtresi (solda, kayar) · kişi filtresi (sağda) */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="scrollbar-none -mx-4 flex min-w-0 gap-2 overflow-x-auto px-4 py-1 lg:mx-0 lg:px-0">
          {data.projects
            .filter((p) => p.status !== "DONE")
            .map((p) => (
              <button
                key={p.id}
                onClick={() => setProjectFilter(projectFilter === p.id ? null : p.id)}
                className={cn(
                  "flex h-9 shrink-0 items-center gap-2 rounded-full border px-3.5 text-xs font-medium transition-colors",
                  projectFilter === p.id
                    ? "border-primary/40 bg-primary/10 text-foreground"
                    : "border-border bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                <ColorDot color={p.color} />
                {p.name}
              </button>
            ))}
        </div>
        <div className="flex max-w-full shrink-0 items-center gap-1 self-start rounded-full border border-border bg-card py-0.5 pr-1 pl-3.5 shadow-soft lg:self-auto">
          <span className="shrink-0 text-xs text-muted-foreground">Kişi</span>
          {/* İç boşluk: seçili halkanın (ring + offset) kırpılmaması için */}
          <div className="scrollbar-none flex items-center gap-1.5 overflow-x-auto p-1.5">
            {assignees.map((u) => (
              <button
                key={u.id}
                onClick={() => setPersonFilter(personFilter === u.id ? null : u.id)}
                aria-label={u.name}
                aria-pressed={personFilter === u.id}
                className={cn(
                  "shrink-0 rounded-full transition-all hover:-translate-y-0.5",
                  personFilter && personFilter !== u.id && "opacity-35 hover:opacity-70",
                  personFilter === u.id && "ring-2 ring-primary ring-offset-2 ring-offset-card",
                )}
              >
                <Avatar name={u.name} size="sm" />
              </button>
            ))}
          </div>
        </div>
      </div>

      <DndContext
        id={dndId}
        sensors={sensors}
        onDragStart={(e) => setActiveId(String(e.active.id))}
        onDragEnd={onDragEnd}
        onDragCancel={() => setActiveId(null)}
      >
        <div className="-mx-4 mt-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 lg:mx-0 lg:px-0">
          {TASK_COLUMNS.map((col) => {
            const list = tasks.filter((t) => t.status === col.id);
            return (
              <Column
                key={col.id}
                id={col.id}
                count={list.length}
                onAdd={(title) => {
                  addTask({
                    id: `new-${Date.now()}`,
                    title,
                    projectId: projectFilter ?? data.projects.find((p) => p.status === "ACTIVE")!.id,
                    assigneeId: personFilter ?? data.users.find((u) => u.role === "EMPLOYEE")!.id,
                    status: col.id,
                    priority: "MEDIUM",
                    createdAt: new Date().toISOString(),
                    tags: [],
                    progress: col.id === "DONE" ? 100 : 0,
                  });
                  toast("Görev eklendi");
                }}
              >
                <AnimatePresence initial={false}>
                  {list.map((t) => (
                    <DraggableTask key={t.id} task={t} onOpen={() => setOpenId(t.id)}>
                      <TaskCard
                        task={t}
                        project={projectOf(t.projectId)}
                        assignee={userOf(t.assigneeId)}
                        now={data.now}
                      />
                    </DraggableTask>
                  ))}
                </AnimatePresence>
              </Column>
            );
          })}
        </div>
        <DragOverlay dropAnimation={{ duration: 220, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }}>
          {active && (
            <TaskCard
              task={active}
              project={projectOf(active.projectId)}
              assignee={userOf(active.assigneeId)}
              now={data.now}
              dragging
            />
          )}
        </DragOverlay>
      </DndContext>

      {/* Görev detayı — mobilde sürüklemeye alternatif olarak durum buradan da değişir */}
      <Sheet open={!!opened} onClose={() => setOpenId(null)} title="Görev">
        {opened && (
          <div className="space-y-5 px-5 pb-6">
            <div>
              <p className="font-display text-xl font-semibold tracking-tight">{opened.title}</p>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                <ColorDot color={projectOf(opened.projectId)?.color ?? 1} />
                {projectOf(opened.projectId)?.name}
              </p>
            </div>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-muted/60 p-3">
                <dt className="text-xs text-muted-foreground">Atanan</dt>
                <dd className="mt-1 flex items-center gap-2 font-medium">
                  <Avatar name={userOf(opened.assigneeId)!.name} size="xs" />
                  {userOf(opened.assigneeId)!.name}
                </dd>
              </div>
              <div className="rounded-xl bg-muted/60 p-3">
                <dt className="text-xs text-muted-foreground">Öncelik</dt>
                <dd className="mt-1 flex items-center gap-2 font-medium">
                  <PriorityBars priority={opened.priority} />
                  {PRIORITY[opened.priority].label}
                </dd>
              </div>
              <div className="rounded-xl bg-muted/60 p-3">
                <dt className="text-xs text-muted-foreground">Teslim</dt>
                <dd className="mt-1 font-medium" suppressHydrationWarning>
                  {opened.dueDate
                    ? formatDate(opened.dueDate, { day: "numeric", month: "long", weekday: "short" })
                    : "—"}
                </dd>
              </div>
              <div className="rounded-xl bg-muted/60 p-3">
                <dt className="text-xs text-muted-foreground">Etiketler</dt>
                <dd className="mt-1 flex flex-wrap gap-1">
                  {opened.tags.length ? opened.tags.map((t) => <Badge key={t}>{t}</Badge>) : "—"}
                </dd>
              </div>
            </dl>
            <div>
              <p className="mb-2 text-xs font-medium text-muted-foreground">Durum</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {TASK_COLUMNS.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => move(opened.id, c.id)}
                    className={cn(
                      "relative flex h-11 items-center justify-center gap-2 rounded-xl border text-sm font-medium transition-colors",
                      opened.status === c.id
                        ? "border-primary bg-primary/10 text-foreground"
                        : "border-border text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <c.icon className={cn("size-4", c.iconClass)} />
                    {c.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}
