import type { Metadata } from "next";
import { Suspense } from "react";
import { MeetView } from "@/features/meet/components/meet-view";
import { requireModule } from "@/server/modules";
import { getMeetAgenda } from "@/server/repo";

export const metadata: Metadata = { title: "Toplantı" };

export default function ToplantiPage() {
  return (
    <Suspense fallback={null}>
      <Gate />
    </Suspense>
  );
}

/** Modül kapalıysa sayfa açılmaz (Ayarlar › Modüller) */
async function Gate() {
  await requireModule("toplanti");
  const agenda = await getMeetAgenda();
  return <MeetView agenda={agenda} />;
}
