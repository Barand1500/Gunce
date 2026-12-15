import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { LiveView } from "@/features/live/components/live-view";
import { requireModule } from "@/server/modules";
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
  // Modül kapalıysa sayfa açılmaz (Ayarlar › Modüller)
  await requireModule("canli");
  const data = await getLive();
  return <LiveView data={data} />;
}
