import type { Metadata } from "next";
import Link from "next/link";
import { GunceLogo } from "@/components/brand/gunce-logo";
import { Aurora } from "@/components/motion/aurora";

export const metadata: Metadata = { title: "Panel" };

/** Geçici sayfa — uygulama kabuğu Aşama 2'de gelecek. */
export default function PanelPlaceholder() {
  return (
    <main className="grain relative flex min-h-dvh flex-col items-center justify-center gap-6 overflow-hidden px-6">
      <Aurora intensity={0.35} />
      <GunceLogo size={48} animated className="relative" />
      <p className="relative font-mono text-xs tracking-[0.3em] text-muted-foreground uppercase">Panel · Aşama 2</p>
      <Link href="/giris" className="relative text-sm font-medium text-primary hover:underline">
        Girişe dön
      </Link>
    </main>
  );
}
