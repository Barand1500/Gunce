import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { AccountView } from "@/features/account/components/account-view";
import { lastLogin, otherSessions, passwordChangedAt } from "@/features/account/data";
import { getMember, getViewer } from "@/server/repo";

export const metadata: Metadata = { title: "Hesabım" };

export default function AccountPage() {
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
      <Content />
    </Suspense>
  );
}

async function Content() {
  // Yalnızca oturumdaki kişinin hesabı
  const viewer = await getViewer();
  const member = (await getMember(viewer.id))!;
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
