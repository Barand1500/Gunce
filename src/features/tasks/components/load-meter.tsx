import { cn } from "@/lib/utils";
import { loadLevel, loadText, type Load } from "../workload";

/** Şerit 8 açık işte dolar (daha fazlası da dolu görünür) */
const FULL = 8;

/**
 * Kişi satırının sağında küçük bir doluluk şeridi + açık iş sayısı.
 * Öncelik çubuklarıyla karışmasın diye yatay; yoğunsa (7+) sıcak renk, gecikmiş varsa sayının yanında nokta.
 */
export function LoadMeter({ load, className }: { load?: Load; className?: string }) {
  const l = load ?? { open: 0, overdue: 0 };
  const heavy = loadLevel(l.open) === 3;
  return (
    <span
      title={loadText(l)}
      aria-label={loadText(l)}
      className={cn("flex shrink-0 items-center gap-1.5 text-[11px] text-muted-foreground tabular-nums", className)}
    >
      <span aria-hidden className="h-1 w-7 overflow-hidden rounded-full bg-foreground/10">
        <span
          className={cn("block h-full rounded-full", heavy ? "bg-warning" : "bg-foreground/45")}
          style={{ width: `${Math.min(1, l.open / FULL) * 100}%` }}
        />
      </span>
      <span className="relative min-w-3 text-right">
        {l.open}
        {l.overdue > 0 && <span className="absolute -top-0.5 -right-1.5 size-1.5 rounded-full bg-destructive" />}
      </span>
    </span>
  );
}
