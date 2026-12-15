"use client";

import { Cappadocia } from "@/components/motion/cappadocia";
import { cn } from "@/lib/utils";

/**
 * Tam genişlik Kapadokya vadisi. Sahne genişliğe göre büyüdüğü için geniş ekranda
 * iki yarım (biri aynalı) yan yana durur: peribacaları dev gibi görünmez, vadi simetrik olur.
 */
export function Valley({
  className,
  sceneClassName,
  delay = 0,
  style,
}: {
  className?: string;
  sceneClassName?: string;
  delay?: number;
  style?: React.CSSProperties;
}) {
  return (
    <div className={cn("pointer-events-none absolute inset-x-0 bottom-0 flex", className)} style={style} aria-hidden>
      <Cappadocia className={cn("h-full w-full lg:w-1/2", sceneClassName)} delay={delay} />
      {/* Aynalı yarım: güneş tek kalsın */}
      <Cappadocia
        className={cn("hidden h-full w-1/2 -scale-x-100 lg:block [&>g:first-of-type]:hidden", sceneClassName)}
        delay={delay + 0.15}
      />
    </div>
  );
}
