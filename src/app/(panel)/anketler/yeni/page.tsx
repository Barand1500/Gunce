import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Builder } from "@/features/surveys/components/builder";
import { builderData } from "@/features/surveys/server";
import { requireModule } from "@/server/modules";
import { pageContext } from "@/server/repo";

export const metadata: Metadata = { title: "Yeni anket" };

type Search = { sablon?: string };

/** Yeni anket. `?sablon=nabiz|etkinlik|ogle|toplanti|bos` doğrudan o şablonla açar. */
export default function NewSurveyPage({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <Suspense fallback={null}>
      <Gate searchParams={searchParams} />
    </Suspense>
  );
}

async function Gate({ searchParams }: { searchParams: Promise<Search> }) {
  await requireModule("anketler");
  const ctx = await pageContext();
  if (ctx.scope.viewOnly) redirect("/anketler");
  const data = await builderData(ctx);
  if (!data) redirect("/anketler");
  const sp = await searchParams;
  return <Builder data={data} template={typeof sp.sablon === "string" ? sp.sablon : undefined} />;
}
