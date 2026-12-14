"use client";

import { motion } from "motion/react";
import { CheckCircle2, CircleDot } from "lucide-react";
import { useState } from "react";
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
  const list = data.projects.filter((p) => (tab === "all" ? true : tab === "done" ? p.status === "DONE" : p.status !== "DONE"));

  return (
    <div>
      <div className="flex flex-col gap-4 pt-2 sm:flex-row sm:items-end sm:justify-between lg:pt-0">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight lg:text-4xl">Projeler</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            <span className="font-mono text-foreground">{data.projects.filter((p) => p.status === "ACTIVE").length}</span> proje sürüyor
          </p>
        </div>
        <div className="flex gap-1 rounded-full border border-border bg-card p-1 shadow-soft">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={cn("relative h-8 rounded-full px-4 text-sm font-medium transition-colors", tab === t.id ? "text-background" : "text-muted-foreground hover:text-foreground")}
            >
              {tab === t.id && <motion.span layoutId="proj-tab" className="absolute inset-0 rounded-full bg-foreground" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
              <span className="relative">{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {list.map((p, i) => (
          <ProjectCard
            key={p.id}
            project={p}
            users={data.users}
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
    </div>
  );
}
