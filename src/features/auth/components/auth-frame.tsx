"use client";

import { ThemeToggle } from "@/components/ui/theme-toggle";
import { cn } from "@/lib/utils";
import { DesktopHero, MobileHero } from "./auth-hero";

/**
 * Giriş ve şifre yenileme ekranlarının ortak iskeleti:
 * masaüstünde solda gün batımı paneli, mobilde üstte marka alanı + alttan yükselen kart.
 */
export function AuthFrame({ children, overlay }: { children: React.ReactNode; overlay?: React.ReactNode }) {
  return (
    <div className="relative min-h-dvh lg:grid lg:grid-cols-[1.08fr_1fr] lg:gap-3 lg:p-3">
      <DesktopHero />
      <MobileHero />

      <main
        className={cn(
          "relative z-10 -mt-8 flex min-h-[calc(56dvh+2rem)] flex-col rounded-t-[2rem] bg-background px-6 pt-8 pb-[max(env(safe-area-inset-bottom),1.5rem)]",
          "shadow-[0_-20px_40px_-20px_rgb(var(--shadow-color)/0.25)]",
          "lg:mt-0 lg:min-h-0 lg:rounded-none lg:bg-transparent lg:px-10 lg:py-6 lg:shadow-none",
        )}
      >
        <div className="hidden justify-end lg:flex">
          <ThemeToggle />
        </div>

        <div className="flex flex-1 items-start justify-center lg:items-center">{children}</div>

        <p className="pt-8 text-center font-mono text-[11px] tracking-wider text-muted-foreground/70 uppercase">
          GÜZEL Teknoloji
        </p>
      </main>

      {overlay}
    </div>
  );
}
