import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { AccountView } from "@/features/account/components/account-view";
import { lastLogin, otherSessions, passwordChangedAt } from "@/features/account/data";
import { getMember, getViewer } from "@/server/repo";

export const metadata: Metadata = { title: "Hesabım" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function AccountPage({ searchParams }: Props) {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-[22rem] rounded-2xl" />
          <div className="grid gap-6 lg:grid-cols-12">
            <Skeleton className="h-96 rounded-2xl lg:col-span-7" />
            <Skeleton className="h-96 rounded-2xl lg:col-span-5" />
          </div>
        </div>
      }
    >
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ searchParams }: Props) {
  // ⚠️ GEÇİCİ: giriş sistemi gelene kadar `?as=u-ahmet` ile başka birinin hesabı önizlenir.
  // TODO(Aşama 1): yalnızca oturumdaki kişi.
  const { as } = await searchParams;
  const viewer = await getViewer();
  const member = (typeof as === "string" && (await getMember(as))) || (await getMember(viewer.id))!;
  const { user, heat, now } = member;

  return (
    <AccountView
      user={user}
      now={now}
      trail={{
        days: heat.days.slice(-84).map((d) => d.count),
        active: heat.active,
        streak: heat.streak,
        longest: heat.longest,
      }}
      sessions={otherSessions(user.id, now)}
      lastLogin={lastLogin(user.id, now)}
      pwChangedAt={passwordChangedAt(user.id, now)}
    />
  );
}
