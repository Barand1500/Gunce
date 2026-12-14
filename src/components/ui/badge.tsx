import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap [&_svg]:size-3",
  {
    variants: {
      tone: {
        neutral: "bg-muted text-muted-foreground",
        primary: "bg-primary/12 text-primary",
        success: "bg-success/12 text-success",
        warning: "bg-warning/15 text-warning",
        danger: "bg-destructive/12 text-destructive",
        info: "bg-info/12 text-info",
        outline: "border border-border text-muted-foreground",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

export function Badge({
  tone,
  className,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}

/** Projenin CSS rengi: özel renk (palet token'ı / hex) ya da chart-1…5 token'ı */
export function projectColor(p: { color: number; customColor?: string }) {
  return p.customColor || `var(--chart-${p.color})`;
}

/**
 * Proje rengini CSS değişkeni olarak taşır: `style={projectVars(p)}` verilen öğe ve
 * çocukları `bg-(--pc)`, `text-(--pc)` sınıflarıyla rengi kullanır.
 */
export function projectVars(p: { color: number; customColor?: string }) {
  return { "--pc": projectColor(p) } as React.CSSProperties;
}

/** Proje rengi noktası — chart-1…5 token'ı ya da özel renk */
export function ColorDot({ color, custom, className }: { color: number; custom?: string; className?: string }) {
  return (
    <span
      className={cn("inline-block size-2 shrink-0 rounded-full", className)}
      style={{ background: projectColor({ color, customColor: custom }) }}
    />
  );
}
export const projectText = ["", "text-chart-1", "text-chart-2", "text-chart-3", "text-chart-4", "text-chart-5"];
export const projectBg = ["", "bg-chart-1", "bg-chart-2", "bg-chart-3", "bg-chart-4", "bg-chart-5"];
