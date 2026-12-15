import type { Metadata } from "next";
import { Suspense } from "react";
import { CalendarView } from "@/features/calendar/components/calendar-view";
import { getCalendar } from "@/server/repo";
import { requireModule } from "@/server/modules";

export const metadata: Metadata = { title: "Takvim" };

/**
 * Takvim — kişisel notlar (yalnızca yazan görür) + şirket etkinlikleri, toplantılar,
 * görev teslimleri, maaş günü ve resmî tatiller. `?gun=YYYY-MM-DD` o günü açar (bildirimlerden gelinir).
 */
export default function CalendarPage({ searchParams }: { searchParams: Promise<{ gun?: string }> }) {
  return (
    <Suspense fallback={null}>
      <Gate searchParams={searchParams} />
    </Suspense>
  );
}

/** Modül kapalıysa sayfa açılmaz (Ayarlar › Modüller) */
async function Gate({ searchParams }: { searchParams: Promise<{ gun?: string }> }) {
  await requireModule("takvim");
  const [data, sp] = await Promise.all([getCalendar(), searchParams]);
  return <CalendarView key={sp.gun ?? ""} data={data} initialDay={sp.gun} />;
}
