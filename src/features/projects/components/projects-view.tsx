"use client";

import { motion } from "motion/react";
import { CheckCircle2, CircleDot, Plus } from "lucide-react";
import { partOf, projectHealth, projectProgress, withProgress } from "../progress";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { isoToDate } from "@/components/ui/form-bits";
import { Sheet } from "@/components/ui/sheet";
import { useMergedProjects, useMergedTasks, useMergedUsers, useWorkspace } from "@/stores/workspace";
import { ProjectForm, type ProjectDraft } from "./project-form";
import { cn } from "@/lib/utils";
import type { ProjectsData } from "@/server/repo";
import { ProjectCard } from "./project-card";

const TABS = [
  { id: "active", label: "Aktif" },
  { id: "done", label: "Tamamlanan" },
  { id: "all", label: "Tümü" },
] as const;

export function ProjectsView({ data }: { data: ProjectsData }) {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("active");
  const [creating, setCreating] = useState(false);
  const router = useRouter();
  const addProject = useWorkspace((s) => s.addProject);
  const toast = useWorkspace((s) => s.toast);
  const users = useMergedUsers(data.users, (u) => u);
  // Yüzde her zaman görevlerden: bu tarayıcıdaki ekleme/taşıma/silmeler de anında yansır
  const allTasks = useMergedTasks(data.tasks);
  const projects = useMergedProjects(data.projects, (p) => withProgress(p, [], data.now)).map((p) =>
    withProgress(p, allTasks, data.now),
  );

  const create = (d: ProjectDraft) => {
    const id = `p-${Date.now().toString(36)}`;
    addProject({ ...d, id, updatedAt: new Date().toISOString() });
    setCreating(false);
    toast(`“${d.name}” oluşturuldu`);
    router.push(`/projeler/${id}`);
  };

  const list = projects.filter((p) =>
    tab === "all" ? true : tab === "done" ? p.status === "DONE" : p.status !== "DONE",
  );
  const healthOf = (p: (typeof projects)[number]) => projectHealth(p, projectProgress(p, allTasks, data.now), data.now);
  const running = projects.filter((p) => p.status === "ACTIVE");
  const behind = running.filter((p) => healthOf(p)?.kind === "behind").length;
  const delivered = projects.filter((p) => p.status === "DONE").length;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        {/* Alt başlık seçili sekmeyi anlatır */}
        <p className="text-sm text-muted-foreground">
          {tab === "done" ? (
            <>
              <span className="font-mono text-foreground">{delivered}</span> proje teslim edildi
            </>
          ) : tab === "all" ? (
            <>
              Toplam <span className="font-mono text-foreground">{projects.length}</span> proje ·{" "}
              <span className="font-mono text-foreground">{running.length}</span> sürüyor ·{" "}
              <span className="font-mono text-foreground">{delivered}</span> teslim edildi
            </>
          ) : (
            <>
              <span className="font-mono text-foreground">{running.length}</span> proje sürüyor
              {behind > 0 && (
                <span className="text-warning">
                  {" "}
                  · {behind}
                  {partOf(behind)} geride
                </span>
              )}
            </>
          )}
        </p>
        <span className="hidden flex-1 sm:block" />
        {/* Sekmeler ve "Yeni proje" hep aynı satırda: mobilde düğme yuvarlak bir + olur */}
        <div className="flex w-full items-center gap-2 sm:w-auto">
        <div className="shadow-soft flex min-w-0 flex-1 gap-1 rounded-full border border-border bg-card p-1 sm:flex-none">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                "relative h-8 flex-1 rounded-full px-3 text-sm font-medium whitespace-nowrap transition-colors sm:flex-none sm:px-4",
                tab === t.id ? "text-background" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {tab === t.id && (
                <motion.span
                  layoutId="proj-tab"
                  className="absolute inset-0 rounded-full bg-foreground"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                />
              )}
              <span className="relative">{t.label}</span>
            </button>
          ))}
        </div>
        {data.canCreate && (
          <>
            <motion.button
              type="button"
              whileTap={{ scale: 0.9, rotate: 90 }}
              onClick={() => setCreating(true)}
              aria-label="Yeni proje"
              title="Yeni proje"
              className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground shadow-[0_8px_20px_-8px_var(--primary)] sm:hidden"
            >
              <Plus className="size-5" />
            </motion.button>
            <Button size="sm" onClick={() => setCreating(true)} className="hidden rounded-full sm:inline-flex">
              <Plus className="size-4" />
              Yeni proje
            </Button>
          </>
        )}
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {list.map((p, i) => (
          <ProjectCard
            key={p.id}
            project={p}
            users={users}
            now={data.now}
            index={i}
            health={healthOf(p)}
            extra={
              <div className="relative mt-4 flex gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <CircleDot className="size-3.5" />
                  <span className="font-mono text-foreground">{p.taskTotal - p.taskDone}</span> açık görev
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="size-3.5" />
                  <span className="font-mono text-foreground">{p.taskDone}</span> tamamlandı
                </span>
              </div>
            }
          />
        ))}
      </div>
      <Sheet open={creating} onClose={() => setCreating(false)} title="Yeni proje">
        {creating && (
          <ProjectForm
            people={users.filter((u) => u.role !== "OWNER")}
            today={isoToDate(data.now)}
            onSubmit={create}
            onCancel={() => setCreating(false)}
          />
        )}
      </Sheet>
    </div>
  );
}
