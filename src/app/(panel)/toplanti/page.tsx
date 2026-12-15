import type { Metadata } from "next";
import { Suspense } from "react";
import { MeetView } from "@/features/meet/components/meet-view";
import { requireModule } from "@/server/modules";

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
  return <MeetView />;
}
