"use client";

import { motion } from "motion/react";
import { ListChecks, Lock, NotebookPen, StickyNote } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useShell } from "@/components/shell/shell-context";
import { Card, CardHeader } from "@/components/ui/card";
import { Segmented } from "@/components/ui/form-bits";
import { Sheet } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { TaskForm, type TaskDraft } from "@/features/tasks/components/task-form";
import { useNow } from "@/hooks/use-now";
import { firstName } from "@/lib/format";
import { useWorkspace } from "@/stores/workspace";
import { dateToIso } from "@/components/ui/form-bits";
import { keyOf } from "../parse";
import { openQuickNote, useDesk, type Todo } from "../store";
import { Notes } from "./notes";
import { TodoList, sectionOf } from "./todo-list";

/** Türkçe iyelik eki: Murat'ın, Ahmet'in, Emre'nin, Burak'ın, Selin'in, Can'ın */
function possessive(name: string) {
  const vowels = name.toLocaleLowerCase("tr-TR").match(/[aeıioöuü]/g);
  const last = vowels?.[vowels.length - 1] ?? "e";
  const v = { a: "ı", ı: "ı", e: "i", i: "i", o: "u", u: "u", ö: "ü", ü: "ü" }[last] ?? "i";
  const endsVowel = /[aeıioöuü]$/i.test(name);
  return `${name}'${endsVowel ? "n" : ""}${v}n`;
}

/** Masam: yalnızca sahibinin gördüğü yapılacaklar ve notlar */
export function MasamView() {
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
  const [tab, setTab] = useState<"todo" | "notes">("todo");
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
    toast("Göreve çevrildi · artık ekip de görüyor", "success", { label: "Görevler", run: () => router.push("/gorevler") });
  };

  return (
    <div className="space-y-5 lg:space-y-6">
      <motion.header
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col gap-3 pt-2 lg:flex-row lg:items-end lg:justify-between lg:pt-0"
      >
        <div>
          <h1 className="font-display text-[2rem] leading-tight font-semibold tracking-tight lg:text-[2.75rem]">
            <span className="pr-[0.08em] font-serif font-normal italic">{name}</span>{possessive(name).slice(name.length)} masası
          </h1>
          <p className="mt-1.5 flex items-center gap-1.5 text-sm text-muted-foreground">
            <Lock className="size-3.5" />
            Sadece sen görürsün — patron dahil.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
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
            <kbd className="hidden rounded border border-border bg-muted px-1.5 text-[10px] text-muted-foreground sm:inline">Alt+N</kbd>
          </button>
        </div>
      </motion.header>

      {/* Telefonda tek sütun: sekmeyle geçilir */}
      <Segmented
        className="lg:hidden"
        value={tab}
        onChange={setTab}
        options={[
          { value: "todo", label: <><ListChecks className="size-4" /> Yapılacaklar</> },
          { value: "notes", label: <><StickyNote className="size-4" /> Notlar</> },
        ]}
      />

      {!ready ? (
        <div className="grid gap-5 lg:grid-cols-12">
          <Skeleton className="h-96 rounded-2xl lg:col-span-7" />
          <Skeleton className="hidden h-96 rounded-2xl lg:col-span-5 lg:block" />
        </div>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-12">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            className={tab === "todo" ? "lg:col-span-7" : "hidden lg:col-span-7 lg:block"}
          >
            <Card>
              <CardHeader title="Yapılacaklarım" icon={ListChecks} />
              <div className="px-4 pt-3 pb-4 lg:px-5">
                <TodoList today={today} nowIso={nowIso} onConvert={setConverting} />
              </div>
            </Card>
          </motion.div>

          <motion.section
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.12 }}
            className={tab === "notes" ? "lg:col-span-5" : "hidden lg:col-span-5 lg:block"}
          >
            <h2 className="mb-3 flex items-center gap-2 px-1 font-display text-[1.05rem] font-semibold tracking-tight lg:mt-5">
              <StickyNote className="size-4 text-muted-foreground" />
              Notlarım
            </h2>
            <Notes nowIso={nowIso} />
          </motion.section>
        </div>
      )}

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
