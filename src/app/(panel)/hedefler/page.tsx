import type { Metadata } from "next";
import { Suspense } from "react";
import { GoalsView } from "@/features/goals/components/goals-view";
import { getGoalsPage } from "@/features/goals/server";
import { requireModule } from "@/server/modules";
import { pageContext } from "@/server/repo";

export const metadata: Metadata = { title: "Hedefler" };

type Search = { donem?: string; hedef?: string };

/**
 * Hedefler — dönem hedefleri ve dağ. `?donem=2027-Q1` bir dönemi, `?hedef=` bir hedefi açar (bildirimlerden gelinir).
 */
export default function GoalsPage({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <Suspense fallback={null}>
      <Gate searchParams={searchParams} />
    </Suspense>
  );
}

/** Modül kapalıysa sayfa açılmaz (Ayarlar › Modüller) */
async function Gate({ searchParams }: { searchParams: Promise<Search> }) {
  await requireModule("hedefler");
  const sp = await searchParams;
  const period = typeof sp.donem === "string" ? sp.donem : undefined;
  const id = typeof sp.hedef === "string" && sp.hedef.length <= 64 ? sp.hedef : undefined;
  const data = await getGoalsPage(await pageContext(), period);
  return <GoalsView key={data.period} data={data} initialId={id} />;
}
