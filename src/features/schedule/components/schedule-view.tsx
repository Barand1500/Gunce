"use client";

import { AnimatePresence, motion } from "motion/react";
import { CalendarDays, CalendarOff, MousePointerClick, Plus, ZoomIn, ZoomOut } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useShell } from "@/components/shell/shell-context";
import { Avatar } from "@/components/ui/avatar";
import { ColorDot } from "@/components/ui/badge";
import { Sheet } from "@/components/ui/sheet";
import { useNow } from "@/hooks/use-now";
import { clockHours, firstName, formatDate, formatDuration, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ScheduleData } from "@/server/repo";
import type { ScheduleBlock } from "@/server/types";
import { hoursFor, useSettings } from "@/stores/settings";
import { useMergedTasks, useWorkspace } from "@/stores/workspace";
import { KINDS } from "../kinds";
import { useMergedSchedule, useSchedulePlan } from "../store";
import { hhmm, hoursOf, isoAt, weekdayOf, workSpan, type Span } from "../time";
import { BlockForm, type BlockDraft } from "./block-form";
import { Timeline } from "./timeline";

const HOUR_PX = 64;
const STRIPES =
  "repeating-linear-gradient(135deg, color-mix(in srgb, var(--muted-foreground) 9%, transparent) 0 5px, transparent 5px 11px)";

/** Mobil: seçili kişinin günü, dikey ajanda olarak. Düzenlenebilirse boş saate dokununca plan eklenir. */
function Agenda({
  blocks,
  now,
  data,
  span,
  editable,
  nameOf,
  onSelect,
  onCreate,
}: {
  nameOf: (id: string) => string;
  blocks: ScheduleBlock[];
  now: string;
  data: ScheduleData;
  span: Span;
  editable: boolean;
  onSelect: (b: ScheduleBlock) => void;
  onCreate: (h: number) => void;
}) {
  const { from, to } = span;
  const hours = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const nowH = clockHours(now);
  const y = (h: number) => 14 + (h - from) * HOUR_PX;
  return (
    <div
      className="relative overflow-hidden rounded-2xl border border-border bg-card p-3"
      style={{ height: (to - from) * HOUR_PX + 28 }}
      onClick={(e) => {
        if (!editable || (e.target as HTMLElement).closest("button")) return;
        const r = e.currentTarget.getBoundingClientRect();
        const h = Math.floor((from + (e.clientY - r.top - 14) / HOUR_PX) * 2) / 2;
        onCreate(Math.min(to - 0.5, Math.max(from, h)));
      }}
    >
      {/* Mesai dışı ve öğle bantları */}
      <span
        className="pointer-events-none absolute inset-x-0 top-0"
        style={{ height: y(span.ws), background: STRIPES }}
      />
      <span
        className="pointer-events-none absolute inset-x-0 bottom-0"
        style={{ top: y(span.we), background: STRIPES }}
      />
      {span.le > span.ls && (
        <span
          className="pointer-events-none absolute right-0 left-14 bg-chart-4/[0.07]"
          style={{ top: y(span.ls), height: (span.le - span.ls) * HOUR_PX }}
        />
      )}
      {hours.map((h) => (
        <div key={h} className="pointer-events-none absolute inset-x-3 flex -translate-y-1/2 items-center gap-2" style={{ top: y(h) }}>
          <span className="w-10 font-mono text-[10px] text-muted-foreground">
            {String(h).padStart(2, "0")}:00
          </span>
          <span className="h-px flex-1 bg-border/70" />
        </div>
      ))}
      {blocks.map((b, i) => {
        const s = clockHours(b.start);
        const e = clockHours(b.end);
        const k = KINDS[b.kind];
        const p = data.projects.find((x) => x.id === b.projectId);
        return (
          <motion.button
            key={b.id}
            type="button"
            onClick={() => onSelect(b)}
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: Date.parse(b.end) < Date.parse(now) ? 0.6 : 1, x: 0 }}
            transition={{ delay: i * 0.04 }}
            className={cn("absolute right-3 left-16 overflow-hidden rounded-xl border-l-[3px] px-3 text-left", k.block)}
            style={{ top: y(s) + 2, height: Math.max(26, (e - s) * HOUR_PX - 4) }}
          >
            <p className={cn("truncate pt-1.5 text-xs font-semibold", k.text)}>{b.title}</p>
            {(e - s) * HOUR_PX > 44 && (
              <p className="flex items-center gap-1.5 truncate text-[11px] text-muted-foreground">
                {formatTime(b.start)}–{formatTime(b.end)}
                {b.addedBy && b.addedBy !== b.userId && <span>· {firstName(nameOf(b.addedBy))} ekledi</span>}
                {p && (
                  <>
                    <ColorDot color={p.color} custom={p.customColor} className="size-1.5" /> {p.name}
                  </>
                )}
              </p>
            )}
          </motion.button>
        );
      })}
      {nowH >= from && nowH <= to && (
        <div className="pointer-events-none absolute right-3 left-14 z-10 h-px bg-primary" style={{ top: y(nowH) }}>
          <span className="absolute -top-[3px] -left-1 size-[7px] rounded-full bg-primary" />
        </div>
      )}
    </div>
  );
}

export function ScheduleView({ data }: { data: ScheduleData }) {
  const now = useNow(data.now);
  const { viewer, users: people } = useShell();
  /** Rehberden ad (çalışan satırında yalnızca kendisi var; bloğu ekleyen müdür de bulunsun) */
  const nameOf = (id: string) => people.find((u) => u.id === id)?.name ?? data.users.find((u) => u.id === id)?.name ?? "";
  const baseWork = useSettings((s) => s.work);
  // Bugünün mesaisi: güne özel saat varsa o (ör. Cumartesi 09:00–15:00)
  const todayHours = hoursFor(baseWork, weekdayOf(now));
  const work = todayHours ? { ...baseWork, ...todayHours } : baseWork;
  const span = workSpan(work);
  const toast = useWorkspace((s) => s.toast);
  const plan = useSchedulePlan();
  const all = useMergedSchedule(data.schedule, now);
  const tasks = useMergedTasks(data.tasks);

  const [zoom, setZoom] = useState(110);
  const [person, setPerson] = useState(data.users[0]?.id);
  const [filter, setFilter] = useState<Set<ScheduleBlock["kind"]>>(new Set());
  const [opened, setOpened] = useState<ScheduleBlock | null>(null);
  const [draft, setDraft] = useState<BlockDraft | null>(null);

  // Bugünkü plan tarayıcıda saklanır — hidrasyondan sonra okunur
  useEffect(() => {
    useSchedulePlan.persist.rehydrate();
  }, []);

  const manager = viewer.role === "OWNER" || viewer.role === "MANAGER";
  const canEdit = (userId: string) => manager || userId === viewer.id;
  const workday = work.days.includes(weekdayOf(now));

  const blocks = all.filter((b) => !filter.size || filter.has(b.kind));
  const toggle = (k: ScheduleBlock["kind"]) =>
    setFilter((f) => {
      const n = new Set(f);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });
  const userOf = (id: string) => data.users.find((u) => u.id === id);
  const openedProject = data.projects.find((p) => p.id === opened?.projectId);

  const create = (userId: string, h: number) => {
    // 15 dakikalık dilime yuvarla, mesainin içinde tut
    const s = Math.min(Math.max(Math.ceil(h * 4) / 4, span.ws), span.we - 0.5);
    setDraft({ userIds: [userId], kind: "FOCUS", title: "", start: hhmm(s), end: hhmm(Math.min(span.we, s + 1)) });
  };
  const select = (b: ScheduleBlock) => {
    if (!canEdit(b.userId)) return setOpened(b);
    setDraft({
      id: b.id,
      userIds: [b.userId],
      kind: b.kind,
      title: b.title,
      start: hhmm(clockHours(b.start)),
      end: hhmm(clockHours(b.end)),
      projectId: b.projectId,
      addedBy: b.addedBy,
    });
  };
  const save = (d: BlockDraft) => {
    const patch = {
      kind: d.kind,
      title: d.title,
      start: isoAt(now, hoursOf(d.start)),
      end: isoAt(now, hoursOf(d.end)),
      projectId: d.projectId,
    };
    if (d.id) {
      plan.update(now, d.id, patch);
      toast("Plan güncellendi");
    } else {
      const stamp = Date.now();
      plan.add(
        now,
        // Başkasının gününe eklenen blok "X ekledi" diye işaretlenir
        d.userIds.map((userId, i) => ({
          id: `pl-${stamp}-${i}`,
          userId,
          ...patch,
          ...(userId !== viewer.id ? { addedBy: viewer.id } : {}),
        })),
      );
      toast(
        d.userIds.length > 1
          ? `Toplantı ${d.userIds.length} kişinin çizelgesine eklendi`
          : `${d.start}–${d.end} planlandı`,
      );
    }
    setDraft(null);
  };
  const remove = (id: string) => {
    const b = all.find((x) => x.id === id);
    const wasAdded = plan.added.some((x) => x.id === id);
    plan.remove(now, id);
    setDraft(null);
    if (b) toast("Plan silindi", "info", { label: "Geri al", run: () => plan.restore(now, b, wasAdded) });
  };
  const moved = (b: ScheduleBlock, s: number, e: number) => {
    plan.update(now, b.id, { start: isoAt(now, s), end: isoAt(now, e) });
    toast(`${b.title} · ${hhmm(s)}–${hhmm(e)}`, "info");
  };

  return (
    <div className="space-y-5">
      {/* Araç satırı: gün · tür filtreleri · planla · yakınlaştırma */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center">
          <span className="flex h-9 shrink-0 items-center gap-2 self-start rounded-full bg-foreground px-4 text-xs font-semibold text-background sm:self-auto">
            <CalendarDays className="size-3.5" />
            <span suppressHydrationWarning>
              {formatDate(data.now, { day: "numeric", month: "long", weekday: "long" })}
            </span>
          </span>
          <div className="-mx-4 flex scrollbar-none gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:px-0">
            {(Object.keys(KINDS) as ScheduleBlock["kind"][]).map((k) => {
              const on = !filter.size || filter.has(k);
              return (
                <button
                  key={k}
                  onClick={() => toggle(k)}
                  aria-pressed={filter.has(k)}
                  className={cn(
                    "flex h-9 shrink-0 items-center gap-2 rounded-full border px-3.5 text-xs font-medium transition-all",
                    filter.has(k) ? "border-primary/40 bg-primary/10" : "border-border bg-card",
                    on ? "text-foreground" : "text-muted-foreground opacity-60",
                  )}
                >
                  <span className={cn("size-2 rounded-full", KINDS[k].dot)} />
                  {KINDS[k].label}
                </button>
              );
            })}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {workday && (
            <button
              type="button"
              onClick={() => create(manager ? (person ?? data.users[0].id) : viewer.id, clockHours(now))}
              className="flex h-10 items-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground shadow-[0_8px_20px_-10px_var(--primary)] transition-colors hover:bg-primary-hover"
            >
              <Plus className="size-4" /> Planla
            </button>
          )}
          <div className="shadow-soft hidden items-center gap-3 rounded-full border border-border bg-card px-4 py-2 lg:flex">
            <button
              type="button"
              aria-label="Uzaklaştır"
              onClick={() => setZoom((z) => Math.max(70, z - 20))}
              className="text-muted-foreground hover:text-foreground"
            >
              <ZoomOut className="size-4" />
            </button>
            <input
              type="range"
              min={70}
              max={180}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              aria-label="Yakınlaştır"
              className="h-1.5 w-32 cursor-pointer appearance-none rounded-full bg-muted accent-primary"
            />
            <button
              type="button"
              aria-label="Yakınlaştır"
              onClick={() => setZoom((z) => Math.min(180, z + 20))}
              className="text-muted-foreground hover:text-foreground"
            >
              <ZoomIn className="size-4" />
            </button>
          </div>
        </div>
      </div>

      {!workday ? (
        <div className="grid place-items-center rounded-2xl border border-dashed border-border bg-card/60 px-6 py-16 text-center">
          <span className="grid size-14 place-items-center rounded-2xl bg-muted text-muted-foreground">
            <CalendarOff className="size-6" />
          </span>
          <p className="mt-4 font-display text-xl font-semibold tracking-tight">Bugün çalışma günü değil</p>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            İyi dinlenmeler. Çalışma günleri ve saatleri Ayarlar’dan değiştirilebilir.
          </p>
          {viewer.role === "OWNER" && (
            <Link href="/ayarlar?sekme=mesai" className="mt-4 text-sm font-medium text-primary hover:underline">
              Çalışma saatlerine git
            </Link>
          )}
        </div>
      ) : (
        <>
          {/* İpucu ve lejant */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5 text-foreground/80">
              <MousePointerClick className="size-3.5 text-primary" />
              <span className="hidden lg:inline">
                Boş bir yere tıkla, gününü planla · sürükleyerek taşı, sağ kenarından uzat
              </span>
              <span className="lg:hidden">Boş bir saate dokun, gününü planla</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-3 rounded-[4px] border border-border" style={{ background: STRIPES }} /> Mesai dışı
            </span>
            {span.le > span.ls && (
              <span className="flex items-center gap-1.5">
                <span className="size-3 rounded-[4px] bg-chart-4/20" /> Öğle arası
              </span>
            )}
            <span className="font-mono">
              Mesai {work.start}–{work.end}
            </span>
          </div>

          {/* Masaüstü */}
          <div className="hidden lg:block">
            <Timeline
              users={data.users}
              blocks={blocks}
              projects={data.projects}
              now={now}
              hourWidth={zoom}
              span={span}
              canEdit={canEdit}
              nameOf={nameOf}
              onSelect={select}
              onCreate={create}
              onChange={moved}
            />
          </div>

          {/* Mobil */}
          <div className="space-y-4 lg:hidden">
            <div className="-mx-4 flex scrollbar-none gap-3 overflow-x-auto px-4 py-1">
              {data.users.map((u) => (
                <button
                  key={u.id}
                  onClick={() => setPerson(u.id)}
                  className="flex shrink-0 flex-col items-center gap-1"
                >
                  <span
                    className={cn(
                      "rounded-full p-0.5 transition-all",
                      person === u.id ? "ring-2 ring-primary" : "opacity-60",
                    )}
                  >
                    <Avatar name={u.name} size="lg" />
                  </span>
                  <span className={cn("text-[11px]", person === u.id ? "font-semibold" : "text-muted-foreground")}>
                    {firstName(u.name)}
                  </span>
                </button>
              ))}
            </div>
            <AnimatePresence mode="wait">
              <motion.div
                key={person}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
              >
                <Agenda
                  blocks={blocks.filter((b) => b.userId === person)}
                  now={now}
                  data={data}
                  span={span}
                  editable={!!person && canEdit(person)}
                  nameOf={nameOf}
                  onSelect={select}
                  onCreate={(h) => person && create(person, h)}
                />
              </motion.div>
            </AnimatePresence>
          </div>
        </>
      )}

      <BlockForm
        draft={draft}
        onClose={() => setDraft(null)}
        onSave={save}
        onDelete={remove}
        users={data.users}
        tasks={tasks}
        blocks={all}
        work={work}
        manager={manager}
        nameOf={nameOf}
        viewerId={viewer.id}
      />

      {/* Salt okunur ayrıntı (düzenleme yetkisi olmayan satırlar) */}
      <Sheet open={!!opened} onClose={() => setOpened(null)} title={opened ? KINDS[opened.kind].label : undefined}>
        {opened && (
          <div className="space-y-4 px-5 pb-6">
            <div className="flex items-start gap-3">
              <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl", KINDS[opened.kind].block)}>
                {(() => {
                  const Icon = KINDS[opened.kind].icon;
                  return <Icon className={cn("size-5", KINDS[opened.kind].text)} />;
                })()}
              </span>
              <div>
                <p className="font-display text-xl font-semibold tracking-tight">{opened.title}</p>
                <p className="text-sm text-muted-foreground">
                  {formatTime(opened.start)} – {formatTime(opened.end)} ·{" "}
                  {formatDuration(Date.parse(opened.end) - Date.parse(opened.start))}
                </p>
                {opened.addedBy && opened.addedBy !== opened.userId && (
                  <p className="mt-1 text-xs text-muted-foreground">{nameOf(opened.addedBy)} ekledi</p>
                )}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-muted/60 p-3">
                <p className="text-xs text-muted-foreground">Kişi</p>
                <p className="mt-1 flex items-center gap-2 font-medium">
                  <Avatar name={userOf(opened.userId)?.name ?? ""} size="xs" />
                  {userOf(opened.userId)?.name}
                </p>
              </div>
              <div className="rounded-xl bg-muted/60 p-3">
                <p className="text-xs text-muted-foreground">Proje</p>
                <p className="mt-1 flex items-center gap-2 font-medium">
                  {openedProject ? (
                    <>
                      <ColorDot color={openedProject.color} custom={openedProject.customColor} /> {openedProject.name}
                    </>
                  ) : (
                    "—"
                  )}
                </p>
              </div>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}
