import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { LiveView } from "@/features/live/components/live-view";
import { getLive } from "@/server/repo";

export const metadata: Metadata = { title: "Canlı takip" };

export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="space-y-5">
          <Skeleton className="h-10 w-56" />
          <Skeleton className="h-[34rem] w-full rounded-2xl" />
        </div>
      }
    >
      <Content />
    </Suspense>
  );
}

async function Content() {
  const data = await getLive();
  return <LiveView data={data} />;
}
