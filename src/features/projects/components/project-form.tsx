"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { projectBg } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { dateToIso, DateInput, Label, PeoplePicker, Segmented, TextArea, TextInput } from "@/components/ui/form-bits";
import { cn } from "@/lib/utils";
import type { Project, ProjectStatus, User } from "@/server/types";
import { STATUS } from "./project-card";

export type ProjectDraft = Pick<
  Project,
  "name" | "client" | "description" | "color" | "status" | "startDate" | "dueDate" | "memberIds"
>;

const COLORS = [1, 2, 3, 4, 5] as const;
const STATUSES: ProjectStatus[] = ["PLANNING", "ACTIVE", "ON_HOLD"];

/** Yeni proje formu */
export function ProjectForm({
  people,
  today,
  onSubmit,
  onCancel,
}: {
  people: Pick<User, "id" | "name" | "title">[];
  /** "YYYY-MM-DD" — varsayılan başlangıç */
  today: string;
  onSubmit: (d: ProjectDraft) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [client, setClient] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState<Project["color"]>(1);
  const [status, setStatus] = useState<ProjectStatus>("ACTIVE");
  const [start, setStart] = useState(today);
  const [due, setDue] = useState("");
  const [members, setMembers] = useState<string[]>([]);
  const [tried, setTried] = useState(false);

  const errors = {
    name: !name.trim(),
    due: !due || due < start,
    members: members.length === 0,
  };
  const invalid = Object.values(errors).some(Boolean);
  const bad = (k: keyof typeof errors) => tried && errors[k];

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (invalid) return;
        onSubmit({
          name: name.trim(),
          client: client.trim() || "İç proje",
          description: description.trim(),
          color,
          status,
          startDate: dateToIso(start)!,
          dueDate: dateToIso(due)!,
          memberIds: members,
        });
      }}
      className="space-y-4 px-5 pb-6"
    >
      {/* Canlı önizleme şeridi */}
      <div className="relative flex items-center gap-3 overflow-hidden rounded-2xl border border-border bg-muted/40 p-3">
        <div
          className={cn(
            "pointer-events-none absolute -top-10 -right-10 size-32 rounded-full opacity-25 blur-2xl",
            projectBg[color],
          )}
        />
        <span
          className={cn(
            "grid size-11 shrink-0 place-items-center rounded-xl font-display text-lg font-semibold text-white",
            projectBg[color],
          )}
        >
          {(name.trim()[0] ?? "P").toLocaleUpperCase("tr")}
        </span>
        <div className="relative min-w-0">
          <p className="truncate font-display font-semibold tracking-tight">{name.trim() || "Yeni proje"}</p>
          <p className="truncate text-xs text-muted-foreground">
            {client.trim() || "Müşteri"} · {STATUS[status].label}
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label className={bad("name") ? "text-destructive" : undefined}>Proje adı</Label>
          <TextInput
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ör. Kasa Pro v4"
            className={bad("name") ? "border-destructive" : undefined}
          />
        </div>
        <div>
          <Label>Müşteri</Label>
          <TextInput value={client} onChange={(e) => setClient(e.target.value)} placeholder="Ör. Bayi ağı" />
        </div>
      </div>

      <div>
        <Label>Açıklama</Label>
        <TextArea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Projenin amacı, kapsamı…"
          rows={2}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-[auto_1fr]">
        <div>
          <Label>Renk</Label>
          <div className="flex h-11 items-center gap-2">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                aria-label={`Renk ${c}`}
                aria-pressed={color === c}
                className={cn(
                  "grid size-8 place-items-center rounded-full text-white transition-transform hover:scale-110",
                  projectBg[c],
                  color === c && "ring-2 ring-foreground/70 ring-offset-2 ring-offset-card",
                )}
              >
                {color === c && <Check className="size-4" strokeWidth={3} />}
              </button>
            ))}
          </div>
        </div>
        <div>
          <Label>Durum</Label>
          <Segmented
            value={status}
            onChange={setStatus}
            options={STATUSES.map((s) => ({ value: s, label: STATUS[s].label }))}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label>Başlangıç</Label>
          <DateInput value={start} onChange={setStart} />
        </div>
        <div>
          <Label className={bad("due") ? "text-destructive" : undefined}>
            {bad("due") ? "Bitiş, başlangıçtan sonra olmalı" : "Bitiş"}
          </Label>
          <DateInput value={due} onChange={setDue} className={bad("due") ? "border-destructive" : undefined} />
        </div>
      </div>

      <div>
        <Label className={bad("members") ? "text-destructive" : undefined}>
          {bad("members") ? "En az bir kişi seç" : `Ekip${members.length ? ` · ${members.length} kişi` : ""}`}
        </Label>
        <PeoplePicker people={people} value={members} onChange={setMembers} multiple />
      </div>

      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Vazgeç
        </Button>
        <Button type="submit">Projeyi oluştur</Button>
      </div>
    </form>
  );
}
