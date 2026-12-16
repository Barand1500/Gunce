import type { Metadata } from "next";
import { Suspense } from "react";
import { LeavesView } from "@/features/leave/components/leaves-view";
import { requireModule } from "@/server/modules";
import { getLeaves } from "@/server/repo";

export const metadata: Metadata = { title: "İzinler" };

type Search = { dilekce?: string };

/**
 * İzinler — dilekçeler, gün kumbarası ve "kim yok". `?dilekce=` bir dilekçeyi açar (bildirimlerden gelinir).
 */
export default function LeavesPage({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <Suspense fallback={null}>
      <Gate searchParams={searchParams} />
    </Suspense>
  );
}

/** Modül kapalıysa sayfa açılmaz (Ayarlar › Modüller) */
async function Gate({ searchParams }: { searchParams: Promise<Search> }) {
  await requireModule("izinler");
  const sp = await searchParams;
  const id = typeof sp.dilekce === "string" ? sp.dilekce : undefined;
  return <LeavesView data={await getLeaves(id)} initialId={id} />;
}
