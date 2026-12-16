import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { ReviewView } from "@/features/review/components/review-view";
import { kindFromParam } from "@/features/review/kinds";
import { requireModule } from "@/server/modules";
import { getReview } from "@/server/repo";

export const metadata: Metadata = { title: "Hızlı onay" };

type Search = { tur?: string };

/** Onay masası. `?tur=rapor|izin|harcama|gorev` desteyi o türle açar (bildirimlerden ve panelden gelinir). */
export default function Page({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-[32rem] w-full max-w-md rounded-3xl" />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ searchParams }: { searchParams: Promise<Search> }) {
  // Modül kapalıysa sayfa açılmaz (Ayarlar › Modüller)
  await requireModule("onay");
  const sp = await searchParams;
  return <ReviewView data={await getReview()} initialKind={kindFromParam(typeof sp.tur === "string" ? sp.tur : undefined)} />;
}
