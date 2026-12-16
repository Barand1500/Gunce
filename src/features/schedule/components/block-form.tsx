"use client";

import { AlertTriangle, Check, Link2, Trash2 } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Sheet } from "@/components/ui/sheet";
import { TimeSelect } from "@/components/ui/time-select";
import { clockHours, firstName } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ScheduleBlock, ScheduleKind, Task, User } from "@/server/types";
import type { WorkHours } from "@/stores/settings";
import { KINDS } from "../kinds";
import { hhmm, hoursOf } from "../time";

export type BlockDraft = {
  /** Düzenlenen blok (yoksa yeni) */
  id?: string;
  userIds: string[];
  kind: ScheduleKind;
  title: string;
  start: string;
  end: string;
  projectId?: string;
  taskId?: string;
  /** Bloğu başkası (patron/müdür) eklediyse onun kimliği */
  addedBy?: string;
};

type Props = {
  draft: BlockDraft | null;
  onClose: () => void;
  onSave: (d: BlockDraft) => void;
  onDelete?: (id: string) => void;
  users: User[];
  tasks: Task[];
  blocks: ScheduleBlock[];
  work: WorkHours;
  /** Patron / şube müdürü: başkasına ve birden çok kişiye blok ekleyebilir */
  manager: boolean;
  /** Rehberden ad ("kim ekledi" için) */
  nameOf?: (id: string) => string;
  viewerId?: string;
};

/** Çizelge bloğu ekleme/düzenleme penceresi. */
export function BlockForm(props: Props) {
  return (
    <Sheet open={!!props.draft} onClose={props.onClose} title={props.draft?.id ? "Planı düzenle" : "Gününü planla"}>
      {props.draft && (
        <Body key={props.draft.id ?? props.draft.userIds.join() + props.draft.start} {...props} draft={props.draft} />
      )}
    </Sheet>
  );
}

function Body({
  draft,
  onClose,
  onSave,
  onDelete,
  users,
  tasks,
  blocks,
  work,
  manager,
  nameOf,
  viewerId,
}: Props & { draft: BlockDraft }) {
  const [d, setD] = useState<BlockDraft>(draft);
  const [confirmDel, setConfirmDel] = useState(false);
  const set = (p: Partial<BlockDraft>) => setD((x) => ({ ...x, ...p }));
  const multi = manager && d.kind === "MEETING";

  const togglePerson = (id: string) => {
    if (!multi) return set({ userIds: [id] });
    const on = d.userIds.includes(id);
    if (on && d.userIds.length === 1) return;
    set({ userIds: on ? d.userIds.filter((x) => x !== id) : [...d.userIds, id] });
  };

  const owner = d.userIds[0];
  const theirTasks = tasks.filter(
    (t) => t.status !== "DONE" && (t.assigneeId === owner || t.assigneeIds?.includes(owner)),
  );

  // Çakışma: seçili kişilerin aynı saatteki diğer blokları
  const s = hoursOf(d.start);
  const e = hoursOf(d.end);
  const clashes = blocks.filter(
    (b) => b.id !== d.id && d.userIds.includes(b.userId) && clockHours(b.start) < e && clockHours(b.end) > s,
  );
  const valid = d.title.trim().length > 0 && e > s && d.userIds.length > 0;
  const endMin = hhmm(Math.min(hoursOf(work.end), s + 0.25));

  return (
    <form
      className="space-y-5 px-5 pb-6"
      onSubmit={(ev) => {
        ev.preventDefault();
        if (valid) onSave({ ...d, title: d.title.trim() });
      }}
    >
      {/* Kişi(ler) */}
      {manager && !d.id && (
        <div>
          <p className="mb-2 flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>{multi ? "Katılımcılar" : "Kimin günü"}</span>
            {multi && <span className="font-normal">{d.userIds.length} kişi</span>}
          </p>
          <div className="-mx-1 flex scrollbar-none gap-2 overflow-x-auto px-1 py-1">
            {users.map((u) => {
              const on = d.userIds.includes(u.id);
              return (
                <button
                  key={u.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => togglePerson(u.id)}
                  className="flex shrink-0 flex-col items-center gap-1"
                >
                  <span
                    className={cn(
                      "relative rounded-full p-0.5 transition-all",
                      on ? "ring-2 ring-primary" : "opacity-55 hover:opacity-90",
                    )}
                  >
                    <Avatar name={u.name} size="md" />
                    {on && multi && (
                      <span className="absolute -right-0.5 -bottom-0.5 grid size-4 place-items-center rounded-full bg-primary text-primary-foreground ring-2 ring-card">
                        <Check className="size-2.5" strokeWidth={3} />
                      </span>
                    )}
                  </span>
                  <span className={cn("text-[11px]", on ? "font-semibold" : "text-muted-foreground")}>
                    {firstName(u.name)}
                  </span>
                </button>
              );
            })}
          </div>
          {!multi && (
            <p className="mt-1 text-[11px] text-muted-foreground">Toplantı seçersen birden çok kişi ekleyebilirsin.</p>
          )}
        </div>
      )}

      {/* Başkasının eklediği plan: kim bıraktı */}
      {d.id && d.addedBy && d.addedBy !== owner && nameOf && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Avatar name={nameOf(d.addedBy)} size="xs" />
          <span>
            Bu planı <span className="font-medium text-foreground">{nameOf(d.addedBy)}</span>{" "}
            {owner === viewerId ? "senin için ekledi." : "ekledi."}
          </span>
        </p>
      )}

      {/* Tür */}
      <div>
        <p className="mb-2 text-xs font-medium text-muted-foreground">Tür</p>
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(KINDS) as ScheduleKind[]).map((k) => {
            const on = d.kind === k;
            const Icon = KINDS[k].icon;
            return (
              <button
                key={k}
                type="button"
                aria-pressed={on}
                onClick={() =>
                  set({ kind: k, userIds: k === "MEETING" || !manager ? d.userIds : d.userIds.slice(0, 1) })
                }
                className={cn(
                  "flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors",
                  on
                    ? cn("border-transparent", KINDS[k].block, KINDS[k].text)
                    : "border-border bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="size-3.5" /> {KINDS[k].label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Göreve bağla */}
      {theirTasks.length > 0 && (
        <div>
          <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Link2 className="size-3.5" /> Göreve bağla <span className="font-normal">(isteğe bağlı)</span>
          </p>
          <Select
            label="Göreve bağla"
            value={d.taskId ?? ""}
            onChange={(id) => {
              const t = theirTasks.find((x) => x.id === id);
              set(t ? { taskId: t.id, title: t.title, projectId: t.projectId } : { taskId: undefined });
            }}
            options={[{ value: "", label: "Bağlama" }, ...theirTasks.map((t) => ({ value: t.id, label: t.title }))]}
          />
        </div>
      )}

      {/* Başlık */}
      <label className="block">
        <span className="mb-2 block text-xs font-medium text-muted-foreground">Başlık</span>
        <input
          value={d.title}
          onChange={(ev) => set({ title: ev.target.value })}
          placeholder={d.kind === "MEETING" ? "Ör. Sprint planlama" : "Ne yapacaksın?"}
          maxLength={80}
          autoFocus={!d.id}
          className="h-11 w-full rounded-xl border border-input bg-card px-3.5 text-sm transition-colors outline-none placeholder:text-muted-foreground/70 focus:border-primary/60 focus:ring-4 focus:ring-primary/10"
        />
      </label>

      {/* Saat */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <p className="mb-2 text-xs font-medium text-muted-foreground">Başlangıç</p>
          <TimeSelect
            label="Başlangıç"
            value={d.start}
            step={15}
            min={work.start}
            max={hhmm(hoursOf(work.end) - 0.25)}
            onChange={(v) => {
              const dur = Math.max(0.25, e - s);
              set({ start: v, end: hhmm(Math.min(hoursOf(work.end), hoursOf(v) + dur)) });
            }}
          />
        </div>
        <div>
          <p className="mb-2 text-xs font-medium text-muted-foreground">Bitiş</p>
          <TimeSelect
            label="Bitiş"
            value={d.end}
            step={15}
            min={endMin}
            max={work.end}
            from={d.start}
            onChange={(v) => set({ end: v })}
          />
        </div>
      </div>

      {clashes.length > 0 && (
        <p className="flex items-start gap-2 rounded-xl bg-warning/10 px-3 py-2.5 text-xs text-warning">
          <AlertTriangle className="mt-px size-3.5 shrink-0" />
          <span>
            Bu saatte {clashes.length === 1 ? "başka bir plan" : `${clashes.length} plan`} var:{" "}
            {clashes
              .slice(0, 3)
              .map(
                (b) => `${multi ? firstName(users.find((u) => u.id === b.userId)?.name ?? "") + " · " : ""}${b.title}`,
              )
              .join(", ")}
            . Yine de kaydedebilirsin.
          </span>
        </p>
      )}

      <div className="flex items-center gap-2 border-t border-border pt-4">
        {d.id && onDelete && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => (confirmDel ? onDelete(d.id!) : setConfirmDel(true))}
            className={cn(
              "mr-auto",
              confirmDel && "bg-destructive/10 text-destructive hover:bg-destructive/15 hover:text-destructive",
            )}
          >
            <Trash2 className="size-4" /> {confirmDel ? "Evet, sil" : "Sil"}
          </Button>
        )}
        <Button type="button" variant="ghost" size="sm" onClick={onClose} className={cn(!d.id && "ml-auto")}>
          Vazgeç
        </Button>
        <Button type="submit" size="sm" disabled={!valid} className="disabled:opacity-50">
          {d.id ? "Kaydet" : multi && d.userIds.length > 1 ? `${d.userIds.length} kişiye ekle` : "Plana ekle"}
        </Button>
      </div>
    </form>
  );
}
