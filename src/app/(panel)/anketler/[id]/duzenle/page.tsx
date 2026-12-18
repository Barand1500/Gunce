import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Builder } from "@/features/surveys/components/builder";
import { builderData } from "@/features/surveys/server";
import { requireModule } from "@/server/modules";
import { pageContext } from "@/server/repo";

export const metadata: Metadata = { title: "Anketi düzenle" };

type Params = Promise<{ id: string }>;

/** Taslak anketi düzenle (yalnızca sahibi; gönderilmiş anket değiştirilemez). */
export default function EditSurveyPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={null}>
      <Gate params={params} />
    </Suspense>
  );
}

async function Gate({ params }: { params: Params }) {
  await requireModule("anketler");
  const { id } = await params;
  const ctx = await pageContext();
  if (ctx.scope.viewOnly) redirect(`/anketler/${id}`);
  const data = id.length <= 64 ? await builderData(ctx, id) : null;
  if (!data) redirect(`/anketler/${id}`);
  return <Builder key={id} data={data} />;
}
