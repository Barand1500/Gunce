import type { Metadata } from "next";
import { Suspense } from "react";
import { MeetView } from "@/features/meet/components/meet-view";

export const metadata: Metadata = { title: "Toplantı" };

export default function ToplantiPage() {
  return (
    <Suspense fallback={null}>
      <MeetView />
    </Suspense>
  );
}
