"use client";

import { Search } from "lucide-react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { GunceLogo } from "@/components/brand/gunce-logo";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/stores/workspace";
import { activeNav } from "./nav";
import { NotificationsButton } from "./notifications";
import { useShell } from "./shell-context";

/** Masaüstü üst bar: arama (Ctrl+K) ve bildirimler. */
export function Topbar() {
  const setPalette = useWorkspace((s) => s.setPalette);

  return (
    <header className="sticky top-0 z-30 hidden h-[4.5rem] items-center justify-end gap-3 px-8 lg:flex">
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-background via-background/85 to-transparent" />
      <button
        onClick={() => setPalette(true)}
        className="relative flex h-10 w-72 items-center gap-2.5 rounded-full border border-border bg-glass px-4 text-sm text-muted-foreground backdrop-blur-md transition-colors hover:border-muted-foreground/30 hover:text-foreground"
      >
        <Search className="size-4" />
        <span className="flex-1 text-left">Ara veya git…</span>
        <kbd className="rounded-md border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px]">Ctrl K</kbd>
      </button>
      <NotificationsButton className="relative" />
    </header>
  );
}

/** Mobil üst bar: kompakt, cam efektli. */
export function MobileHeader() {
  const pathname = usePathname();
  const current = activeNav(pathname);
  const { viewer } = useShell();
  const setPalette = useWorkspace((s) => s.setPalette);

  return (
    <header
      className={cn(
        "sticky top-0 z-30 flex items-center gap-3 border-b border-border/60 bg-glass px-4 pt-[max(env(safe-area-inset-top),0.75rem)] pb-3 backdrop-blur-xl lg:hidden",
      )}
    >
      <Link href="/panel" aria-label={current?.label ?? "Günce"} className="flex-1">
        <GunceLogo size={26} />
      </Link>
      <button
        onClick={() => setPalette(true)}
        aria-label="Ara"
        className="grid size-10 place-items-center rounded-full border border-border bg-glass"
      >
        <Search className="size-[18px]" />
      </button>
      <NotificationsButton />
      <Avatar name={viewer.name} size="sm" />
    </header>
  );
}
