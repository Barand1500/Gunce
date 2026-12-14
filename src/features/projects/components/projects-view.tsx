"use client";

import { motion } from "motion/react";
import { CheckCircle2, CircleDot, Plus } from "lucide-react";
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
  /** Yalnızca istemcide eklenen görevler (sunucudakiler zaten sayılı) */
  const allTasks = useMergedTasks([]);
  const projects = useMergedProjects(data.projects, (p) => ({ ...p, openTasks: 0, doneTasks: 0 })).map((p) => {
    // İstemcide eklenen görevleri de say
    const extra = allTasks.filter((t) => t.projectId === p.id);
    return {
      ...p,
      openTasks: p.openTasks + extra.filter((t) => t.status !== "DONE").length,
      doneTasks: p.doneTasks + extra.filter((t) => t.status === "DONE").length,
    };
  });

  const create = (d: ProjectDraft) => {
    const id = `p-${Date.now().toString(36)}`;
    addProject({ ...d, id, progress: 0, milestones: [], updatedAt: new Date().toISOString() });
    setCreating(false);
    toast(`“${d.name}” oluşturuldu`);
    router.push(`/projeler/${id}`);
  };

  const list = projects.filter((p) =>
    tab === "all" ? true : tab === "done" ? p.status === "DONE" : p.status !== "DONE",
  );

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm text-muted-foreground">
          <span className="font-mono text-foreground">{projects.filter((p) => p.status === "ACTIVE").length}</span>{" "}
          proje sürüyor
        </p>
        <span className="flex-1" />
        <div className="shadow-soft flex gap-1 rounded-full border border-border bg-card p-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                "relative h-8 rounded-full px-4 text-sm font-medium transition-colors",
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
        <Button size="sm" onClick={() => setCreating(true)} className="rounded-full">
          <Plus className="size-4" />
          Yeni proje
        </Button>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {list.map((p, i) => (
          <ProjectCard
            key={p.id}
            project={p}
            users={users}
            now={data.now}
            index={i}
            extra={
              <div className="relative mt-4 flex gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <CircleDot className="size-3.5" />
                  <span className="font-mono text-foreground">{p.openTasks}</span> açık görev
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="size-3.5" />
                  <span className="font-mono text-foreground">{p.doneTasks}</span> tamamlandı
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
