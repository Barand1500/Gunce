import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { ReviewView } from "@/features/review/components/review-view";
import { getReview } from "@/server/repo";

export const metadata: Metadata = { title: "Hızlı onay" };

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-[32rem] w-full max-w-md rounded-3xl" />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  return <ReviewView data={await getReview()} />;
}
