"use client";

import { cn } from "@/lib/utils";
import { grouped, KINDS, type ReleaseItem, type ReleaseKind, type ReleaseTone } from "../model";

export const KIND_TONE: Record<ReleaseKind, string> = {
  new: "bg-primary/12 text-primary",
  improve: "bg-info/12 text-info",
  fix: "bg-warning/15 text-warning",
};

/** Notun maddeleri — müşteriye (emoji başlık, sade dil) ya da teknik (numara, etiket, kişi) */
export function ReleaseBody({
  items,
  tone,
  nameOf,
  className,
}: {
  items: ReleaseItem[];
  tone: ReleaseTone;
  nameOf: (id: string) => string;
  className?: string;
}) {
  const groups = grouped(items);
  if (!groups.length) {
    return <p className={cn("text-sm text-muted-foreground", className)}>Henüz madde seçilmedi.</p>;
  }
  return (
    <div className={cn("space-y-3.5", className)}>
      {groups.map((g) => (
        <section key={g.kind}>
          <h4 className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground">
            {tone === "customer" ? (
              <>
                <span aria-hidden>{KINDS[g.kind].emoji}</span>
                {KINDS[g.kind].customer}
              </>
            ) : (
              <span className={cn("rounded-md px-1.5 py-0.5 font-mono text-[0.68rem] uppercase", KIND_TONE[g.kind])}>
                {KINDS[g.kind].tech}
              </span>
            )}
          </h4>
          <ul className="space-y-1.5">
            {g.items.map((i, n) => (
              <li key={i.taskId ?? `${g.kind}-${n}`} className="flex gap-2 text-sm leading-snug">
                <span aria-hidden className="mt-[0.45rem] size-1.5 shrink-0 rounded-full bg-muted-foreground/40" />
                <span className="min-w-0">
                  <span className="font-medium text-foreground">{i.title}</span>
                  {tone === "customer" && i.note && <span className="text-muted-foreground"> — {i.note}</span>}
                  {tone === "tech" && (
                    <span className="ml-1.5 inline-flex flex-wrap items-center gap-1 align-middle font-mono text-[0.68rem] text-muted-foreground">
                      {i.taskId && <span>#{i.taskId}</span>}
                      {i.tags.map((t) => (
                        <span key={t} className="rounded bg-muted px-1">
                          {t}
                        </span>
                      ))}
                      {i.assigneeId && <span className="font-sans">· {nameOf(i.assigneeId)}</span>}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Müşteriye / Teknik anahtarı */
export function ToneSwitch({
  value,
  onChange,
  size = "md",
}: {
  value: ReleaseTone;
  onChange: (t: ReleaseTone) => void;
  size?: "sm" | "md";
}) {
  const opts: { id: ReleaseTone; label: string }[] = [
    { id: "customer", label: "Müşteriye" },
    { id: "tech", label: "Teknik" },
  ];
  return (
    <div role="radiogroup" aria-label="Dil" className="inline-flex rounded-full bg-muted p-0.5">
      {opts.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={cn(
            "rounded-full font-medium transition-colors",
            size === "sm" ? "px-2.5 py-1 text-[0.7rem]" : "px-3.5 py-1.5 text-xs",
            value === o.id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
