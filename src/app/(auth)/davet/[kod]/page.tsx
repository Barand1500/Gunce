import type { Metadata } from "next";
import { Suspense } from "react";
import { InviteView } from "@/features/auth/components/invite-view";

export const metadata: Metadata = { title: "Davet" };

/** Davet linki: /davet/<kod>. Kod istek anında okunur (Suspense içinde). */
export default function InvitePage({ params }: PageProps<"/davet/[kod]">) {
  return (
    <Suspense fallback={<div className="min-h-dvh" style={{ background: "var(--sunset-2)" }} />}>
      <Invite params={params} />
    </Suspense>
  );
}

async function Invite({ params }: { params: Promise<{ kod: string }> }) {
  const { kod } = await params;
  // TODO(Aşama 1): kod burada sunucuda doğrulanacak, davet bilgisi `Invite` tablosundan okunacak.
  return <InviteView code={decodeURIComponent(kod)} />;
}
