import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { DashboardView } from "@/features/dashboard/components/dashboard-view";
import { getDashboard } from "@/server/repo";

export const metadata: Metadata = { title: "Genel bakış" };

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  const data = await getDashboard();
  return <DashboardView data={data} />;
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-3 pt-2">
        <Skeleton className="h-3 w-40" />
        <Skeleton className="h-11 w-80" />
      </div>
      <div className="grid gap-5 lg:grid-cols-12">
        <Skeleton className="h-80 rounded-2xl lg:col-span-5" />
        <div className="grid grid-cols-2 gap-5 lg:col-span-7">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-36 rounded-2xl" />
          ))}
        </div>
      </div>
      <div className="grid gap-5 lg:grid-cols-12">
        <Skeleton className="h-72 rounded-2xl lg:col-span-7" />
        <Skeleton className="h-72 rounded-2xl lg:col-span-5" />
      </div>
    </div>
  );
}
