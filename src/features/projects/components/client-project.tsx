"use client";

import { ArrowLeft } from "lucide-react";
import { GuniEmpty } from "@/features/guni/empty";
import Link from "next/link";
import { Skeleton } from "@/components/ui/skeleton";
import type { BoardData } from "@/server/repo";
import { useWorkspace, useWorkspaceHydrated } from "@/stores/workspace";
import { useShell } from "@/components/shell/shell-context";
import { workloadOf } from "@/features/tasks/workload";
import { ProjectDetail } from "./project-detail";

/**
 * Sunucuda olmayan (bu tarayıcıda oluşturulan) proje.
 * TODO(Aşama 1): projeler veritabanına yazılınca bu bileşen kalkar.
 */
export function ClientProject({ id, base }: { id: string; base: BoardData }) {
  const hydrated = useWorkspaceHydrated();
  const { viewer } = useShell();
  const project = useWorkspace((s) => s.addedProjects.find((p) => p.id === id));

  if (!hydrated) return <Skeleton className="h-80 rounded-3xl" />;
  if (!project) return <NotFoundCard href="/projeler" label="Projeler" text="Bu proje bulunamadı ya da silinmiş." />;
  return (
    <ProjectDetail
      data={{
        now: base.now,
        users: base.users,
        project,
        canManage: viewer.role !== "EMPLOYEE",
        tasks: base.tasks,
        reports: [],
        decisions: [],
        load: viewer.role === "EMPLOYEE" ? undefined : workloadOf(base.tasks, base.now),
      }}
    />
  );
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
      <div className="grid min-h-[50vh] place-items-center">
        <GuniEmpty
          size="lg"
          mood="lost"
          title="Burada bir şey yok"
          text={text}
          action={{ label: `${label} sayfasına dön`, href }}
        />
      </div>
    </div>
  );
}
