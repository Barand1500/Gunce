"use client";

import { useState } from "react";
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
import type { Priority, Project, Task, TaskStatus, User } from "@/server/types";
import { PRIORITY, TASK_COLUMNS } from "../constants";
import { PriorityBars } from "./task-card";

export type TaskDraft = Pick<
  Task,
  "title" | "projectId" | "assigneeId" | "priority" | "status" | "dueDate" | "description"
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
  const [assigneeId, setAssigneeId] = useState(initial.assigneeId ?? "");
  const [priority, setPriority] = useState<Priority>(initial.priority ?? "MEDIUM");
  const [status, setStatus] = useState<TaskStatus>(initial.status ?? "TODO");
  const [due, setDue] = useState(isoToDate(initial.dueDate));
  const [tried, setTried] = useState(false);

  const errors = { title: !title.trim(), assignee: !assigneeId, project: !projectId };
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
          assigneeId,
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
          <DateInput value={due} onChange={setDue} />
        </div>
      </div>

      <div>
        <Label className={tried && errors.assignee ? "text-destructive" : undefined}>
          {tried && errors.assignee ? "Kime atanacak? Bir kişi seç" : "Atanan kişi"}
        </Label>
        <PeoplePicker
          people={people}
          value={assigneeId ? [assigneeId] : []}
          onChange={(ids) => setAssigneeId(ids[0] ?? "")}
        />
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
