import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { ScheduleView } from "@/features/schedule/components/schedule-view";
import { getSchedule } from "@/server/repo";

export const metadata: Metadata = { title: "Çizelge" };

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
  const data = await getSchedule();
  return <ScheduleView data={data} />;
}
