import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { ClientMember } from "@/features/team/components/client-member";
import { MemberView } from "@/features/team/components/member-view";
import { getBoard, getMember } from "@/server/repo";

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
  if (data) return <MemberView data={data} />;
  // Sunucuda yoksa bu tarayıcıda eklenmiş olabilir (veritabanı gelene kadar)
  return <ClientMember id={id} base={await getBoard()} />;
}
