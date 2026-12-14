import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { ProjectsView } from "@/features/projects/components/projects-view";
import { getProjects } from "@/server/repo";

export const metadata: Metadata = { title: "Projeler" };

export default function ProjectsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-10 w-48" />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-64 rounded-2xl" />
            ))}
          </div>
        </div>
      }
    >
      <Projects />
    </Suspense>
  );
}

async function Projects() {
  const data = await getProjects();
  return <ProjectsView data={data} />;
}
