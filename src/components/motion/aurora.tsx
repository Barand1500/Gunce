import { cn } from "@/lib/utils";

/**
 * Gün batımı ışıkları — yavaşça süzülen bulanık renk lekeleri.
 * Saf CSS (JS çalışmaz), GPU dostu. Renkler --sunset-* token'larından gelir.
 */
export function Aurora({ className, intensity = 1 }: { className?: string; intensity?: number }) {
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      <div
        className="absolute -top-1/4 -left-1/4 h-[70%] w-[70%] animate-float rounded-full blur-[90px]"
        style={{ background: "var(--sunset-1)", opacity: 0.55 * intensity }}
      />
      <div
        className="absolute top-1/4 -right-1/4 h-[65%] w-[65%] animate-float-slow rounded-full blur-[100px]"
        style={{ background: "var(--sunset-3)", opacity: 0.45 * intensity }}
      />
      <div
        className="absolute -bottom-1/3 left-1/5 h-[70%] w-[70%] animate-float rounded-full blur-[110px] [animation-delay:-7s]"
        style={{ background: "var(--sunset-4)", opacity: 0.6 * intensity }}
      />
    </div>
  );
}
