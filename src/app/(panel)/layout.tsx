import { Suspense } from "react";
import { GunceMark } from "@/components/brand/gunce-logo";
import { AppShell } from "@/components/shell/app-shell";
import { getShellData } from "@/server/repo";

/** Giriş sonrası tüm ekranların ortak kabuğu (yan menü, üst bar, mobil alt menü). */
export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<ShellFallback />}>
      <ShellLoader>{children}</ShellLoader>
    </Suspense>
  );
}

async function ShellLoader({ children }: { children: React.ReactNode }) {
  const shell = await getShellData();
  return <AppShell shell={shell}>{children}</AppShell>;
}

function ShellFallback() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <GunceMark size={44} animated />
    </div>
  );
}
