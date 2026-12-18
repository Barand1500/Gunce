"use client";

import { Check, Search, Users } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { ColorDot } from "@/components/ui/badge";
import { Select } from "@/components/ui/select";
import { Sheet } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { taskAssignees } from "@/features/tasks/assignees";
import { LoadMeter } from "@/features/tasks/components/load-meter";
import { dative, firstName, formatDate, genitive } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { MemberData } from "@/server/repo";
import type { Project, Task, User } from "@/server/types";
import type { HandOverPlan } from "@/stores/workspace";

export type Heir = NonNullable<MemberData["handover"]>[number];

/** Ortak görevde "kimseyi ekleme, diğer atananlarla sürsün" */
const KEEP = "__keep";
/** Kişi listesi bu kadarı geçerse arama çıkar; ilk bu kadar kişi gösterilir */
const SHOWN = 5;
/** Görev listesi önce bu kadar satır gösterir */
const FIRST_TASKS = 6;

/**
 * Ekipten çıkarma: kişi çıkmadan önce açık görevleri ve süren projeleri sahipsiz kalmasın diye devredilir.
 * Bir devralan seçilir (aynı şubeden, işi en az olan önerilir); istenirse görev görev başkasına verilir.
 * Ortak görevler varsayılan olarak diğer atananlarla sürer. Raporlar ve geçmiş silinmez.
 */
export function HandoverSheet({
  open,
  onClose,
  user,
  heirs,
  tasks,
  projects,
  now,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  user: User;
  heirs: Heir[];
  /** Kişinin açık görevleri */
  tasks: Task[];
  /** Kişinin üyesi olduğu, bitmemiş projeler */
  projects: Project[];
  now: string;
  onConfirm: (plan: HandOverPlan, summary: { details: string[]; toast: string }) => void;
}) {
  const first = firstName(user.name);

  // Aynı şube önce, sonra işi az olan; patron öneri olmaz ama seçilebilir
  const sorted = [...heirs].sort(
    (a, b) =>
      Number(b.branchId === user.branchId) - Number(a.branchId === user.branchId) ||
      Number(a.role === "OWNER") - Number(b.role === "OWNER") ||
      a.load.open - b.load.open ||
      a.name.localeCompare(b.name, "tr"),
  );
  const suggested = sorted.find((h) => h.role !== "OWNER") ?? sorted[0];

  const [heirId, setHeirId] = useState(suggested?.id ?? "");
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [join, setJoin] = useState(true);
  const [query, setQuery] = useState("");
  const [allTasks, setAllTasks] = useState(false);

  const heir = heirs.find((h) => h.id === heirId);
  const nameOf = (id: string) => heirs.find((h) => h.id === id)?.name ?? "";

  // Görev başına hedef: elle seçilen, yoksa ortak görevde "diğerleriyle sürsün", değilse devralan
  const target = (t: Task) => {
    const others = taskAssignees(t).filter((x) => x !== user.id);
    return overrides[t.id] ?? (others.length ? KEEP : heirId);
  };

  const plan: HandOverPlan = (() => {
    const ts = tasks.map((t) => {
      const to = target(t);
      const ids = taskAssignees(t);
      const next = to === KEEP ? ids.filter((x) => x !== user.id) : ids.map((x) => (x === user.id ? to : x));
      return { id: t.id, assigneeIds: [...new Set(next)] };
    });
    const ps = projects.map((p) => ({
      id: p.id,
      memberIds: [
        ...new Set(
          join && heirId
            ? p.memberIds.map((x) => (x === user.id ? heirId : x))
            : p.memberIds.filter((x) => x !== user.id),
        ),
      ],
    }));
    return { tasks: ts, projects: ps };
  })();

  // Kime kaç yeni iş gidiyor (zaten atanmış olduğu ortak görev sayılmaz)
  const incoming = (() => {
    const out: Record<string, number> = {};
    for (const t of tasks) {
      const to = target(t);
      if (to !== KEEP && !taskAssignees(t).includes(to)) out[to] = (out[to] ?? 0) + 1;
    }
    return out;
  })();

  const q = query.trim().toLocaleLowerCase("tr");
  const matches = q
    ? sorted.filter((h) => `${h.name} ${h.title} ${h.branch}`.toLocaleLowerCase("tr").includes(q))
    : sorted;
  let visible = matches.slice(0, SHOWN);
  // Seçili kişi aramadan sonra da listede kalsın
  if (heir && !q && !visible.some((h) => h.id === heir.id)) visible = [heir, ...visible.slice(0, SHOWN - 1)];
  const manyBranches = new Set(heirs.map((h) => h.branchId)).size > 1;

  const shownTasks = allTasks ? tasks : tasks.slice(0, FIRST_TASKS);
  const nothing = tasks.length === 0 && projects.length === 0;
  const needsHeir = tasks.some((t) => target(t) !== KEEP) || (projects.length > 0 && join);

  const confirm = () => {
    const details: string[] = [];
    for (const [id, n] of Object.entries(incoming)) details.push(`${n} görev ${dative(nameOf(id))} devredildi`);
    const kept = tasks.filter((t) => target(t) === KEEP).length;
    if (kept) details.push(`${kept} ortak görev diğer atananlarla sürüyor`);
    if (projects.length)
      details.push(
        join && heir
          ? `${projects.length} projede yerini ${firstName(heir.name)} aldı`
          : `${projects.length} projenin ekibinden çıkarıldı`,
      );
    const moved = Object.values(incoming).reduce((a, b) => a + b, 0);
    const toast =
      moved === 0
        ? `${user.name} ekipten çıkarıldı`
        : Object.keys(incoming).length === 1
          ? `${first} ekipten çıkarıldı · ${moved} görev ${dative(firstName(nameOf(Object.keys(incoming)[0])))} geçti`
          : `${first} ekipten çıkarıldı · ${moved} görev devredildi`;
    onConfirm(plan, { details, toast });
  };

  return (
    <Sheet open={open} onClose={onClose} title="Ekipten çıkar">
      <div className="space-y-5 px-5 pb-5">
        <div className="flex items-center gap-3">
          <Avatar name={user.name} avatar={user.avatar} />
          <div className="min-w-0">
            <p className="truncate font-medium">{user.name}</p>
            <p className="text-sm text-muted-foreground">
              {nothing
                ? "Üzerinde açık iş yok."
                : [tasks.length && `${tasks.length} açık görev`, projects.length && `${projects.length} süren proje`]
                    .filter(Boolean)
                    .join(" · ")}
            </p>
          </div>
        </div>

        {nothing ? (
          <p className="text-sm text-muted-foreground">
            Devredilecek bir şey yok. {first} ekipten çıkınca raporları, Günce izi ve işlem geçmişi yerinde kalır.
          </p>
        ) : (
          <>
            {needsHeir && (
              <section className="space-y-2.5">
                <div className="flex items-end justify-between gap-3">
                  <h3 className="font-display text-base font-semibold tracking-tight">İşleri kim devralsın?</h3>
                  {heirs.length > SHOWN && (
                    <label className="relative block w-40 sm:w-48">
                      <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                      <input
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Kişi ara"
                        aria-label="Devralacak kişiyi ara"
                        className="h-8 w-full rounded-lg border border-border bg-transparent pr-2 pl-8 text-sm outline-none placeholder:text-muted-foreground focus:border-primary/50"
                      />
                    </label>
                  )}
                </div>
                <div role="radiogroup" aria-label="Devralacak kişi" className="-mx-2 space-y-0.5">
                  {visible.map((h) => {
                    const on = h.id === heirId;
                    const plus = incoming[h.id] ?? 0;
                    return (
                      <button
                        key={h.id}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => setHeirId(h.id)}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors",
                          on ? "bg-primary/10" : "hover:bg-muted",
                        )}
                      >
                        <Avatar name={h.name} avatar={h.avatar} size="sm" />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-2">
                            <span className={cn("truncate text-sm font-medium", on && "text-primary")}>{h.name}</span>
                            {h.id === suggested?.id && (
                              <span className="shrink-0 text-[11px] font-medium text-primary">Önerilen</span>
                            )}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {h.title}
                            {manyBranches && h.branch ? ` · ${h.branch}` : ""}
                          </span>
                        </span>
                        {plus > 0 && (
                          <span className="shrink-0 text-[11px] font-medium text-primary tabular-nums">+{plus}</span>
                        )}
                        <LoadMeter load={{ open: h.load.open + plus, overdue: h.load.overdue }} />
                        <span
                          aria-hidden
                          className={cn(
                            "grid size-5 shrink-0 place-items-center rounded-full border transition-colors",
                            on ? "border-primary bg-primary text-primary-foreground" : "border-border",
                          )}
                        >
                          {on && <Check className="size-3" strokeWidth={3} />}
                        </span>
                      </button>
                    );
                  })}
                  {visible.length === 0 && (
                    <p className="px-2 py-3 text-sm text-muted-foreground">“{query}” ile eşleşen kimse yok.</p>
                  )}
                </div>
              </section>
            )}

            {tasks.length > 0 && (
              <section className="space-y-2 border-t border-border/70 pt-4">
                <h3 className="font-display text-base font-semibold tracking-tight">
                  Açık görevleri <span className="text-muted-foreground">· {tasks.length}</span>
                </h3>
                <p className="text-xs text-muted-foreground">
                  Hepsi seçtiğin kişiye gider; istersen tek tek başkasına ver. Ortak görevler diğer atananlarla sürer.
                </p>
                <ul className="divide-y divide-border/60">
                  {shownTasks.map((t) => {
                    const project = projects.find((p) => p.id === t.projectId);
                    const others = taskAssignees(t).filter((x) => x !== user.id);
                    const late = !!t.dueDate && Date.parse(t.dueDate) < Date.parse(now);
                    return (
                      <li key={t.id} className="flex items-center gap-3 py-2.5">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm">{t.title}</p>
                          <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                            {project && <ColorDot color={project.color} custom={project.customColor} />}
                            {project?.name}
                            {t.dueDate && (
                              <span className={cn(late && "text-destructive")}>
                                {project ? " · " : ""}
                                {late ? "Gecikti, " : ""}
                                {formatDate(t.dueDate)}
                              </span>
                            )}
                            {others.length > 0 && (
                              <span className="inline-flex items-center gap-1">
                                {" · "}
                                <Users className="size-3" /> Ortak
                              </span>
                            )}
                          </p>
                        </div>
                        <Select
                          value={target(t)}
                          onChange={(v) => setOverrides((o) => ({ ...o, [t.id]: v }))}
                          label={`${t.title} kime gitsin`}
                          size="sm"
                          className="w-36 shrink-0 sm:w-44"
                          options={[
                            ...(others.length ? [{ value: KEEP, label: "Ortaklarla sürsün" }] : []),
                            ...sorted.map((h) => ({ value: h.id, label: h.name })),
                          ]}
                        />
                      </li>
                    );
                  })}
                </ul>
                {tasks.length > FIRST_TASKS && (
                  <button
                    type="button"
                    onClick={() => setAllTasks((v) => !v)}
                    className="text-sm font-medium text-primary hover:underline"
                  >
                    {allTasks ? "Daha az göster" : `${tasks.length - FIRST_TASKS} görev daha`}
                  </button>
                )}
              </section>
            )}

            {projects.length > 0 && (
              <section className="space-y-2.5 border-t border-border/70 pt-4">
                <h3 className="font-display text-base font-semibold tracking-tight">
                  Projeleri <span className="text-muted-foreground">· {projects.length}</span>
                </h3>
                <p className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
                  {projects.map((p) => (
                    <span key={p.id} className="inline-flex items-center gap-1.5">
                      <ColorDot color={p.color} custom={p.customColor} /> {p.name}
                    </span>
                  ))}
                </p>
                <div className="flex items-center justify-between gap-4">
                  <p className="text-sm text-muted-foreground">
                    {heir
                      ? `${firstName(heir.name)} bu projelerde ${genitive(first)} yerini alsın`
                      : "Projelerde yerini devralan alsın"}
                  </p>
                  <Switch checked={join} onChange={setJoin} label="Projelerde yerini devralan alsın" />
                </div>
              </section>
            )}

            <p className="text-xs text-muted-foreground">
              Raporları, Günce izi ve işlem geçmişi silinmez. Çıkardıktan sonra birkaç saniye içinde geri alabilirsin.
            </p>
          </>
        )}
      </div>

      <div className="sticky bottom-0 flex items-center justify-end gap-2 border-t border-border/70 bg-card px-5 py-3">
        <button
          type="button"
          onClick={onClose}
          className="h-10 rounded-lg px-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          Vazgeç
        </button>
        <button
          type="button"
          onClick={confirm}
          disabled={needsHeir && !heir}
          className="h-10 rounded-lg bg-destructive px-4 text-sm font-medium text-destructive-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {nothing ? "Ekipten çıkar" : "Devret ve çıkar"}
        </button>
      </div>
    </Sheet>
  );
}
