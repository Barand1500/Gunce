import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { SurveysView } from "@/features/surveys/components/surveys-view";
import { surveysHome, type Tab } from "@/features/surveys/server";
import { requireModule } from "@/server/modules";
import { pageContext } from "@/server/repo";

export const metadata: Metadata = { title: "Anketler" };

type Search = { sekme?: string };

/** Anketler — sana sorulanlar, gönderdiklerin, bitenler. `?sekme=gonderdiklerin|biten` */
export default function SurveysPage({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-12 w-56" />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <Skeleton className="h-36 rounded-2xl" />
            <Skeleton className="h-36 rounded-2xl" />
          </div>
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      }
    >
      <Gate searchParams={searchParams} />
    </Suspense>
  );
}

async function Gate({ searchParams }: { searchParams: Promise<Search> }) {
  await requireModule("anketler");
  const sp = await searchParams;
  const tab: Tab | null =
    sp.sekme === "gonderdiklerin"
      ? "sent"
      : sp.sekme === "biten"
        ? "done"
        : sp.sekme === "yanitladiklarin"
          ? "inbox"
          : null;
  return <SurveysView data={await surveysHome(await pageContext(), tab)} />;
}
