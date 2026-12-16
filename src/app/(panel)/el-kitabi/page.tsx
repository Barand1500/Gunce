import type { Metadata } from "next";
import { Suspense } from "react";
import { HandbookView } from "@/features/handbook/components/handbook-view";
import { getHandbook } from "@/server/repo";
import { requireModule } from "@/server/modules";

export const metadata: Metadata = { title: "El kitabı" };

type Search = { sayfa?: string; ara?: string; rota?: string };

/**
 * El kitabı — "burada işler nasıl yürür?" sorusunun tek adresi.
 * `?sayfa=` bir sayfayı açar (bildirimlerden gelinir), `?ara=` aramayı, `?rota=1` yeni gelen rotasını öne çıkarır.
 */
export default function HandbookPage({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <Suspense fallback={null}>
      <Gate searchParams={searchParams} />
    </Suspense>
  );
}

/** Modül kapalıysa sayfa açılmaz (Ayarlar › Modüller) */
async function Gate({ searchParams }: { searchParams: Promise<Search> }) {
  await requireModule("elkitabi");
  const [sp, data] = await Promise.all([searchParams, getHandbook()]);
  return <HandbookView data={data} initialPage={sp.sayfa} initialQuery={sp.ara} route={sp.rota === "1"} />;
}
