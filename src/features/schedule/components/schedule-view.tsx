"use client";

import { AnimatePresence, motion } from "motion/react";
import { CalendarDays, ZoomIn, ZoomOut } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { ColorDot } from "@/components/ui/badge";
import { Sheet } from "@/components/ui/sheet";
import { useNow } from "@/hooks/use-now";
import { clockHours, firstName, formatDate, formatDuration, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ScheduleData } from "@/server/repo";
import type { ScheduleBlock } from "@/server/types";
import { DAY_END, DAY_START, KINDS } from "../kinds";
import { Timeline } from "./timeline";

const HOUR_PX = 64;

/** Mobil: seçili kişinin günü, dikey ajanda olarak. */
function Agenda({
  blocks,
  now,
  data,
  onSelect,
}: {
  blocks: ScheduleBlock[];
  now: string;
  data: ScheduleData;
  onSelect: (b: ScheduleBlock) => void;
}) {
  const hours = Array.from({ length: DAY_END - DAY_START + 1 }, (_, i) => DAY_START + i);
  const nowH = clockHours(now);
  return (
    <div
      className="relative rounded-2xl border border-border bg-card p-3"
      style={{ height: (DAY_END - DAY_START) * HOUR_PX + 28 }}
    >
      {hours.map((h) => (
        <div
          key={h}
          className="absolute inset-x-3 flex items-center gap-2"
          style={{ top: 14 + (h - DAY_START) * HOUR_PX }}
        >
          <span className="w-10 -translate-y-1/2 font-mono text-[10px] text-muted-foreground">
            {String(h).padStart(2, "0")}:00
          </span>
          <span className="h-px flex-1 -translate-y-1/2 bg-border/70" />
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
            onClick={() => onSelect(b)}
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: Date.parse(b.end) < Date.parse(now) ? 0.6 : 1, x: 0 }}
            transition={{ delay: i * 0.04 }}
            className={cn("absolute right-3 left-16 overflow-hidden rounded-xl border-l-[3px] px-3 text-left", k.block)}
            style={{ top: 14 + (s - DAY_START) * HOUR_PX + 2, height: Math.max(26, (e - s) * HOUR_PX - 4) }}
          >
            <p className={cn("truncate pt-1.5 text-xs font-semibold", k.text)}>{b.title}</p>
            {(e - s) * HOUR_PX > 44 && (
              <p className="flex items-center gap-1.5 truncate text-[11px] text-muted-foreground">
                {formatTime(b.start)}–{formatTime(b.end)}
                {p && (
                  <>
                    <ColorDot color={p.color} className="size-1.5" /> {p.name}
                  </>
                )}
              </p>
            )}
          </motion.button>
        );
      })}
      {nowH >= DAY_START && nowH <= DAY_END && (
        <div
          className="pointer-events-none absolute right-3 left-14 z-10 h-px bg-primary"
          style={{ top: 14 + (nowH - DAY_START) * HOUR_PX }}
        >
          <span className="absolute -top-[3px] -left-1 size-[7px] rounded-full bg-primary" />
        </div>
      )}
    </div>
  );
}

export function ScheduleView({ data }: { data: ScheduleData }) {
  const now = useNow(data.now);
  const [zoom, setZoom] = useState(110);
  const [person, setPerson] = useState(data.users[0]?.id);
  const [filter, setFilter] = useState<Set<ScheduleBlock["kind"]>>(new Set());
  const [opened, setOpened] = useState<ScheduleBlock | null>(null);

  const blocks = data.schedule.filter((b) => !filter.size || filter.has(b.kind));
  const toggle = (k: ScheduleBlock["kind"]) =>
    setFilter((f) => {
      const n = new Set(f);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });
  const userOf = (id: string) => data.users.find((u) => u.id === id);
  const openedProject = data.projects.find((p) => p.id === opened?.projectId);

  return (
    <div className="space-y-5">
      {/* Araç satırı: gün · tür filtreleri · yakınlaştırma */}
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
        <div className="shadow-soft hidden shrink-0 items-center gap-3 rounded-full border border-border bg-card px-4 py-2 lg:flex">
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
            className="h-1.5 w-36 cursor-pointer appearance-none rounded-full bg-muted accent-primary"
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

      {/* Masaüstü */}
      <div className="hidden lg:block">
        <Timeline
          users={data.users}
          blocks={blocks}
          projects={data.projects}
          now={now}
          hourWidth={zoom}
          onSelect={setOpened}
        />
      </div>

      {/* Mobil */}
      <div className="space-y-4 lg:hidden">
        <div className="scrollbar-none -mx-4 flex gap-3 overflow-x-auto px-4 py-1">
          {data.users.map((u) => (
            <button key={u.id} onClick={() => setPerson(u.id)} className="flex shrink-0 flex-col items-center gap-1">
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
          <motion.div key={person} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <Agenda blocks={blocks.filter((b) => b.userId === person)} now={now} data={data} onSelect={setOpened} />
          </motion.div>
        </AnimatePresence>
      </div>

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
                      <ColorDot color={openedProject.color} /> {openedProject.name}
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
