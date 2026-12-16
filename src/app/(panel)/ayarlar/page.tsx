import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { SettingsView } from "@/features/settings/components/settings-view";
import { requireRole } from "@/server/auth/session";
import { getFiles } from "@/server/repo";
import { getPayday } from "@/features/calendar/server";
import { getStaleMonths } from "@/features/handbook/server";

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
  // Depolama gerçek kullanımı göstersin diye dosyalar gelir (şubelerin kişileri kabuktan okunur)
  const [{ files, projects, now, users }, payday, handbookStale] = await Promise.all([
    getFiles(),
    getPayday(),
    getStaleMonths(),
  ]);
  return (
    <SettingsView files={files} projects={projects} now={now} people={users} payday={payday} handbookStale={handbookStale} />
  );
}
