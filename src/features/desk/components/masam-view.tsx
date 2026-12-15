"use client";

import { motion } from "motion/react";
import { Lock, NotebookPen } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useShell } from "@/components/shell/shell-context";
import { dateToIso } from "@/components/ui/form-bits";
import { Sheet } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { TaskForm, type TaskDraft } from "@/features/tasks/components/task-form";
import { Mascot } from "@/features/tour/mascot";
import { useNow } from "@/hooks/use-now";
import { firstName } from "@/lib/format";
import type { CalendarData } from "@/server/repo";
import { useWorkspace } from "@/stores/workspace";
import { keyOf } from "../parse";
import { openQuickNote, useDesk, type Todo } from "../store";
import { Board } from "./board";
import { LinksTray } from "./links-tray";
import { TodayPad, sectionOf } from "./today-pad";
import { WeekStrip } from "./week-strip";

/** Türkçe iyelik eki: Murat'ın, Ahmet'in, Emre'nin, Burak'ın, Selin'in, Can'ın */
function possessive(name: string) {
  const vowels = name.toLocaleLowerCase("tr-TR").match(/[aeıioöuü]/g);
  const last = vowels?.[vowels.length - 1] ?? "e";
  const v = { a: "ı", ı: "ı", e: "i", i: "i", o: "u", u: "u", ö: "ü", ü: "ü" }[last] ?? "i";
  const endsVowel = /[aeıioöuü]$/i.test(name);
  return `${name}'${endsVowel ? "n" : ""}${v}n`;
}

/** Yönelme eki: Ahmet'e, Can'a, Emre'ye, Selin'e */
function dative(name: string) {
  const vowels = name.toLocaleLowerCase("tr-TR").match(/[aeıioöuü]/g);
  const back = "aıou".includes(vowels?.[vowels.length - 1] ?? "e");
  const endsVowel = /[aeıioöuü]$/i.test(name);
  return `${name}'${endsVowel ? "y" : ""}${back ? "a" : "e"}`;
}

/**
 * Masam: yalnızca sahibinin gördüğü kişisel masa.
 * Sol üstte bantlı "Yapılacaklar" defterciği, yanında haftanın takvim yaprakları,
 * ortada yapışkan notların serbestçe durduğu pano, altta yer imleri kartlığı.
 * Bakış modunda (patron başkasının gözünden bakarken) masa gösterilmez.
 */
export function MasamView({ calendar = null }: { calendar?: CalendarData | null }) {
  const { viewer, impersonator } = useShell();
  if (impersonator) return <LockedDesk name={firstName(viewer.name)} />;
  return <Desk calendar={calendar} />;
}

function Desk({ calendar }: { calendar: CalendarData | null }) {
  const { viewer, projects, users, now: serverNow } = useShell();
  const router = useRouter();
  const nowIso = useNow(serverNow, 30_000);
  const today = keyOf(nowIso);
  const ready = useDesk((s) => s.ready);
  const todos = useDesk((s) => s.todos);
  const notes = useDesk((s) => s.notes);
  const toggleTodo = useDesk((s) => s.toggleTodo);
  const addTask = useWorkspace((s) => s.addTask);
  const toast = useWorkspace((s) => s.toast);
  const [converting, setConverting] = useState<Todo | null>(null);

  const todayCount = todos.filter((t) => !t.doneAt && ["today", "overdue"].includes(sectionOf(t, today))).length;
  const name = firstName(viewer.name);

  const convert = (d: TaskDraft) => {
    if (!converting) return;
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
    // Masadaki iş görev oldu: masadan "bitti" diye kalkar
    if (!converting.doneAt) toggleTodo(converting.id);
    setConverting(null);
    toast("Göreve çevrildi · artık ekip de görüyor", "success", {
      label: "Görevler",
      run: () => router.push("/gorevler"),
    });
  };

  return (
    <div className="space-y-4 lg:space-y-5">
      <motion.header
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col gap-3 pt-2 lg:flex-row lg:items-end lg:justify-between lg:pt-0"
      >
        <div>
          <h1 className="font-display text-[2rem] leading-tight font-semibold tracking-tight lg:text-[2.75rem]">
            <span className="pr-[0.08em] font-serif font-normal italic">{name}</span>
            {possessive(name).slice(name.length)} masası
          </h1>
          <p className="mt-1.5 flex items-center gap-1.5 text-sm text-muted-foreground">
            <Lock className="size-3.5" />
            Sadece sen görürsün — patron dahil.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm text-muted-foreground" suppressHydrationWarning>
            {ready ? (
              <>
                Bugün <span className="font-semibold text-foreground tabular-nums">{todayCount}</span> iş ·{" "}
                <span className="font-semibold text-foreground tabular-nums">{notes.length}</span> not
              </>
            ) : (
              " "
            )}
          </span>
          <button
            type="button"
            onClick={openQuickNote}
            className="flex h-10 items-center gap-2 rounded-full border border-border bg-card/60 px-4 text-sm font-medium transition-colors hover:bg-muted"
          >
            <NotebookPen className="size-4 text-primary" />
            Hızlı not
            <kbd className="hidden rounded border border-border bg-muted px-1.5 text-[10px] text-muted-foreground sm:inline">
              Alt+N
            </kbd>
          </button>
        </div>
      </motion.header>

      {/* Masa yüzeyi */}
      <div className="rounded-[28px] border border-desk-edge bg-desk p-3 sm:p-4 lg:p-6">
        {!ready ? (
          <div className="grid gap-6 lg:grid-cols-[minmax(300px,360px)_minmax(0,1fr)]">
            <Skeleton className="h-[26rem] rounded-2xl" />
            <div className="space-y-5">
              <Skeleton className="h-32 rounded-2xl" />
              <Skeleton className="hidden h-80 rounded-2xl lg:block" />
            </div>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[minmax(300px,360px)_minmax(0,1fr)] lg:grid-rows-[auto_auto_1fr] lg:gap-x-7 lg:[grid-template-areas:'pad_week'_'pad_board'_'links_board']">
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 }}
              className="min-w-0 lg:[grid-area:week]"
            >
              <WeekStrip today={today} nowIso={nowIso} calendar={calendar} />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 14, rotate: -1.5 }}
              animate={{ opacity: 1, y: 0, rotate: -0.6 }}
              transition={{ type: "spring", stiffness: 260, damping: 24 }}
              className="lg:self-start lg:[grid-area:pad]"
            >
              <TodayPad today={today} nowIso={nowIso} onConvert={setConverting} />
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.12 }}
              className="min-w-0 lg:[grid-area:board]"
            >
              <Board />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0, rotate: 0.5 }}
              transition={{ delay: 0.18 }}
              className="lg:self-start lg:[grid-area:links]"
            >
              <LinksTray />
            </motion.div>
          </div>
        )}
      </div>

      <Sheet open={!!converting} onClose={() => setConverting(null)} title="Göreve çevir">
        {converting && (
          <TaskForm
            now={nowIso}
            initial={{
              title: converting.title,
              status: "TODO",
              dueDate: converting.due ? dateToIso(converting.due) : undefined,
              assigneeId: viewer.role === "OWNER" ? undefined : viewer.id,
            }}
            projects={projects.map((p) => ({ id: p.id, name: p.name, status: "ACTIVE" as const }))}
            people={users.filter((u) => u.role !== "OWNER")}
            submitLabel="Görevi ekle"
            onCancel={() => setConverting(null)}
            onSubmit={convert}
          />
        )}
      </Sheet>
    </div>
  );
}

/** Bakış modunda: kişinin masası özeldir, gösterilmez */
function LockedDesk({ name }: { name: string }) {
  return (
    <div className="grid min-h-[60vh] place-items-center px-4">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative flex max-w-sm flex-col items-center rounded-[28px] border border-desk-edge bg-desk px-8 pt-10 pb-8 text-center"
      >
        <span className="shadow-soft absolute -top-4 grid size-9 place-items-center rounded-full bg-foreground text-background">
          <Lock className="size-4" />
        </span>
        <Mascot mood="wink" size={72} />
        <h1 className="mt-4 font-display text-2xl font-semibold tracking-tight">Masam, {dative(name)} özel 🔒</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Bakış modunda kişisel notlar, yapılacaklar ve yer imleri gösterilmez. Kendi masana dönmek için bakış modundan
          çık.
        </p>
        <Link
          href="/panel"
          className="mt-5 flex h-10 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground"
        >
          Genel bakışa dön
        </Link>
      </motion.div>
    </div>
  );
}
