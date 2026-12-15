import type { Metadata } from "next";
import { Suspense } from "react";
import { MasamView } from "@/features/desk/components/masam-view";
import { getCalendar } from "@/server/repo";
import { getModules, requireModule } from "@/server/modules";

export const metadata: Metadata = { title: "Masam" };

/**
 * Masam — kişiye özel yapılacaklar ve notlar. Veri şimdilik tarayıcıda, kişi başına ayrı tutulur.
 * TODO(Aşama 1): `DeskItem` tablosundan, yalnızca oturumdaki kişinin kayıtları okunacak.
 */
export default function DeskPage() {
  return (
    <Suspense fallback={null}>
      <Gate />
    </Suspense>
  );
}

/** Modül kapalıysa sayfa açılmaz (Ayarlar › Modüller) */
async function Gate() {
  await requireModule("masam");
  // Takvim açıksa haftanın takvim kayıtları da masadaki "Bu hafta" yapraklarına düşer
  const calendar = (await getModules()).takvim ? await getCalendar() : null;
  return <MasamView calendar={calendar} />;
}
