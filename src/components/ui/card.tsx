import { cn } from "@/lib/utils";

export function Card({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("rounded-2xl border border-border bg-card shadow-soft", className)} {...props} />;
}

export function CardHeader({
  title,
  icon: Icon,
  action,
  className,
}: {
  title: string;
  icon?: React.ComponentType<{ className?: string }>;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center justify-between gap-3 px-5 pt-5", className)}>
      <h2 className="flex items-center gap-2 font-display text-[1.05rem] font-semibold tracking-tight">
        {Icon && <Icon className="size-4 text-muted-foreground" />}
        {title}
      </h2>
      {action}
    </div>
  );
}
