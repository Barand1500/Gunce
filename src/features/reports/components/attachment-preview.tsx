import { FileText, Play } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Attachment } from "@/server/types";

/**
 * Ek önizlemesi. Gerçek dosyada (url) görseli/videoyu gösterir; örnek veride
 * görsel olmadığı için ekran görüntüsü yerine token renkleriyle çizilmiş
 * minyatür arayüzler kullanılır.
 */
export function AttachmentPreview({ a, className }: { a: Attachment; className?: string }) {
  if (a.url && a.kind === "IMAGE")
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={a.url} alt={a.name} className={cn("size-full object-cover", className)} />;
  if (a.url && a.kind === "VIDEO")
    return <video src={a.url} muted playsInline className={cn("size-full object-cover", className)} />;
  if (a.kind === "FILE")
    return (
      <div className={cn("grid size-full place-items-center bg-muted", className)}>
        <FileText className="size-7 text-muted-foreground" />
      </div>
    );

  return (
    <div className={cn("relative size-full overflow-hidden bg-secondary", className)}>
      <MockScreen kind={a.preview ?? "dashboard"} />
      {a.kind === "VIDEO" && (
        <div className="absolute inset-0 grid place-items-center bg-foreground/15">
          <span className="grid size-10 place-items-center rounded-full bg-card/90 shadow-soft">
            <Play className="ml-0.5 size-4 fill-foreground text-foreground" />
          </span>
        </div>
      )}
    </div>
  );
}

function MockScreen({ kind }: { kind: NonNullable<Attachment["preview"]> }) {
  if (kind === "mobile")
    return (
      <div className="absolute inset-0 grid place-items-center">
        <div className="flex h-[88%] w-[38%] flex-col gap-1.5 rounded-xl border-4 border-foreground/80 bg-card p-1.5">
          <div className="h-3 rounded bg-chart-4/60" />
          <div className="grid flex-1 grid-cols-2 gap-1">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="rounded bg-muted" />
            ))}
          </div>
          <div className="h-3 rounded-full bg-primary/70" />
        </div>
      </div>
    );
  if (kind === "code")
    return (
      <div className="absolute inset-0 space-y-1.5 bg-black/85 p-3">
        {[70, 45, 85, 30, 60, 50, 75].map((w, i) => (
          <div key={i} className="flex gap-1.5" style={{ paddingLeft: (i % 3) * 8 }}>
            <div className="h-1.5 rounded-full bg-chart-1/80" style={{ width: `${w * 0.3}%` }} />
            <div className="h-1.5 rounded-full bg-chart-3/70" style={{ width: `${w * 0.5}%` }} />
          </div>
        ))}
      </div>
    );
  if (kind === "chart")
    return (
      <div className="absolute inset-0 flex flex-col gap-2 bg-card p-3">
        <div className="h-2 w-1/3 rounded-full bg-muted-foreground/30" />
        <div className="flex flex-1 items-end gap-1.5">
          {[40, 65, 50, 80, 60, 92, 70].map((h, i) => (
            <div key={i} className="flex-1 rounded-t bg-chart-3/70" style={{ height: `${h}%` }} />
          ))}
        </div>
      </div>
    );
  return (
    <div className="absolute inset-0 flex gap-1.5 bg-background p-2">
      <div className="w-1/5 space-y-1 rounded bg-card p-1">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className={cn("h-1.5 rounded-full", i === 0 ? "bg-primary/70" : "bg-muted")} />
        ))}
      </div>
      <div className="flex flex-1 flex-col gap-1.5">
        <div className="grid grid-cols-3 gap-1.5">
          {["bg-chart-1/70", "bg-chart-3/70", "bg-chart-4/70"].map((c) => (
            <div key={c} className="h-6 rounded bg-card p-1">
              <div className={cn("h-1.5 w-1/2 rounded-full", c)} />
            </div>
          ))}
        </div>
        <div className="flex-1 rounded bg-card p-1.5">
          <svg viewBox="0 0 100 30" className="size-full" preserveAspectRatio="none">
            <path d="M0 25 L15 18 L30 21 L45 10 L60 14 L75 6 L100 9" fill="none" stroke="var(--primary)" strokeWidth="2" />
          </svg>
        </div>
      </div>
    </div>
  );
}
