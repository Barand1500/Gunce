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
import { ChevronDown, History, MoreHorizontal, Pencil, Plus, Repeat, Trash2 } from "lucide-react";
import { useId, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Badge, ColorDot } from "@/components/ui/badge";
import { Sheet } from "@/components/ui/sheet";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { BoardData } from "@/server/repo";
import type { Task, TaskStatus } from "@/server/types";
import { useShell } from "@/components/shell/shell-context";
import { useSettings } from "@/stores/settings";
import { dateToIso } from "@/components/ui/form-bits";
import { Button } from "@/components/ui/button";
import { useMergedProjects, useMergedTasks, useMergedUsers, useWorkspace } from "@/stores/workspace";
import { isAssigned, taskAssignees } from "../assignees";
import { PRIORITY, TASK_COLUMNS } from "../constants";
import { PriorityBars, TaskCard } from "./task-card";
import { TaskForm, type TaskDraft } from "./task-form";
import { Attachments, Checklist, Comments } from "./task-extras";
import { AuditMini } from "@/features/audit/components/audit-mini";
import { recurrenceLabel, upcomingOf, useRecurrence } from "../recurrence";
import { workloadOf } from "../workload";
import { GuniEmpty } from "@/features/guni/empty";
import { ThanksNudge, ThanksTarget } from "@/features/thanks/components";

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

function AddTask({ onAdd }: { onAdd: () => void }) {
  return (
    <button
      onClick={onAdd}
      className="flex h-9 w-full items-center gap-2 rounded-xl px-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
    >
      <Plus className="size-4" />
      Görev ekle
    </button>
  );
}

/** Tamamlandı sütununda bir seferde gösterilen kart */
const DONE_STEP = 8;

/** Boş sütunda Güni'nin hâli */
const EMPTY_COL: Record<TaskStatus, { mood: "relax" | "sleep" | "search" | "think"; title: string; text: string }> = {
  TODO: { mood: "relax", title: "Yapılacak iş yok", text: "Liste tertemiz. Yeni bir görev ekleyebilirsin." },
  IN_PROGRESS: { mood: "sleep", title: "Kimse bir şeyle uğraşmıyor", text: "Bir kartı buraya sürükle, iş başlasın." },
  REVIEW: { mood: "search", title: "İncelenecek bir şey yok", text: "Biten işler incelemeye buraya düşer." },
  DONE: { mood: "think", title: "Henüz biten yok", text: "İlk tamamlanan iş burada parlayacak." },
};

function Column({
  id,
  children,
  count,
  onAdd,
}: {
  id: TaskStatus;
  children: React.ReactNode;
  count: number;
  onAdd: () => void;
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
        {count === 0 && !isOver && (
          <GuniEmpty
            size="sm"
            mood={EMPTY_COL[id].mood}
            title={EMPTY_COL[id].title}
            text={EMPTY_COL[id].text}
            className="pointer-events-none opacity-80"
          />
        )}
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
  const allMerged = useMergedTasks(data.tasks);
  const moveTask = useWorkspace((s) => s.moveTask);
  const toast = useWorkspace((s) => s.toast);
  const dndId = useId();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [projectFilter, setProjectFilter] = useState<string | null>(null);
  const [personFilter, setPersonFilter] = useState<string | null>(null);
  const [doneLimit, setDoneLimit] = useState(DONE_STEP);
  /** Yeni görev formu: hangi sütundan açıldı */
  const [creating, setCreating] = useState<TaskStatus | null>(null);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const updateTask = useWorkspace((s) => s.updateTask);
  const deleteTask = useWorkspace((s) => s.deleteTask);
  const restoreTask = useWorkspace((s) => s.restoreTask);
  const users = useMergedUsers(data.users, (u) => u);
  const projects = useMergedProjects(data.projects, (p) => p);
  const { viewer } = useShell();
  // Görev atama: patron herkese, müdür kendi şubesine, çalışan yalnızca kendine (docs/02)
  const people =
    viewer.role === "EMPLOYEE"
      ? users.filter((u) => u.id === viewer.id)
      : users.filter((u) => u.role !== "OWNER" && (viewer.role === "OWNER" || u.branchId === viewer.branchId));
  // Sunucu zaten kapsamı süzer; bu tarayıcıda başkasının eklediği görevler de çalışana görünmesin
  const merged = viewer.role === "EMPLOYEE" ? allMerged.filter((t) => isAssigned(t, viewer.id)) : allMerged;
  const workDays = useSettings((st) => st.work.days);
  // Atarken kimde ne kadar iş var: yalnızca patron/müdür (çalışan başkasının işini görmez)
  const load = viewer.role === "EMPLOYEE" ? undefined : workloadOf(merged, data.now);
  // Vadesi gelen tekrarlayan işlerin yeni örneklerini aç
  useRecurrence(merged, data.now);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  );

  const tasks = merged.filter(
    (t) => (!projectFilter || t.projectId === projectFilter) && (!personFilter || isAssigned(t, personFilter)),
  );
  const projectOf = (id: string) => projects.find((p) => p.id === id);
  const userOf = (id: string) => users.find((u) => u.id === id);
  const active = tasks.find((t) => t.id === activeId);
  const opened = merged.find((t) => t.id === openId);
  const assignees = users.filter((u) => merged.some((t) => isAssigned(t, u.id)));
  const usersOf = (t: Task) =>
    taskAssignees(t)
      .map(userOf)
      .filter((u): u is NonNullable<typeof u> => !!u);

  const openTask = (id: string | null) => {
    setOpenId(id);
    setEditing(false);
    setConfirmDelete(false);
  };

  const create = (d: TaskDraft) => {
    const id = `new-${Date.now().toString(36)}`;
    addTask({
      ...d,
      id,
      seriesId: d.recurrence ? id : undefined,
      createdAt: new Date().toISOString(),
      tags: [],
      progress: d.status === "DONE" ? 100 : 0,
      doneAt: d.status === "DONE" ? new Date().toISOString() : undefined,
    });
    setCreating(null);
    toast(
      `${d.recurrence ? "Tekrarlayan görev eklendi" : "Görev eklendi"} · ${taskAssignees(d)
        .map((id) => userOf(id)?.name.split(" ")[0])
        .filter(Boolean)
        .join(", ")}`,
    );
  };

  const remove = (id: string) => {
    const t = merged.find((x) => x.id === id);
    deleteTask(id);
    openTask(null);
    toast(`“${t?.title ?? "Görev"}” silindi`, "info", { label: "Geri al", run: () => restoreTask(id) });
  };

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
        <div className="-mx-4 flex min-w-0 scrollbar-none gap-2 overflow-x-auto px-4 py-1 lg:mx-0 lg:px-0">
          {projects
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
                <ColorDot color={p.color} custom={p.customColor} />
                {p.name}
              </button>
            ))}
        </div>
        <div className="flex max-w-full shrink-0 items-center gap-2 self-start lg:self-auto">
          <Button size="sm" onClick={() => setCreating("TODO")} className="rounded-full">
            <Plus className="size-4" />
            Yeni görev
          </Button>
          <div className="shadow-soft flex max-w-full min-w-0 shrink items-center gap-1 rounded-full border border-border bg-card py-0.5 pr-1 pl-3.5 lg:self-auto">
            <span className="shrink-0 text-xs text-muted-foreground">Kişi</span>
            {/* İç boşluk: seçili halkanın (ring + offset) kırpılmaması için */}
            <div className="flex scrollbar-none items-center gap-1.5 overflow-x-auto p-1.5">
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
            const all = tasks.filter((t) => t.status === col.id);
            // Tamamlandı sütunu sonsuza uzamasın: en son bitenler üstte, gerisi "Daha fazla" ile açılır
            const done = col.id === "DONE";
            const list = done
              ? [...all].sort((a, b) => (b.doneAt ?? "~").localeCompare(a.doneAt ?? "~")).slice(0, doneLimit)
              : all;
            const hidden = all.length - list.length;
            return (
              <Column key={col.id} id={col.id} count={all.length} onAdd={() => setCreating(col.id)}>
                <AnimatePresence initial={false}>
                  {list.map((t) => (
                    <DraggableTask key={t.id} task={t} onOpen={() => openTask(t.id)}>
                      <TaskCard task={t} project={projectOf(t.projectId)} assignees={usersOf(t)} now={data.now} />
                    </DraggableTask>
                  ))}
                </AnimatePresence>
                {done && (hidden > 0 || doneLimit > DONE_STEP) && (
                  <div className="flex items-center gap-3 px-1 pt-0.5 text-xs">
                    <span aria-hidden className="h-px flex-1 bg-border" />
                    {hidden > 0 ? (
                      <button
                        type="button"
                        onClick={() => setDoneLimit((n) => n + DONE_STEP)}
                        className="font-medium text-muted-foreground transition-colors hover:text-foreground"
                      >
                        Daha fazla göster · {hidden}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setDoneLimit(DONE_STEP)}
                        className="font-medium text-muted-foreground transition-colors hover:text-foreground"
                      >
                        Kısalt
                      </button>
                    )}
                    <span aria-hidden className="h-px flex-1 bg-border" />
                  </div>
                )}
              </Column>
            );
          })}
        </div>
        <DragOverlay dropAnimation={{ duration: 220, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }}>
          {active && (
            <TaskCard
              task={active}
              project={projectOf(active.projectId)}
              assignees={usersOf(active)}
              now={data.now}
              dragging
            />
          )}
        </DragOverlay>
      </DndContext>

      {/* Görev detayı — mobilde sürüklemeye alternatif olarak durum buradan da değişir */}
      <Sheet open={!!opened} onClose={() => openTask(null)} title={editing ? "Görevi düzenle" : "Görev"}>
        {opened && editing && (
          <TaskForm
            now={data.now}
            initial={opened}
            projects={projects}
            people={people}
            load={load}
            submitLabel="Kaydet"
            onCancel={() => setEditing(false)}
            onSubmit={(d) => {
              updateTask(opened.id, {
                ...d,
                // Aşamadan çıkarma kalıcı olsun ("" = aşamasız; undefined yamada kaybolurdu)
                milestoneId: d.milestoneId ?? (opened.milestoneId ? "" : undefined),
                doneAt: d.status === "DONE" ? (opened.doneAt ?? new Date().toISOString()) : undefined,
                progress: d.status === "DONE" ? 100 : opened.progress,
                seriesId: opened.seriesId ?? (d.recurrence ? opened.id : undefined),
              });
              setEditing(false);
              toast("Görev güncellendi");
            }}
          />
        )}
        {opened && !editing && (
          <div className="space-y-5 px-5 pb-6">
            <div>
              <p className="font-display text-xl font-semibold tracking-tight">{opened.title}</p>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                <ColorDot
                  color={projectOf(opened.projectId)?.color ?? 1}
                  custom={projectOf(opened.projectId)?.customColor}
                />
                {projectOf(opened.projectId)?.name ?? "Proje yok"}
              </p>
              {opened.description && <p className="mt-3 text-sm text-foreground/80">{opened.description}</p>}
            </div>
            {opened.status === "DONE" && viewer.role !== "EMPLOYEE" && (
              <ThanksNudge to={usersOf(opened)} taskId={opened.id} taskTitle={opened.title} />
            )}
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-muted/60 p-3">
                <dt className="text-xs text-muted-foreground">
                  {usersOf(opened).length > 1 ? `Atananlar · ${usersOf(opened).length} kişi` : "Atanan"}
                </dt>
                <dd className="mt-1 space-y-1.5 font-medium">
                  {usersOf(opened).length ? (
                    usersOf(opened).map((u, i) => (
                      <span key={u.id} className="flex min-w-0 items-center gap-2">
                        <ThanksTarget userId={u.id}>
                          <Avatar name={u.name} size="xs" />
                        </ThanksTarget>
                        <span className="truncate">{u.name}</span>
                        {i === 0 && usersOf(opened).length > 1 && (
                          <span className="shrink-0 rounded-full bg-primary/12 px-1.5 py-0.5 text-[10px] text-primary">
                            Sorumlu
                          </span>
                        )}
                      </span>
                    ))
                  ) : (
                    <span className="text-muted-foreground">Atanmamış</span>
                  )}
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
            {opened.recurrence && (
              <div className="flex items-center gap-3 rounded-2xl border border-info/25 bg-info/8 p-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-info/15 text-info">
                  <Repeat className="size-4" />
                </span>
                <div className="min-w-0 flex-1 leading-tight">
                  <p className="text-sm font-medium">{recurrenceLabel(opened.recurrence)}</p>
                  <p className="text-xs text-muted-foreground" suppressHydrationWarning>
                    {(() => {
                      const n = upcomingOf(opened, workDays);
                      return n
                        ? `Sonraki: ${formatDate(dateToIso(n)!, { day: "numeric", month: "short", weekday: "short" })} · bu görev bitince ya da günü gelince açılır`
                        : "Bitiş tarihine ulaşıldı, yeni örnek açılmayacak";
                    })()}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    // Serinin tüm örneklerinden kuralı kaldır → yeni örnek açılmaz
                    merged
                      .filter((t) => t.seriesId && t.seriesId === opened.seriesId)
                      .forEach((t) => updateTask(t.id, { recurrence: undefined }));
                    if (!opened.seriesId) updateTask(opened.id, { recurrence: undefined });
                    toast("Tekrar durduruldu");
                  }}
                >
                  Durdur
                </Button>
              </div>
            )}
            <Checklist
              items={opened.checklist ?? []}
              onChange={(checklist) => {
                const wasDone = (opened.checklist ?? []).every((c) => c.done);
                updateTask(opened.id, { checklist });
                const allDone = checklist.length > 0 && checklist.every((c) => c.done);
                if (allDone && !wasDone && opened.status !== "DONE")
                  toast("Tüm maddeler bitti 🎉", "success", {
                    label: "Tamamlandı yap",
                    run: () => move(opened.id, "DONE"),
                  });
              }}
            />
            <Attachments
              files={opened.files ?? []}
              uploaderId={viewer.id}
              onChange={(files) => updateTask(opened.id, { files })}
            />
            <Comments
              comments={opened.comments ?? []}
              people={users}
              viewerId={viewer.id}
              now={data.now}
              onChange={(comments) => updateTask(opened.id, { comments })}
            />
            <details className="group rounded-2xl border border-border" data-task-history>
              <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-semibold select-none [&::-webkit-details-marker]:hidden">
                <History className="size-4 text-muted-foreground" />
                Geçmiş
                <ChevronDown className="ml-auto size-4 text-muted-foreground transition-transform group-open:rotate-180" />
              </summary>
              <AuditMini
                ids={[opened.id]}
                now={data.now}
                limit={20}
                hideName
                className="px-4 pb-4"
                empty="Bu görevde henüz kayıtlı değişiklik yok."
              />
            </details>
            <div className="flex items-center justify-between gap-2 border-t border-border pt-4">
              <AnimatePresence mode="wait" initial={false}>
                {confirmDelete ? (
                  <motion.div
                    key="confirm"
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0 }}
                    className="flex items-center gap-2"
                  >
                    <span className="text-sm text-muted-foreground">Silinsin mi?</span>
                    <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>
                      Vazgeç
                    </Button>
                    <button
                      onClick={() => remove(opened.id)}
                      className="h-9 rounded-lg bg-destructive px-3 text-sm font-medium text-destructive-foreground transition-opacity hover:opacity-90"
                    >
                      Evet, sil
                    </button>
                  </motion.div>
                ) : (
                  <motion.button
                    key="del"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={() => setConfirmDelete(true)}
                    className="flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10"
                  >
                    <Trash2 className="size-4" />
                    Sil
                  </motion.button>
                )}
              </AnimatePresence>
              {!confirmDelete && (
                <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
                  <Pencil className="size-4" />
                  Düzenle
                </Button>
              )}
            </div>
          </div>
        )}
      </Sheet>

      <Sheet open={!!creating} onClose={() => setCreating(null)} title="Yeni görev">
        {creating && (
          <TaskForm
            now={data.now}
            initial={{
              status: creating,
              projectId: projectFilter ?? undefined,
              assigneeId: personFilter ?? undefined,
            }}
            projects={projects}
            people={people}
            load={load}
            submitLabel="Görevi ekle"
            onCancel={() => setCreating(null)}
            onSubmit={create}
          />
        )}
      </Sheet>
    </div>
  );
}
