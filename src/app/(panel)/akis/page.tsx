import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { FeedView } from "@/features/reports/components/feed-view";
import { getFeed } from "@/server/repo";

export const metadata: Metadata = { title: "Akış" };

export default function FeedPage() {
  return (
    <Suspense fallback={<FeedSkeleton />}>
      <Feed />
    </Suspense>
  );
}

async function Feed() {
  const data = await getFeed();
  return <FeedView data={data} />;
}

function FeedSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <Skeleton className="h-10 w-40" />
      <Skeleton className="h-9 w-96 rounded-full" />
      {Array.from({ length: 3 }, (_, i) => (
        <Skeleton key={i} className="h-56 rounded-2xl lg:max-w-[calc(100%-304px)]" />
      ))}
    </div>
  );
}
