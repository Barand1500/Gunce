"use client";

import { Crown, X } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  dateToIso,
  DateInput,
  isoToDate,
  Label,
  PeoplePicker,
  Segmented,
  TextArea,
  TextInput,
} from "@/components/ui/form-bits";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { Priority, Project, Task, TaskStatus, User } from "@/server/types";
import { PRIORITY, TASK_COLUMNS } from "../constants";
import { PriorityBars } from "./task-card";

export type TaskDraft = Pick<
  Task,
  "title" | "projectId" | "assigneeId" | "assigneeIds" | "priority" | "status" | "dueDate" | "description"
>;

const PRIORITIES: Priority[] = ["LOW", "MEDIUM", "HIGH", "URGENT"];

/** Görev oluşturma / düzenleme formu (Sheet içinde kullanılır). */
export function TaskForm({
  initial,
  projects,
  people,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial: Partial<TaskDraft>;
  projects: Pick<Project, "id" | "name" | "status">[];
  people: Pick<User, "id" | "name" | "title">[];
  submitLabel: string;
  onSubmit: (d: TaskDraft) => void;
  onCancel: () => void;
}) {
  const open = projects.filter((p) => p.status !== "DONE");
  const [title, setTitle] = useState(initial.title ?? "");
  const [description, setDescription] = useState(initial.description ?? "");
  const [projectId, setProjectId] = useState(initial.projectId ?? open[0]?.id ?? "");
  // Ortak görev: birden çok kişi; ilk seçilen sorumlu
  const [assignees, setAssignees] = useState<string[]>(
    initial.assigneeIds?.length ? initial.assigneeIds : initial.assigneeId ? [initial.assigneeId] : [],
  );
  const [priority, setPriority] = useState<Priority>(initial.priority ?? "MEDIUM");
  const [status, setStatus] = useState<TaskStatus>(initial.status ?? "TODO");
  const [due, setDue] = useState(isoToDate(initial.dueDate));
  const [tried, setTried] = useState(false);

  const errors = { title: !title.trim(), assignee: assignees.length === 0, project: !projectId };
  const invalid = Object.values(errors).some(Boolean);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (invalid) return;
        onSubmit({
          title: title.trim(),
          description: description.trim() || undefined,
          projectId,
          assigneeId: assignees[0],
          assigneeIds: assignees,
          priority,
          status,
          dueDate: dateToIso(due),
        });
      }}
      className="space-y-4 px-5 pb-6"
    >
      <div>
        <Label>Görev adı</Label>
        <TextInput
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Ör. Fiş yazıcı entegrasyonu"
          aria-invalid={tried && errors.title}
          className={tried && errors.title ? "border-destructive" : undefined}
        />
      </div>

      <div>
        <Label>Açıklama (isteğe bağlı)</Label>
        <TextArea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Kısa bir not…"
          rows={2}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label>Proje</Label>
          <Select
            label="Proje"
            value={projectId}
            onChange={setProjectId}
            options={(open.some((p) => p.id === projectId)
              ? open
              : [...open, ...projects.filter((p) => p.id === projectId)]
            ).map((p) => ({
              value: p.id,
              label: p.name,
            }))}
          />
        </div>
        <div>
          <Label>Teslim tarihi</Label>
          <DateInput value={due} onChange={setDue} placeholder="Teslim tarihi seç" />
        </div>
      </div>

      <div>
        <Label className={tried && errors.assignee ? "text-destructive" : undefined}>
          {tried && errors.assignee
            ? "Kime atanacak? En az bir kişi seç"
            : `Atananlar${assignees.length > 1 ? ` · ${assignees.length} kişi, ortak görev` : ""}`}
        </Label>
        {assignees.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {assignees.map((id, i) => {
              const p = people.find((x) => x.id === id);
              if (!p) return null;
              return (
                <span
                  key={id}
                  className={cn(
                    "flex h-8 items-center gap-1.5 rounded-full border py-0.5 pr-1 pl-0.5 text-xs font-medium",
                    i === 0 ? "border-primary/40 bg-primary/10" : "border-border bg-card",
                  )}
                >
                  <Avatar name={p.name} size="xs" />
                  {p.name.split(" ")[0]}
                  {i === 0 ? (
                    <span className="flex items-center gap-0.5 rounded-full bg-primary px-1.5 py-0.5 text-[10px] text-primary-foreground">
                      <Crown className="size-2.5" /> Sorumlu
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAssignees([id, ...assignees.filter((x) => x !== id)])}
                      title="Sorumlu yap"
                      aria-label={`${p.name} sorumlu olsun`}
                      className="grid size-5 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-primary"
                    >
                      <Crown className="size-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setAssignees(assignees.filter((x) => x !== id))}
                    aria-label={`${p.name} çıkar`}
                    className="grid size-5 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <X className="size-3" />
                  </button>
                </span>
              );
            })}
          </div>
        )}
        <PeoplePicker people={people} value={assignees} onChange={setAssignees} multiple />
      </div>

      <div>
        <Label>Öncelik</Label>
        <Segmented
          value={priority}
          onChange={setPriority}
          options={PRIORITIES.map((p) => ({
            value: p,
            label: (
              <>
                <PriorityBars priority={p} />
                {PRIORITY[p].label}
              </>
            ),
          }))}
        />
      </div>

      <div>
        <Label>Durum</Label>
        <Segmented
          value={status}
          onChange={setStatus}
          options={TASK_COLUMNS.map((c) => ({
            value: c.id,
            label: (
              <>
                <c.icon className={`hidden size-3.5 sm:block ${c.iconClass}`} />
                {c.label}
              </>
            ),
          }))}
        />
      </div>

      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Vazgeç
        </Button>
        <Button type="submit">{submitLabel}</Button>
      </div>
    </form>
  );
}
