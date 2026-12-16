"use client";

import { Crown, Repeat, X } from "lucide-react";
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
import type { Priority, Project, Recurrence, Task, TaskStatus, User } from "@/server/types";
import { useSettings } from "@/stores/settings";
import { formatDate } from "@/lib/format";
import { PRIORITY, TASK_COLUMNS } from "../constants";
import { WEEKDAYS, firstOccurrence, recurrenceLabel } from "../recurrence";
import { PriorityBars } from "./task-card";
import type { Load } from "../workload";
import { LoadMeter } from "./load-meter";

export type TaskDraft = Pick<
  Task,
  | "title"
  | "projectId"
  | "milestoneId"
  | "assigneeId"
  | "assigneeIds"
  | "priority"
  | "status"
  | "dueDate"
  | "description"
  | "recurrence"
>;

type Freq = "none" | Recurrence["freq"];
const MONTH_DAYS = Array.from({ length: 28 }, (_, i) => String(i + 1));

const PRIORITIES: Priority[] = ["LOW", "MEDIUM", "HIGH", "URGENT"];

/** Görev oluşturma / düzenleme formu (Sheet içinde kullanılır). */
export function TaskForm({
  initial,
  projects,
  people,
  submitLabel,
  onSubmit,
  onCancel,
  now,
  load,
}: {
  initial: Partial<TaskDraft>;
  /** Bugün (sunucu saati) — tekrarın ilk gününü hesaplamak için */
  now?: string;
  /** milestones verilirse proje seçilince "Aşama" alanı çıkar */
  projects: (Pick<Project, "id" | "name" | "status"> & { milestones?: Project["milestones"] })[];
  people: Pick<User, "id" | "name" | "title">[];
  submitLabel: string;
  onSubmit: (d: TaskDraft) => void;
  onCancel: () => void;
  /** Kişilerin açık iş yükü (yalnızca patron/müdür için verilir) */
  load?: Record<string, Load>;
}) {
  const open = projects.filter((p) => p.status !== "DONE");
  const [title, setTitle] = useState(initial.title ?? "");
  const [description, setDescription] = useState(initial.description ?? "");
  const [projectId, setProjectIdRaw] = useState(initial.projectId ?? open[0]?.id ?? "");
  const [milestoneId, setMilestoneId] = useState(initial.milestoneId ?? "");
  const milestones = projects.find((p) => p.id === projectId)?.milestones ?? [];
  // Proje değişince aşama o projeye ait olmayacağı için sıfırlanır
  const setProjectId = (id: string) => {
    setProjectIdRaw(id);
    if (id !== projectId) setMilestoneId("");
  };
  // Ortak görev: birden çok kişi; ilk seçilen sorumlu
  const [assignees, setAssignees] = useState<string[]>(
    initial.assigneeIds?.length ? initial.assigneeIds : initial.assigneeId ? [initial.assigneeId] : [],
  );
  const [priority, setPriority] = useState<Priority>(initial.priority ?? "MEDIUM");
  const [status, setStatus] = useState<TaskStatus>(initial.status ?? "TODO");
  const [due, setDue] = useState(isoToDate(initial.dueDate));
  const [tried, setTried] = useState(false);
  const work = useSettings((st) => st.work.days);
  const r0 = initial.recurrence;
  const [freq, setFreq] = useState<Freq>(r0?.freq ?? "none");
  const [days, setDays] = useState<number[]>(r0?.days ?? []);
  const [monthDay, setMonthDay] = useState<string>(r0?.monthDay ? String(r0.monthDay) : "1");
  const [until, setUntil] = useState(r0?.until ?? "");
  const today = isoToDate(now ?? initial.dueDate) || due;
  /** Haftalık için gün seçilmediyse teslim gününün (ya da bugünün) haftanın günü */
  const defaultDay = () => {
    const d = new Date(`${due || today}T12:00:00`);
    return (d.getDay() + 6) % 7;
  };
  const rule: Recurrence | undefined =
    freq === "none"
      ? undefined
      : {
          freq,
          days: freq === "weekly" ? (days.length ? days : [defaultDay()]) : undefined,
          monthDay: freq === "monthly" ? (monthDay === "last" ? "last" : Number(monthDay)) : undefined,
          until: until || undefined,
        };
  const firstDay = rule && today ? due || firstOccurrence(rule, today, work) : "";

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
          milestoneId: milestones.some((m) => m.id === milestoneId) ? milestoneId : undefined,
          assigneeId: assignees[0],
          assigneeIds: assignees,
          priority,
          status,
          // Tekrarlayan işte teslim günü boşsa kuralın ilk günü
          dueDate: dateToIso(due || firstDay),
          recurrence: rule,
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

      {milestones.length > 0 && (
        <div>
          <Label>Aşama</Label>
          <Select
            label="Aşama"
            value={milestoneId}
            onChange={setMilestoneId}
            options={[
              { value: "", label: "Aşamasız" },
              ...milestones.map((m, i) => ({ value: m.id, label: `${i + 1}. ${m.title}` })),
            ]}
          />
        </div>
      )}

      {/* Tekrarla */}
      <div className="rounded-2xl border border-border bg-muted/30 p-3.5">
        <Label className="flex items-center gap-1.5">
          <Repeat className="size-3.5" /> Tekrarla
        </Label>
        <Segmented
          value={freq}
          onChange={setFreq}
          options={[
            { value: "none", label: "Yok" },
            { value: "daily", label: "Her gün" },
            { value: "weekly", label: "Haftalık" },
            { value: "monthly", label: "Aylık" },
          ]}
        />
        {freq === "weekly" && (
          <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Tekrar günleri">
            {WEEKDAYS.map((d, i) => {
              const on = rule?.days?.includes(i);
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    const cur = rule?.days ?? [];
                    const next = cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i];
                    setDays(next.length ? next : cur);
                  }}
                  className={cn(
                    "h-9 min-w-11 rounded-full border px-3 text-xs font-medium transition-colors",
                    on
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-muted-foreground hover:text-foreground",
                  )}
                >
                  {d}
                </button>
              );
            })}
          </div>
        )}
        {freq === "monthly" && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Select
              label="Ayın günü"
              value={monthDay}
              onChange={setMonthDay}
              options={[
                ...MONTH_DAYS.map((d) => ({ value: d, label: `Ayın ${d}. günü` })),
                { value: "last", label: "Son iş günü" },
              ]}
            />
          </div>
        )}
        {rule && (
          <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto] sm:items-center">
            <p className="text-xs text-muted-foreground" suppressHydrationWarning>
              <span className="font-medium text-foreground">{recurrenceLabel(rule)}</span>
              {firstDay &&
                ` · ilk: ${formatDate(dateToIso(firstDay)!, { day: "numeric", month: "short", weekday: "short" })}`}
              {" · sıradaki örnek kendiliğinden açılır"}
            </p>
            <DateInput
              value={until}
              onChange={setUntil}
              min={firstDay || undefined}
              placeholder="Bitiş: hiç"
              className="sm:w-48"
            />
          </div>
        )}
      </div>

      <div>
        <div className="flex items-baseline justify-between gap-3">
          <Label className={tried && errors.assignee ? "text-destructive" : undefined}>
            {tried && errors.assignee
              ? "Kime atanacak? En az bir kişi seç"
              : `Atananlar${assignees.length > 1 ? ` · ${assignees.length} kişi, ortak görev` : ""}`}
          </Label>
          {load && <span className="mb-1.5 shrink-0 text-[11px] text-muted-foreground">sağda: açık iş yükü</span>}
        </div>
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
        <PeoplePicker
          people={people}
          value={assignees}
          onChange={setAssignees}
          multiple
          aside={load ? (id) => <LoadMeter load={load[id]} /> : undefined}
        />
        {load && <BusyHint load={load} people={people} lead={assignees[0]} />}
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

/** Sorumlu çok yüklüyse sessiz bir not: en hafif kişiyi de söyler (karar yine atayanın) */
function BusyHint({ load, people, lead }: { load: Record<string, Load>; people: Pick<User, "id" | "name">[]; lead?: string }) {
  const l = lead ? load[lead] : undefined;
  if (!lead || !l || l.open < 4) return null;
  const first = (id: string) => people.find((p) => p.id === id)?.name.split(" ")[0] ?? "";
  const lightest = people
    .filter((p) => p.id !== lead)
    .map((p) => ({ id: p.id, open: load[p.id]?.open ?? 0 }))
    .sort((a, b) => a.open - b.open)[0];
  return (
    <p className="mt-2 text-xs text-muted-foreground">
      <span className="font-medium text-foreground">{first(lead)}</span> şu an {l.open} açık işle uğraşıyor
      {l.overdue > 0 && <> ({l.overdue} gecikmiş)</>}.
      {lightest && lightest.open < l.open - 2 && (
        <>
          {" "}En hafifi <span className="font-medium text-foreground">{first(lightest.id)}</span>, {lightest.open} işle.
        </>
      )}
    </p>
  );
}
