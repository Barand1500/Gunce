"use client";

import { ArrowLeft, FolderSearch } from "lucide-react";
import Link from "next/link";
import { Skeleton } from "@/components/ui/skeleton";
import type { BoardData } from "@/server/repo";
import { useWorkspace, useWorkspaceHydrated } from "@/stores/workspace";
import { ProjectDetail } from "./project-detail";

/**
 * Sunucuda olmayan (bu tarayıcıda oluşturulan) proje.
 * TODO(Aşama 1): projeler veritabanına yazılınca bu bileşen kalkar.
 */
export function ClientProject({ id, base }: { id: string; base: BoardData }) {
  const hydrated = useWorkspaceHydrated();
  const project = useWorkspace((s) => s.addedProjects.find((p) => p.id === id));

  if (!hydrated) return <Skeleton className="h-80 rounded-3xl" />;
  if (!project) return <NotFoundCard href="/projeler" label="Projeler" text="Bu proje bulunamadı ya da silinmiş." />;
  return <ProjectDetail data={{ now: base.now, users: base.users, project, tasks: base.tasks, reports: [] }} />;
}

export function NotFoundCard({ href, label, text }: { href: string; label: string; text: string }) {
  return (
    <div className="space-y-5">
      <Link
        href={href}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> {label}
      </Link>
      <div className="grid place-items-center rounded-3xl border border-dashed border-border bg-card/50 px-6 py-20 text-center">
        <FolderSearch className="size-10 text-muted-foreground/60" />
        <p className="mt-4 font-display text-xl font-semibold tracking-tight">Burada bir şey yok</p>
        <p className="mt-1 text-sm text-muted-foreground">{text}</p>
      </div>
    </div>
  );
}
