import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { MolaView } from "@/features/mola/components/mola-view";
import { requireModule } from "@/server/modules";
import { getMola } from "@/server/repo";

export const metadata: Metadata = { title: "Mola odası" };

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
  await requireModule("mola");
  const data = await getMola();
  return <MolaView data={data} />;
}
