import { cn } from "@/lib/utils";
import { initials } from "@/lib/format";

/** Kişiye sabit bir renk — isimden türetilir, token'lardan seçilir. */
const TONES = [
  "bg-chart-1/15 text-chart-1",
  "bg-chart-3/15 text-chart-3",
  "bg-chart-4/15 text-chart-4",
  "bg-chart-5/15 text-chart-5",
  "bg-accent/30 text-accent-foreground dark:text-accent",
];

function toneFor(seed: string) {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return TONES[h % TONES.length];
}

const SIZES = {
  xs: "size-6 text-[10px]",
  sm: "size-8 text-xs",
  md: "size-10 text-sm",
  lg: "size-12 text-base",
  xl: "size-16 text-xl",
};

export function Avatar({
  name,
  size = "md",
  ring,
  className,
}: {
  name: string;
  size?: keyof typeof SIZES;
  /** Durum halkası: rapor girdi (done) / bekliyor (pending) */
  ring?: "done" | "pending";
  className?: string;
}) {
  return (
    <span
      title={name}
      className={cn(
        "relative inline-grid shrink-0 place-items-center rounded-full font-semibold tracking-tight select-none",
        SIZES[size],
        toneFor(name),
        ring === "done" && "ring-2 ring-success ring-offset-2 ring-offset-background",
        ring === "pending" && "outline-2 outline-offset-2 outline-muted-foreground/40 outline-dashed",
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}

export function AvatarStack({ names, max = 4, size = "sm" }: { names: string[]; max?: number; size?: keyof typeof SIZES }) {
  const shown = names.slice(0, max);
  const rest = names.length - shown.length;
  return (
    <div className={cn("flex", size === "xs" ? "-space-x-1" : "-space-x-2")}>
      {shown.map((n) => (
        <Avatar key={n} name={n} size={size} className="ring-2 ring-card" />
      ))}
      {rest > 0 && (
        <span className={cn("grid place-items-center rounded-full bg-muted font-medium text-muted-foreground ring-2 ring-card", SIZES[size])}>
          +{rest}
        </span>
      )}
    </div>
  );
}
