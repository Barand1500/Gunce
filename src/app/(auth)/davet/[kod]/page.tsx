import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { InviteView } from "@/features/auth/components/invite-view";
import { lookupInvite } from "@/server/auth/invites";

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
  // Geçerlilik "şu an"a göre hesaplanır: her istekte taze
  await connection();
  const code = decodeURIComponent(kod);
  // Kod sunucuda doğrulanır (imza / tek kullanımlık kayıt); kullanılmış davet "bulunamadı" sayılır.
  const found = await lookupInvite(code);
  const lookup = found.status === "used" ? ({ status: "invalid" } as const) : found;
  return <InviteView code={code} lookup={lookup} />;
}
