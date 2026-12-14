"use client";

import { Headphones } from "lucide-react";
import { AvatarArt } from "@/components/avatars/avatar-art";
import { useAvatarId } from "@/components/avatars/avatar-registry";
import { avatarById } from "@/components/avatars/presets";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Avatarı olmayan kişiye sabit bir renk — isimden türetilir, token'lardan seçilir. */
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

export const AVATAR_SIZES = {
  xs: "size-6 text-[10px]",
  sm: "size-8 text-xs",
  md: "size-10 text-sm",
  lg: "size-12 text-base",
  xl: "size-16 text-xl",
  "2xl": "size-24 text-3xl",
};

export function Avatar({
  name,
  size = "md",
  ring,
  avatar,
  className,
}: {
  name: string;
  size?: keyof typeof AVATAR_SIZES;
  /** Durum halkası: rapor girdi (done) / bekliyor (pending) */
  ring?: "done" | "pending";
  /** Belirli bir avatarı zorla (seçicide önizleme için) */
  avatar?: string;
  className?: string;
}) {
  const registered = useAvatarId(name);
  const spec = avatarById(avatar ?? registered);

  return (
    <span
      title={name}
      className={cn(
        "relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full font-semibold tracking-tight select-none",
        AVATAR_SIZES[size],
        !spec && toneFor(name),
        ring === "done" && "ring-2 ring-success ring-offset-2 ring-offset-background",
        ring === "pending" && "outline-2 outline-offset-2 outline-muted-foreground/40 outline-dashed",
        className,
      )}
    >
      {spec ? <AvatarArt spec={spec} className="size-full" /> : initials(name)}
    </span>
  );
}

export function AvatarStack({
  names,
  max = 4,
  size = "sm",
  marked,
}: {
  names: string[];
  max?: number;
  size?: keyof typeof AVATAR_SIZES;
  /** Köşesinde küçük işaret gösterilecek kişiler (örn. odakta 🎧) */
  marked?: string[];
}) {
  const shown = names.slice(0, max);
  const rest = names.length - shown.length;
  return (
    <div className={cn("flex", size === "xs" ? "-space-x-1.5" : "-space-x-2")}>
      {shown.map((n) =>
        marked?.includes(n) ? (
          <span key={n} className="relative inline-flex">
            <Avatar name={n} size={size} className="ring-2 ring-card" />
            <span title="Odakta" className="absolute -right-0.5 -bottom-0.5 grid size-3 place-items-center rounded-full bg-focus text-focus-foreground ring-2 ring-card">
              <Headphones className="size-[7px]" strokeWidth={3} />
            </span>
          </span>
        ) : (
          <Avatar key={n} name={n} size={size} className="ring-2 ring-card" />
        ),
      )}
      {rest > 0 && (
        <span className={cn("grid place-items-center rounded-full bg-muted font-medium text-muted-foreground ring-2 ring-card", AVATAR_SIZES[size])}>
          +{rest}
        </span>
      )}
    </div>
  );
}
