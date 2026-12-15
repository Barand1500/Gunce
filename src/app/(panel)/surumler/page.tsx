import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { ReleasesView } from "@/features/releases/components/releases-view";
import { requireModule } from "@/server/modules";
import { getBoard, getChat } from "@/server/repo";

export const metadata: Metadata = { title: "Sürüm notları" };

export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="space-y-5">
          <Skeleton className="h-28 w-full rounded-2xl" />
          <div className="grid gap-4 lg:grid-cols-2">
            <Skeleton className="h-64 rounded-2xl" />
            <Skeleton className="h-64 rounded-2xl" />
          </div>
        </div>
      }
    >
      <Content />
    </Suspense>
  );
}

async function Content() {
  // Modül kapalıysa sayfa açılmaz (Ayarlar › Modüller)
  await requireModule("surumler");
  const [board, chat] = await Promise.all([getBoard(), getChat()]);
  return <ReleasesView data={{ ...board, chat }} />;
}
