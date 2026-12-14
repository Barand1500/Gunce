import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { TeamView } from "@/features/team/components/team-view";
import { getTeam } from "@/server/repo";

export const metadata: Metadata = { title: "Ekip" };

export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="space-y-5">
          <Skeleton className="h-10 w-40" />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-56 rounded-2xl" />
            ))}
          </div>
        </div>
      }
    >
      <Content />
    </Suspense>
  );
}

async function Content() {
  return <TeamView data={await getTeam()} />;
}
