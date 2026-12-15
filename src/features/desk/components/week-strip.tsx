"use client";

import Link from "next/link";
import { ArrowUpRight, Check, Circle, ListTodo } from "lucide-react";
import { useRef, useState } from "react";
import { useShell } from "@/components/shell/shell-context";
import { Floating } from "@/components/ui/floating";
import { buildItems } from "@/features/calendar/layers";
import type { CalItem } from "@/features/calendar/types";
import { KINDS } from "@/features/schedule/kinds";
import { useMergedSchedule } from "@/features/schedule/store";
import { cn } from "@/lib/utils";
import type { CalendarData } from "@/server/repo";
import { useMergedTasks } from "@/stores/workspace";
import { addDays, hhmmOf, keyOf, weekdayOf } from "../parse";
import { useDesk } from "../store";

/**
 * Bu hafta: masanın üstünde duran küçük, yaprak yaprak bir masa takvimi.
 * Her günde: Masam'daki işlerin, sana atanmış görevlerin son günü, bugün için çizelge blokların
 * ve (Takvim açıksa) takvimdeki notların, şirket etkinlikleri, toplantılar; maaş günü ve tatiller bantta.
 */

const WD = ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];

type Item =
  | { kind: "desk"; id: string; title: string; time?: string; done: boolean }
  | { kind: "task"; id: string; title: string }
  | { kind: "block"; id: string; title: string; time: string; block: keyof typeof KINDS }
  | { kind: "cal"; id: string; title: string; time?: string; color: string; label: string };

/** Günün bandında gösterilen işaretler */
type Marks = { pay: boolean; holiday?: string };

function calLabel(i: CalItem) {
  if (i.id.startsWith("ms:")) return "Takvim · proje aşaması";
  if (i.layer === "personal") return "Takvim · notun";
  if (i.layer === "meetings") return "Takvim · toplantı";
  return i.by ? `Takvim · ${i.by} ekledi` : "Takvim · şirket";
}

export function WeekStrip({
  today,
  nowIso,
  calendar = null,
}: {
  today: string;
  nowIso: string;
  calendar?: CalendarData | null;
}) {
  const { viewer, dayClose } = useShell();
  const tasks = useMergedTasks(dayClose.tasks);
  const schedule = useMergedSchedule(dayClose.schedule, nowIso);
  const todos = useDesk((s) => s.todos);

  // Pazartesiden pazara
  const monday = addDays(today, -((weekdayOf(today) + 6) % 7));
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));

  // Takvimden bu haftanın kayıtları (görev teslimleri ve bugünkü çizelge zaten aşağıda var: tekrar gelmez)
  const cal = calendar ? buildItems(calendar, calendar.events, monday, days[6]) : [];
  const calOn = (key: string) => cal.filter((i) => i.day <= key && i.endDay >= key);
  const marksOf = (key: string): Marks => {
    const on = calOn(key);
    return { pay: on.some((i) => i.layer === "payday"), holiday: on.find((i) => i.layer === "holidays")?.title };
  };

  const mine = tasks.filter(
    (t) => t.status !== "DONE" && t.dueDate && (t.assigneeIds ?? [t.assigneeId]).includes(viewer.id),
  );
  const itemsOf = (key: string): Item[] => [
    ...schedule
      .filter((b) => b.userId === viewer.id && keyOf(b.start) === key)
      .sort((a, b) => (a.start > b.start ? 1 : -1))
      .map((b) => ({ kind: "block" as const, id: b.id, title: b.title, time: hhmmOf(b.start), block: b.kind })),
    ...todos
      .filter((t) => t.due === key)
      .sort((a, b) => (a.time ?? "99").localeCompare(b.time ?? "99") || a.order - b.order)
      .map((t) => ({ kind: "desk" as const, id: t.id, title: t.title, time: t.time, done: !!t.doneAt })),
    ...mine.filter((t) => keyOf(t.dueDate!) === key).map((t) => ({ kind: "task" as const, id: t.id, title: t.title })),
    ...calOn(key)
      .filter((i) => ["personal", "company", "meetings"].includes(i.layer) || i.id.startsWith("ms:"))
      .filter((i) => !i.id.startsWith("blk:"))
      .sort((a, b) => (a.time ?? "").localeCompare(b.time ?? ""))
      .map((i) => ({
        kind: "cal" as const,
        id: i.id,
        title: i.title,
        time: i.time,
        color: i.color,
        label: calLabel(i),
      })),
  ];

  return (
    <section aria-label="Bu hafta" className="relative">
      <div className="mb-2 flex flex-wrap items-baseline gap-x-2 px-1">
        <h2 className="font-display text-[1.05rem] font-semibold tracking-tight whitespace-nowrap">Bu hafta</h2>
        <span className="hidden text-xs text-muted-foreground sm:inline">
          {calendar
            ? "işlerin, görevlerin, çizelgen ve takvimin"
            : "işlerin, görevlerinin son günü ve bugünkü çizelgen"}
        </span>
        {calendar && (
          <Link
            href="/takvim"
            className="ml-auto flex items-center gap-0.5 text-xs font-medium text-primary hover:underline"
          >
            Takvim <ArrowUpRight className="size-3.5" />
          </Link>
        )}
      </div>
      <div className="-mx-1 flex scrollbar-none gap-2 overflow-x-auto px-1 pt-1 pb-2">
        {days.map((key) => (
          <DayLeaf
            key={key}
            dayKey={key}
            today={today}
            items={itemsOf(key)}
            marks={marksOf(key)}
            calendar={!!calendar}
          />
        ))}
      </div>
    </section>
  );
}

function DayLeaf({
  dayKey,
  today,
  items,
  marks,
  calendar,
}: {
  dayKey: string;
  today: string;
  items: Item[];
  marks: Marks;
  calendar: boolean;
}) {
  const toggleTodo = useDesk((s) => s.toggleTodo);
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const isToday = dayKey === today;
  const past = dayKey < today;
  const weekend = [0, 6].includes(weekdayOf(dayKey));
  const date = Number(dayKey.slice(8, 10));
  const openItems = items.filter((i) => !(i.kind === "desk" && i.done));
  // Kartta cümle kesilmez: yalnızca sayılar (türüne göre) ve varsa günün ilk saati
  const counts = [
    { kind: "desk" as const, n: openItems.filter((i) => i.kind === "desk").length, label: "iş" },
    { kind: "task" as const, n: openItems.filter((i) => i.kind === "task").length, label: "görev" },
    { kind: "block" as const, n: openItems.filter((i) => i.kind === "block").length, label: "blok" },
    { kind: "cal" as const, n: openItems.filter((i) => i.kind === "cal").length, label: "takvim" },
  ].filter((c) => c.n > 0);
  const firstTime = openItems
    .map((i) => ("time" in i ? i.time : undefined))
    .filter(Boolean)
    .sort()[0];
  const name = `${WD[weekdayOf(dayKey)]} ${date}`;

  return (
    <>
      <button
        ref={btn}
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`${name}: ${openItems.length ? counts.map((c) => `${c.n} ${c.label}`).join(", ") : "boş"}. Ayrıntı için aç.`}
        className={cn(
          "group relative flex min-h-[7rem] min-w-[6.25rem] flex-1 flex-col overflow-hidden rounded-xl bg-paper text-left text-paper-ink transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 lg:min-w-[5.25rem]",
          isToday
            ? "-translate-y-1 shadow-[0_16px_26px_-16px_rgb(var(--shadow-color)/0.55)] ring-2 ring-primary/50 hover:-translate-y-1.5"
            : "shadow-[0_1px_1px_rgb(var(--shadow-color)/0.06),0_8px_16px_-12px_rgb(var(--shadow-color)/0.4)]",
          past && "opacity-60",
          weekend && !isToday && "lg:min-w-[4.25rem] lg:flex-[0.7]",
        )}
      >
        {/* Takvim yaprağının üst bandı */}
        <span
          className={cn(
            "flex h-6 items-center justify-between px-2.5 text-xs font-semibold",
            isToday ? "bg-primary text-primary-foreground" : "bg-paper-line/80 text-paper-ink/75",
          )}
        >
          {WD[weekdayOf(dayKey)]}
          <span className="flex items-center gap-1">
            {marks.holiday && <span title={marks.holiday}>🎈</span>}
            {marks.pay && <span title="Maaş günü">💸</span>}
            {isToday && <span>bugün</span>}
          </span>
        </span>
        <span className="flex items-baseline justify-between gap-1 px-2.5 pt-1.5">
          <span className="font-display text-[1.6rem] leading-none font-semibold tabular-nums">{date}</span>
          {firstTime && <span className="text-xs font-medium text-paper-ink/70 tabular-nums">{firstTime}</span>}
        </span>
        <span className="mt-auto flex flex-col gap-0.5 px-2.5 pt-2 pb-2.5">
          {counts.map((c) => (
            <span key={c.kind} className="flex items-center gap-1.5 text-xs font-medium text-paper-ink/80">
              <span
                className={cn(
                  "size-2 shrink-0 rounded-full",
                  c.kind === "desk"
                    ? "bg-primary"
                    : c.kind === "task"
                      ? "bg-chart-3"
                      : c.kind === "cal"
                        ? "bg-info"
                        : "bg-chart-4",
                )}
              />
              <span className="tabular-nums">{c.n}</span> {c.label}
            </span>
          ))}
          {openItems.length === 0 &&
            (items.length > 0 ? (
              <span className="flex items-center gap-1 text-xs font-medium text-success">
                <Check className="size-3.5" strokeWidth={3} /> hepsi bitti
              </span>
            ) : (
              <span className="text-xs text-paper-ink/45">{past ? "geçti" : "boş"}</span>
            ))}
        </span>
      </button>

      <Floating anchor={btn} open={open} onClose={() => setOpen(false)} width={380} label={name}>
        <div className="p-3">
          <p className="px-1 pb-2 font-display text-base font-semibold">
            {name}
            {isToday && <span className="ml-1.5 text-xs font-medium text-primary">bugün</span>}
          </p>
          {(marks.holiday || marks.pay) && (
            <p className="-mt-1 flex flex-wrap gap-x-3 px-1 pb-2 text-xs font-medium">
              {marks.holiday && <span className="text-warning">🎈 {marks.holiday}</span>}
              {marks.pay && <span className="text-success">💸 Maaş günü</span>}
            </p>
          )}
          {items.length === 0 ? (
            <p className="px-1 pb-1 text-sm text-muted-foreground">Bu güne bir şey yok.</p>
          ) : (
            <ul className="space-y-1">
              {items.map((i) => (
                <li
                  key={`${i.kind}-${i.id}`}
                  className="flex items-start gap-2.5 rounded-lg px-1.5 py-1.5 text-sm hover:bg-muted/60"
                >
                  <span className="mt-0.5 shrink-0">
                    {i.kind === "desk" ? (
                      <button
                        type="button"
                        onClick={() => toggleTodo(i.id)}
                        aria-label={i.done ? `${i.title}: geri al` : `${i.title}: bitti`}
                        className={cn(
                          "grid size-[18px] place-items-center rounded-full border-2",
                          i.done
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-muted-foreground/40 hover:border-primary",
                        )}
                      >
                        {i.done && <Check className="size-3" strokeWidth={3} />}
                      </button>
                    ) : i.kind === "task" ? (
                      <ListTodo className="size-[18px] text-chart-3" />
                    ) : i.kind === "cal" ? (
                      <span className="grid size-[18px] place-items-center">
                        <span className="size-2.5 rounded-full" style={{ background: i.color }} />
                      </span>
                    ) : (
                      <span className="grid size-[18px] place-items-center">
                        <Circle className={cn("size-3 fill-current", KINDS[i.block].text)} />
                      </span>
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block leading-snug break-words">
                      {"time" in i && i.time && <span className="mr-1.5 font-semibold tabular-nums">{i.time}</span>}
                      {i.kind === "task" ? (
                        <Link href="/gorevler" className="hover:underline">
                          {i.title}
                        </Link>
                      ) : i.kind === "cal" ? (
                        <Link href={`/takvim?gun=${dayKey}`} className="hover:underline">
                          {i.title}
                        </Link>
                      ) : (
                        <span className={cn(i.kind === "desk" && i.done && "text-muted-foreground line-through")}>
                          {i.title}
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block text-[11px] text-muted-foreground">
                      {i.kind === "desk"
                        ? "Masam"
                        : i.kind === "task"
                          ? "Görev · son gün"
                          : i.kind === "cal"
                            ? i.label
                            : `Çizelge · ${KINDS[i.block].label}`}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          {calendar && (
            <Link
              href={`/takvim?gun=${dayKey}`}
              className="mt-2 flex items-center justify-center gap-1 rounded-lg border-t border-border/70 px-1 pt-2.5 pb-0.5 text-xs font-medium text-primary hover:underline"
            >
              Takvimde aç <ArrowUpRight className="size-3.5" />
            </Link>
          )}
        </div>
      </Floating>
    </>
  );
}
