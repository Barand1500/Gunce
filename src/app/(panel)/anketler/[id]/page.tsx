import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { NotFoundCard } from "@/features/projects/components/client-project";
import { SurveyPage } from "@/features/surveys/components/survey-page";
import { surveyDetail } from "@/features/surveys/server";
import { requireModule } from "@/server/modules";
import { pageContext } from "@/server/repo";

type Params = Promise<{ id: string }>;
type Search = Promise<{ yanitla?: string }>;

/** Tek anket: yanıtla ya da sonuçlar. `?yanitla=1` isimli ankette yanıtı düzeltmeyi açar. */
export default function SurveyRoute({ params, searchParams }: { params: Params; searchParams: Search }) {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-12 w-2/3" />
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      }
    >
      <Gate params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Gate({ params, searchParams }: { params: Params; searchParams: Search }) {
  await requireModule("anketler");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const data = id.length <= 64 ? await surveyDetail(await pageContext(), id) : null;
  if (!data)
    return <NotFoundCard href="/anketler" label="Anketler" text="Bu anket bulunamadı ya da sana sorulmamış." />;
  return <SurveyPage key={`${id}-${sp.yanitla ?? ""}`} data={data} answer={sp.yanitla === "1"} />;
}
