import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { SettingsView } from "@/features/settings/components/settings-view";
import { getFiles } from "@/server/repo";

export const metadata: Metadata = { title: "Ayarlar" };

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
          <Skeleton className="hidden h-96 rounded-2xl lg:block" />
          <Skeleton className="h-[30rem] rounded-2xl" />
        </div>
      }
    >
      <Content />
    </Suspense>
  );
}

async function Content() {
  // Depolama sekmesi gerçek kullanımı göstersin diye dosyalar da gelir
  const { files, projects, now } = await getFiles();
  return <SettingsView files={files} projects={projects} now={now} />;
}
