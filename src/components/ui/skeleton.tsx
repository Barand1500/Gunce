import { cn } from "@/lib/utils";

/** Yükleme iskeleti — boş spinner yerine, gelecek içeriğin şeklinde ışıltılı bloklar. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "animate-shimmer rounded-lg bg-[length:200%_100%]",
        "bg-[linear-gradient(90deg,var(--muted)_0%,color-mix(in_srgb,var(--muted)_40%,var(--card))_50%,var(--muted)_100%)]",
        className,
      )}
    />
  );
}
