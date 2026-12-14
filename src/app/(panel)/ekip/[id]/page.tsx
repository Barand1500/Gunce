import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { MemberView } from "@/features/team/components/member-view";
import { getMember } from "@/server/repo";

export const metadata: Metadata = { title: "Profil" };

export default function Page({ params }: PageProps<"/ekip/[id]">) {
  return (
    <Suspense
      fallback={
        <div className="space-y-5">
          <Skeleton className="h-64 w-full rounded-2xl" />
          <Skeleton className="h-72 w-full rounded-2xl" />
        </div>
      }
    >
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/ekip/[id]">["params"] }) {
  const { id } = await params;
  const data = await getMember(id);
  if (!data) notFound();
  return <MemberView data={data} />;
}
