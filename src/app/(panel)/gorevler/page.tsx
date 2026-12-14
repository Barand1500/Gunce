import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { BoardView } from "@/features/tasks/components/board-view";
import { getBoard } from "@/server/repo";

export const metadata: Metadata = { title: "Görevler" };

export default function TasksPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-5">
          <Skeleton className="h-10 w-48" />
          <div className="flex gap-4">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-[28rem] flex-1 rounded-2xl" />
            ))}
          </div>
        </div>
      }
    >
      <Board />
    </Suspense>
  );
}

async function Board() {
  const data = await getBoard();
  return <BoardView data={data} />;
}
