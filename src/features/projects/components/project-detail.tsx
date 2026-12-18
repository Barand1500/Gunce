"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ArrowRight, CalendarDays, TriangleAlert, Check, ChevronDown, Pencil, Plus, RotateCcw, Users, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Confetti } from "@/components/motion/confetti";
import { Avatar, AvatarStack } from "@/components/ui/avatar";
import { Badge, projectVars } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Sheet } from "@/components/ui/sheet";
import { formatDate, relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ProjectData } from "@/server/repo";
import type { Milestone, Task, TaskStatus } from "@/server/types";
import {
  useMergedProject,
  useMergedTasks,
  useMergedUsers,
  useWorkspace,
  useWorkspaceHydrated,
} from "@/stores/workspace";
import { ease } from "@/theme/motion";
import { taskAssignees } from "@/features/tasks/assignees";
import { TASK_COLUMNS } from "@/features/tasks/constants";
import { TaskForm, type TaskDraft } from "@/features/tasks/components/task-form";
import { AuditMini } from "@/features/audit/components/audit-mini";
import { GuniEmpty } from "@/features/guni/empty";
import { Mascot } from "@/features/tour/mascot";
import { useShell } from "@/components/shell/shell-context";
import { milestonesFromTemplate, projectHealth, projectProgress, stageRisk, type MilestoneProgress } from "../progress";
import { DecisionLog } from "@/features/decisions/components/decision-log";
import { GoalTag } from "@/features/goals/components/goal-tag";
import { MilestoneEditor, MilestoneTemplates } from "./milestone-editor";
import { MilestoneTimeline } from "./milestone-timeline";
import { ProgressExplain } from "./progress-explain";
import { daysLeft, HealthTag, STATUS } from "./project-card";

export function ProjectDetail({ data }: { data: ProjectData }) {
  const { now } = data;
  const shell = useShell();
  const { viewer } = shell;
  const hydrated = useWorkspaceHydrated();
  const updateProject = useWorkspace((s) => s.updateProject);
  const moveTask = useWorkspace((s) => s.moveTask);
  const addTask = useWorkspace((s) => s.addTask);
  const toast = useWorkspace((s) => s.toast);

  // İstemcide eklenen/düzenlenen proje, görev ve kişiler de dahil
  const p = useMergedProject(data.project);
  const users = useMergedUsers(data.users, (u) => u);
  const tasks = useMergedTasks(data.tasks).filter((t) => t.projectId === p.id);
  const pr = projectProgress(p, tasks, now);
  const health = projectHealth(p, pr, now);
  const risk = p.status === "ACTIVE" ? stageRisk(pr, now) : null;
  const members = p.memberIds.map((id) => users.find((u) => u.id === id)).filter((u) => !!u);
  const left = daysLeft(p.dueDate, now);
  const delivered = p.status === "DONE";
  // Aşama yönetimi sunucuda hesaplanan yetkiyle; teslim edilen projede ve bakış modunda salt okunur
  const canManage = data.canManage && !delivered && !shell.impersonator;
  const canTick = (t: Task) => !delivered && !shell.impersonator && (canManage || taskAssignees(t).includes(viewer.id));

  const [editing, setEditing] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const selected = p.milestones.some((m) => m.id === picked) ? picked : null;
  const [adding, setAdding] = useState<{ milestoneId?: string } | null>(null);

  /* ─── Tatlı anlar: aşama mührü ve %100 kutlaması (yalnızca bu oturumdaki değişikliklerde) ─── */
  const [stamped, setStamped] = useState<string[]>([]);
  const [celebrate, setCelebrate] = useState<number | null>(null);
  const seen = useRef<{ done: Set<string>; percent: number | null } | null>(null);
  const doneKey = pr.milestones
    .filter((m) => m.completed)
    .map((m) => m.milestone.id)
    .join(",");
  useEffect(() => {
    if (!hydrated) return; // tarayıcıdaki kayıtlar okunmadan karşılaştırma yapma (açılışta yanlış kutlama olmasın)
    const done = new Set(doneKey.split(",").filter(Boolean));
    const prev = seen.current;
    seen.current = { done, percent: pr.percent };
    if (!prev) return;
    const fresh = pr.milestones.filter((m) => done.has(m.milestone.id) && !prev.done.has(m.milestone.id));
    if (fresh.length) {
      setStamped((s) => [...s, ...fresh.map((m) => m.milestone.id)]);
      // Elle tamamlananın bildirimi zaten düğmeden geliyor
      const auto = fresh.filter((m) => m.how === "auto");
      if (auto.length) toast(`“${auto[0].milestone.title}” aşaması tamamlandı`);
    }
    if (pr.percent === 100 && prev.percent !== 100 && !delivered) {
      const key = `gunce:proje-100:${p.id}`;
      if (!localStorage.getItem(key)) {
        localStorage.setItem(key, "1");
        setCelebrate((c) => (c ?? 0) + 1);
      }
    }
    // pr her çizimde yeniden hesaplanır; değişimi doneKey ve yüzde belirler
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, doneKey, pr.percent]);

  /* ─── Aşama işlemleri ─── */
  const saveMilestones = (next: Milestone[], details?: string[]) => updateProject(p.id, { milestones: next }, details);
  const undoable = (before: Milestone[]) => ({ label: "Geri al", run: () => saveMilestones(before, ["Geri alındı"]) });

  const toggleMilestone = (id: string) => {
    const mp = pr.milestones.find((m) => m.milestone.id === id);
    if (!mp) return;
    const before = p.milestones;
    const at = new Date().toISOString();
    const title = mp.milestone.title;
    saveMilestones(
      before.map((m) =>
        m.id !== id ? m : mp.completed ? { ...m, doneAt: undefined, reopened: at } : { ...m, doneAt: at },
      ),
      [mp.completed ? `Aşama yeniden açıldı: ${title}` : `Aşama tamamlandı: ${title}`],
    );
    toast(
      mp.completed
        ? `“${title}” yeniden açıldı`
        : `“${title}” tamamlandı${mp.openCount ? ` · ${mp.openCount} görev hâlâ açık` : ""}`,
      mp.completed ? "info" : "success",
      undoable(before),
    );
  };

  const removeMilestone = (id: string) => {
    const before = p.milestones;
    const m = before.find((x) => x.id === id);
    if (!m) return;
    const orphans = tasks.filter((t) => t.milestoneId === id).length;
    saveMilestones(
      before.filter((x) => x.id !== id),
      [`Aşama silindi: ${m.title}`],
    );
    toast(`“${m.title}” silindi${orphans ? ` · ${orphans} görev aşamasız kaldı` : ""}`, "info", undoable(before));
  };

  const applyTemplate = (steps: string[], label: string) => {
    saveMilestones(milestonesFromTemplate(steps, p.startDate, p.dueDate, Date.now()), [`Şablondan aşamalar: ${label}`]);
    toast(`${steps.length} aşama eklendi · ${label}`, "success", undoable([]));
  };

  /* ─── Görev işlemleri ─── */
  const tick = (t: Task) => {
    const prev = t.status;
    const next: TaskStatus = prev === "DONE" ? "TODO" : "DONE";
    moveTask(t.id, next);
    toast(
      next === "DONE" ? `“${t.title}” tamamlandı` : `“${t.title}” yeniden açıldı`,
      next === "DONE" ? "success" : "info",
      {
        label: "Geri al",
        run: () => moveTask(t.id, prev),
      },
    );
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
    setAdding(null);
    toast("Görev eklendi");
  };

  /* ─── Görev grupları: aşama aşama, en sonda aşamasız ─── */
  const ids = new Set(p.milestones.map((m) => m.id));
  type Group = { mp?: MilestoneProgress; list: Task[] };
  const groups = [
    ...pr.milestones.map((mp): Group => ({ mp, list: tasks.filter((t) => t.milestoneId === mp.milestone.id) })),
    { list: tasks.filter((t) => !t.milestoneId || !ids.has(t.milestoneId)) } as Group,
  ].filter((g) =>
    selected ? g.mp?.milestone.id === selected : g.list.length > 0 || (canManage && g.mp && tasks.length > 0),
  );

  return (
    <div className="space-y-5" style={projectVars(p)}>
      <Link
        href="/projeler"
        className="inline-flex items-center gap-1.5 pt-2 text-sm text-muted-foreground transition-colors hover:text-foreground lg:pt-0"
      >
        <ArrowLeft className="size-4" /> Projeler
      </Link>

      {/* Kahraman kart */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: ease.out }}
        className="shadow-soft relative overflow-hidden rounded-3xl border border-border bg-card p-6 lg:p-8"
      >
        <div className="pointer-events-none absolute -top-24 -right-24 size-80 rounded-full bg-(--pc) opacity-20 blur-3xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={STATUS[p.status].tone}>{STATUS[p.status].label}</Badge>
              {health && <HealthTag health={health} className="text-sm" />}
              {p.client && <span className="text-sm text-muted-foreground">{p.client}</span>}
              <GoalTag projectId={p.id} />
            </div>
            <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight lg:text-5xl">{p.name}</h1>
            <p className="mt-3 max-w-2xl text-muted-foreground">{p.description}</p>
            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
              <span className="flex items-center gap-2 text-muted-foreground">
                <CalendarDays className="size-4" />
                <span suppressHydrationWarning>
                  {formatDate(p.startDate)} –{" "}
                  {formatDate(p.dueDate, { day: "numeric", month: "short", year: "numeric" })}
                </span>
              </span>
              <span className={cn("font-medium", !delivered && left <= 10 ? "text-warning" : "text-muted-foreground")}>
                {delivered ? "Teslim edildi" : left >= 0 ? `${left} gün kaldı` : `${-left} gün gecikti`}
              </span>
              {/* Geride ise nedeni açıkça (telefonda üzerine gelme yok) */}
              {health?.kind === "behind" && <span className="text-muted-foreground">{health.reason}</span>}
              <span className="flex items-center gap-2">
                <Users className="size-4 text-muted-foreground" />
                <span className="flex -space-x-2">
                  {members.map((m) => (
                    <Avatar key={m.id} name={m.name} size="xs" className="ring-2 ring-card" />
                  ))}
                </span>
              </span>
            </div>
          </div>
          <div className="relative self-center">
            {celebrate && <Confetti key={celebrate} seed={celebrate} count={40} />}
            <ProgressExplain pr={pr} delivered={delivered} vars={projectVars(p)} />
          </div>
        </div>

        {/* %100: bir kez, küçük bir kutlama */}
        <AnimatePresence>
          {celebrate && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.4, ease: ease.out }}
              className="relative overflow-hidden"
            >
              <div className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl bg-(--pc)/10 py-2 pr-2 pl-3">
                <Mascot mood="cheer" size={44} />
                <p className="min-w-0 flex-1 text-sm">
                  <span className="font-display font-semibold">Tüm görevler bitti!</span>{" "}
                  <span className="text-muted-foreground">Ellerinize sağlık — {p.name} teslime hazır.</span>
                </p>
                {canManage && (
                  <Button
                    size="sm"
                    className="rounded-full"
                    onClick={() => {
                      updateProject(p.id, { status: "DONE" }, ["Durum: Tamamlandı"]);
                      setCelebrate(null);
                      toast(`“${p.name}” teslim edildi`);
                    }}
                  >
                    Teslim edildi yap
                  </Button>
                )}
                <button
                  type="button"
                  onClick={() => setCelebrate(null)}
                  aria-label="Kapat"
                  className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Aşamalar */}
        {(p.milestones.length > 0 || canManage || editing) && (
          <div className="relative mt-7 border-t border-border pt-5">
            <div className="mb-3 flex items-center gap-2">
              <h2 className="font-display text-[1.05rem] font-semibold tracking-tight">Aşamalar</h2>
              {pr.milestones.length > 0 && !editing && (
                <span className="text-xs text-muted-foreground">
                  {pr.milestones.filter((m) => m.completed).length}/{pr.milestones.length} tamamlandı
                </span>
              )}
              <span className="flex-1" />
              {canManage && p.milestones.length > 0 && !editing && (
                <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
                  <Pencil /> Düzenle
                </Button>
              )}
            </div>
            {editing && canManage ? (
              <MilestoneEditor
                milestones={p.milestones}
                progress={pr.milestones}
                projectStart={p.startDate}
                projectDue={p.dueDate}
                onChange={saveMilestones}
                onToggleDone={toggleMilestone}
                onRemove={removeMilestone}
                onDone={() => setEditing(false)}
              />
            ) : p.milestones.length > 0 ? (
              <>
              {risk && (
                <div className="mb-3 flex flex-wrap items-start gap-x-3 gap-y-1 text-sm">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" />
                  <p className="min-w-0 flex-[1_1_16rem]">
                    <span className="font-medium">“{risk.mp.milestone.title}”</span>{" "}
                    <span className="text-muted-foreground">
                      {risk.days < 0
                        ? `aşamasının tarihi ${-risk.days} gün geçti`
                        : risk.days === 0
                          ? "aşamasının tarihi bugün"
                          : `aşamasına ${risk.days} gün kaldı`}
                      , {risk.mp.openCount} görevi hâlâ açık.
                    </span>
                  </p>
                  {selected !== risk.mp.milestone.id && (
                    <button
                      type="button"
                      onClick={() => setPicked(risk.mp.milestone.id)}
                      className="ml-7 flex items-center gap-1 pt-0.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground sm:ml-0"
                    >
                      Açık görevlere bak <ArrowRight className="size-3.5" />
                    </button>
                  )}
                </div>
              )}
              <MilestoneTimeline pr={pr} now={now} stamped={stamped} selected={selected} onSelect={setPicked} />
              </>
            ) : (
              <MilestoneTemplates onPick={applyTemplate} onCustom={() => setEditing(true)} />
            )}
          </div>
        )}
      </motion.div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          {/* Görevler — aşama aşama */}
          <Card>
            <CardHeader
              title={selected ? `Görevler · ${p.milestones.find((m) => m.id === selected)?.title}` : "Görevler"}
              action={
                <div className="flex items-center gap-1">
                  {selected && (
                    <Button size="sm" variant="ghost" onClick={() => setPicked(null)}>
                      <X /> Tümü
                    </Button>
                  )}
                  {canManage && (
                    <Button size="sm" variant="ghost" onClick={() => setAdding({ milestoneId: selected ?? undefined })}>
                      <Plus /> Görev
                    </Button>
                  )}
                  {!selected && !canManage && (
                    <Link href="/gorevler" className="text-xs font-medium text-primary hover:underline">
                      Panoya git
                    </Link>
                  )}
                </div>
              }
            />
            <div className="space-y-6 p-5">
              {!groups.length && (
                <GuniEmpty
                  size="sm"
                  mood="relax"
                  title="Henüz görev yok"
                  text={
                    canManage
                      ? "İlk görevi ekle; halka görevler bittikçe dolar."
                      : "Bu projeye görev eklendiğinde burada aşama aşama görünür."
                  }
                  action={canManage ? { label: "Görev ekle", onClick: () => setAdding({}) } : undefined}
                />
              )}
              {groups.map((g) => (
                <TaskGroup
                  key={g.mp?.milestone.id ?? "loose"}
                  mp={g.mp}
                  list={g.list}
                  users={users}
                  now={now}
                  canManage={canManage}
                  canTick={canTick}
                  onTick={tick}
                  onToggleDone={toggleMilestone}
                  onAdd={() => setAdding({ milestoneId: g.mp?.milestone.id })}
                  focused={!!selected}
                />
              ))}
            </div>
          </Card>

          {/* İşlem geçmişinden: proje ve görevlerindeki son değişiklikler (işlem geçmişi patrona özel) */}
          {viewer.role === "OWNER" && (
            <Card>
              <CardHeader title="Son değişiklikler" />
              <AuditMini ids={[p.id, ...tasks.map((t) => t.id)]} now={now} className="p-5" />
            </Card>
          )}
        </div>

        <div className="space-y-5 self-start lg:col-span-5">
        {/* Karar defteri: sohbetten mühürlenen ya da burada yazılan kararlar */}
        <DecisionLog
          projectId={p.id}
          seeds={data.decisions}
          users={users}
          viewer={viewer}
          now={now}
          canWrite={data.canManage || p.memberIds.includes(viewer.id)}
          canManage={data.canManage}
        />

        {/* Zaman akışı */}
        <Card>
          <CardHeader title="Son aktiviteler" />
          <ol className="relative p-5">
            <span className="absolute top-7 bottom-7 left-[2.05rem] w-px bg-border" />
            {!data.reports.length && (
              <li className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
                Bu projeye bağlı rapor henüz yok.
              </li>
            )}
            {data.reports.map((r, i) => {
              const u = users.find((x) => x.id === r.userId);
              if (!u) return null;
              return (
                <motion.li
                  key={r.id}
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.1 + i * 0.04, ease: ease.out }}
                  className="relative flex gap-4 pb-5 last:pb-0"
                >
                  <Avatar name={u.name} size="sm" className="ring-4 ring-card" />
                  <div className="min-w-0 flex-1 pt-1">
                    <p className="text-sm">
                      <span className="font-medium">{u.name}</span>{" "}
                      <span className="text-xs text-muted-foreground" suppressHydrationWarning>
                        · {relativeTime(r.createdAt, now)}
                      </span>
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">{r.content}</p>
                  </div>
                </motion.li>
              );
            })}
          </ol>
        </Card>
        </div>
      </div>

      <Sheet open={!!adding} onClose={() => setAdding(null)} title="Yeni görev">
        {adding && (
          <TaskForm
            now={now}
            initial={{ projectId: p.id, milestoneId: adding.milestoneId, status: "TODO" }}
            projects={[p]}
            people={members.length ? members : users}
            load={data.load}
            submitLabel="Görevi ekle"
            onCancel={() => setAdding(null)}
            onSubmit={create}
          />
        )}
      </Sheet>
    </div>
  );
}

const STATUS_OF = Object.fromEntries(TASK_COLUMNS.map((c) => [c.id, c])) as Record<
  TaskStatus,
  (typeof TASK_COLUMNS)[number]
>;

function TaskGroup({
  mp,
  list,
  users,
  now,
  canManage,
  canTick,
  onTick,
  onToggleDone,
  onAdd,
  focused,
}: {
  mp?: MilestoneProgress;
  list: Task[];
  users: { id: string; name: string }[];
  now: string;
  canManage: boolean;
  canTick: (t: Task) => boolean;
  onTick: (t: Task) => void;
  onToggleDone: (id: string) => void;
  onAdd: () => void;
  /** Bu aşama seçili (süzülmüş) */
  focused?: boolean;
}) {
  // Önce açık işler, bitenler sonda
  const order: TaskStatus[] = ["IN_PROGRESS", "REVIEW", "TODO", "DONE"];
  const sorted = [...list].sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status));
  const late = mp && !mp.completed && mp.state === "overdue";
  // Tamamlanan aşamanın görevleri kapalı başlar; açık işler öne çıksın
  const [open, setOpen] = useState(!mp?.completed || mp.openCount > 0 || !!focused);

  return (
    <section>
      <div className="mb-1.5 flex items-center gap-2.5">
        {mp ? (
          <span
            className={cn(
              "grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-semibold tabular-nums",
              mp.completed
                ? "bg-(--pc) text-white"
                : late
                  ? "bg-warning/15 text-warning"
                  : mp.state === "current"
                    ? "border-2 border-(--pc) text-(--pc)"
                    : "border-2 border-border text-muted-foreground",
            )}
          >
            {mp.completed ? <Check className="size-3" strokeWidth={3} /> : mp.index + 1}
          </span>
        ) : (
          <span className="size-6 shrink-0 rounded-full border-2 border-dashed border-border" />
        )}
        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            disabled={!sorted.length}
            className="flex max-w-full min-w-0 items-center gap-2 text-left text-sm font-medium disabled:cursor-default"
          >
            <span className="truncate">{mp ? mp.milestone.title : "Aşamasız"}</span>
            {sorted.length > 0 && (
              <span className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
                {mp ? `${mp.done}/${mp.total}` : sorted.length}
              </span>
            )}
            {sorted.length > 0 && (
              <ChevronDown
                className={cn("size-3.5 shrink-0 text-muted-foreground transition-transform", !open && "-rotate-90")}
              />
            )}
          </button>
          {mp && (
            <p className={cn("text-xs", late ? "text-warning" : "text-muted-foreground")} suppressHydrationWarning>
              {mp.completed
                ? `${mp.how === "manual" ? "Elle tamamlandı" : "Tamamlandı"}${mp.completedAt ? ` · ${formatDate(mp.completedAt)}` : ""}`
                : late
                  ? `${Math.max(1, -daysLeft(mp.milestone.dueDate, now))} gün gecikti`
                  : `Hedef ${formatDate(mp.milestone.dueDate)}`}
              {mp.completed && mp.openCount > 0 && (
                <span className="text-warning"> · {mp.openCount} görev hâlâ açık</span>
              )}
            </p>
          )}
        </div>
        {mp && mp.total > 0 && (
          <span className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-muted sm:block">
            <motion.span
              className={cn("block h-full rounded-full", late ? "bg-warning" : "bg-(--pc)")}
              initial={{ width: 0 }}
              animate={{ width: `${mp.percent ?? 0}%` }}
              transition={{ duration: 0.6, ease: ease.out }}
            />
          </span>
        )}
        {canManage && mp && (
          <button
            type="button"
            onClick={() => onToggleDone(mp.milestone.id)}
            title={mp.completed ? "Yeniden aç" : "Tamamlandı say"}
            aria-label={`${mp.milestone.title} — ${mp.completed ? "yeniden aç" : "tamamlandı say"}`}
            className="grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            {mp.completed ? <RotateCcw className="size-4" /> : <Check className="size-4" />}
          </button>
        )}
        {canManage && (
          <button
            type="button"
            onClick={onAdd}
            title="Bu aşamaya görev ekle"
            aria-label={`${mp ? mp.milestone.title : "Aşamasız"} — görev ekle`}
            className="grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <Plus className="size-4" />
          </button>
        )}
      </div>

      {!open ? null : sorted.length === 0 ? (
        <p className="py-2 pl-[2.125rem] text-sm text-muted-foreground">Henüz görev yok.</p>
      ) : (
        <ul className="divide-y divide-border/70 pl-[2.125rem]">
          <AnimatePresence initial={false}>
            {sorted.map((t) => {
              const team = taskAssignees(t)
                .map((id) => users.find((u) => u.id === id))
                .filter((u): u is NonNullable<typeof u> => !!u);
              const st = STATUS_OF[t.status];
              const done = t.status === "DONE";
              const tickable = canTick(t);
              return (
                <motion.li
                  key={t.id}
                  layout="position"
                  transition={{ duration: 0.35, ease: ease.out }}
                  className="flex min-h-11 items-center gap-3 py-1.5"
                >
                  <button
                    type="button"
                    disabled={!tickable}
                    onClick={() => onTick(t)}
                    aria-pressed={done}
                    aria-label={done ? `${t.title} — yeniden aç` : `${t.title} — tamamlandı`}
                    className={cn(
                      "-ml-1.5 grid size-8 shrink-0 place-items-center rounded-full transition-colors",
                      tickable ? "hover:bg-muted" : "cursor-default",
                    )}
                  >
                    <motion.span
                      key={done ? "on" : "off"}
                      initial={done ? { scale: 0.5 } : false}
                      animate={{ scale: 1 }}
                      transition={{ type: "spring", stiffness: 600, damping: 18 }}
                      className={cn(
                        "grid size-[18px] place-items-center rounded-full border-2",
                        done ? "border-transparent bg-(--pc) text-white" : "border-muted-foreground/40",
                      )}
                    >
                      {done && <Check className="size-3" strokeWidth={3.5} />}
                    </motion.span>
                  </button>
                  <span className={cn("min-w-0 flex-1 text-sm", done && "text-muted-foreground line-through")}>
                    {t.title}
                  </span>
                  {(t.status === "IN_PROGRESS" || t.status === "REVIEW") && (
                    <span className="hidden shrink-0 items-center gap-1 text-xs text-muted-foreground sm:flex">
                      <st.icon className={cn("size-3.5", st.iconClass)} />
                      {st.label}
                    </span>
                  )}
                  {team.length === 1 && <Avatar name={team[0].name} size="xs" />}
                  {team.length > 1 && <AvatarStack names={team.map((u) => u.name)} max={3} size="xs" />}
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}
    </section>
  );
}
