"use client";

import { MyScene } from "@/components/motion/scenes";
import { cn } from "@/lib/utils";

/**
 * Tam genişlik manzara (kişinin bu tarayıcıda seçtiği şehir). Sahne genişliğe göre büyüdüğü için
 * geniş ekranda iki yarım (biri aynalı) yan yana durur: siluetler dev gibi görünmez, ufuk simetrik olur.
 */
export function Valley({
  className,
  sceneClassName,
  delay = 0,
  night = false,
  style,
}: {
  className?: string;
  sceneClassName?: string;
  delay?: number;
  /** Gece: güneş ve hareketli öğeler yok, pencereler yanık */
  night?: boolean;
  style?: React.CSSProperties;
}) {
  return (
    <div className={cn("pointer-events-none absolute inset-x-0 bottom-0 flex", className)} style={style} aria-hidden>
      <MyScene className={cn("h-full w-full lg:w-1/2", sceneClassName)} delay={delay} night={night} />
      {/* Aynalı yarım: güneş tek kalsın */}
      <MyScene
        className={cn("hidden h-full w-1/2 -scale-x-100 lg:block", sceneClassName)}
        delay={delay + 0.15}
        night={night}
        sun={false}
      />
    </div>
  );
}
