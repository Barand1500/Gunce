import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { ClientProject } from "@/features/projects/components/client-project";
import { ProjectDetail } from "@/features/projects/components/project-detail";
import { getBoard, getProject } from "@/server/repo";

export default function ProjectPage({ params }: PageProps<"/projeler/[id]">) {
  return (
    <Suspense
      fallback={
        <div className="space-y-5">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-80 rounded-3xl" />
          <div className="grid gap-5 lg:grid-cols-12">
            <Skeleton className="h-96 rounded-2xl lg:col-span-5" />
            <Skeleton className="h-96 rounded-2xl lg:col-span-7" />
          </div>
        </div>
      }
    >
      <Project params={params} />
    </Suspense>
  );
}

async function Project({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getProject(id);
  if (data) return <ProjectDetail data={data} />;
  // Sunucuda yoksa bu tarayıcıda oluşturulmuş olabilir (veritabanı gelene kadar)
  return <ClientProject id={id} base={await getBoard()} />;
}
