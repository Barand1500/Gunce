import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { FilesView } from "@/features/files/components/files-view";
import { requireModule } from "@/server/modules";
import { getFiles } from "@/server/repo";

export const metadata: Metadata = { title: "Dosyalar" };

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
  await requireModule("dosyalar");
  const data = await getFiles();
  return <FilesView data={data} />;
}
