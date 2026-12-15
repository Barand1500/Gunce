import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { SettingsView } from "@/features/settings/components/settings-view";
import { requireRole } from "@/server/auth/session";
import { getFiles, getTeam } from "@/server/repo";

export const metadata: Metadata = { title: "Ayarlar" };

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-[22rem] rounded-2xl" />
          <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
            <Skeleton className="hidden h-80 rounded-2xl lg:block" />
            <Skeleton className="h-[40rem] rounded-2xl" />
          </div>
        </div>
      }
    >
      <Content />
    </Suspense>
  );
}

async function Content() {
  // Ayarlar yalnızca patrona açık (sunucuda kontrol)
  await requireRole("OWNER");
  // Depolama gerçek kullanımı göstersin diye dosyalar, şubeler için ekip de gelir
  const [{ files, projects, now }, team] = await Promise.all([getFiles(), getTeam()]);
  return <SettingsView files={files} projects={projects} now={now} nevIds={team.members.map((m) => m.user.id)} />;
}
