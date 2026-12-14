"use client";

import { AnimatePresence, motion } from "motion/react";
import { useId } from "react";
import { cn } from "@/lib/utils";
import { grouped, itemKey, KINDS, type ReleaseItem, type ReleaseKind, type ReleaseTone } from "../model";

export const KIND_TONE: Record<ReleaseKind, string> = {
  new: "bg-primary/12 text-primary",
  improve: "bg-info/12 text-info",
  fix: "bg-warning/15 text-warning",
};

export const KIND_DOT: Record<ReleaseKind, string> = {
  new: "bg-primary",
  improve: "bg-info",
  fix: "bg-warning",
};

/** Notun başındaki müşteriye kısa not */
export function ReleaseIntro({ text, className }: { text?: string; className?: string }) {
  if (!text?.trim()) return null;
  return (
    <p
      className={cn(
        "border-l-2 border-[var(--pc,var(--color-primary))] pl-3 font-serif text-[0.95rem] leading-relaxed text-foreground/80 italic",
        className,
      )}
    >
      {text.trim()}
    </p>
  );
}

/**
 * Notun maddeleri — müşteriye (emoji başlık, sade dil) ya da teknik (numara, etiket, kişi).
 * `live` açıkken madde eklenip çıkarıldıkça yumuşakça kayar (önizleme için).
 */
export function ReleaseBody({
  items,
  tone,
  nameOf,
  className,
  live = false,
  empty,
}: {
  items: ReleaseItem[];
  tone: ReleaseTone;
  nameOf: (id: string) => string;
  className?: string;
  live?: boolean;
  empty?: React.ReactNode;
}) {
  const groups = grouped(items);
  if (!groups.length) {
    return <>{empty ?? <p className={cn("text-sm text-muted-foreground", className)}>Henüz madde seçilmedi.</p>}</>;
  }
  const rise = live
    ? {
        initial: { opacity: 0, y: 6, filter: "blur(3px)" },
        animate: { opacity: 1, y: 0, filter: "blur(0px)" },
        exit: { opacity: 0, x: -8, transition: { duration: 0.15 } },
        transition: { type: "spring" as const, stiffness: 420, damping: 32 },
      }
    : {};
  return (
    <div className={cn("space-y-3.5", className)}>
      <AnimatePresence initial={false} mode="popLayout">
        {groups.map((g) => (
          <motion.section key={g.kind} layout={live} {...rise}>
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
              <AnimatePresence initial={false} mode="popLayout">
                {g.items.map((i, n) => (
                  <motion.li key={itemKey(i, n)} layout={live} {...rise} className="flex gap-2 text-sm leading-snug">
                    <span aria-hidden className="mt-[0.45rem] size-1.5 shrink-0 rounded-full bg-muted-foreground/40" />
                    <span className="min-w-0">
                      <span className="font-medium text-foreground">{i.title}</span>
                      {tone === "customer" && i.note && <span className="text-muted-foreground"> — {i.note}</span>}
                      {tone === "tech" && (
                        <span className="ml-1.5 inline-flex flex-wrap items-center gap-1 align-middle font-mono text-[0.68rem] text-muted-foreground">
                          {i.taskId && <span>#{i.taskId}</span>}
                          {i.custom && <span className="rounded bg-accent px-1 text-accent-foreground">elle</span>}
                          {i.tags.map((t) => (
                            <span key={t} className="rounded bg-muted px-1">
                              {t}
                            </span>
                          ))}
                          {i.assigneeId && <span className="font-sans">· {nameOf(i.assigneeId)}</span>}
                        </span>
                      )}
                    </span>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          </motion.section>
        ))}
      </AnimatePresence>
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
  const uid = useId();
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
            "relative rounded-full font-medium transition-colors",
            size === "sm" ? "px-2.5 py-1 text-[0.7rem]" : "px-3.5 py-1.5 text-xs",
            value === o.id ? "text-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {value === o.id && (
            <motion.span
              layoutId={`tone-${uid}`}
              className="absolute inset-0 rounded-full bg-card shadow-sm"
              transition={{ type: "spring", stiffness: 500, damping: 38 }}
            />
          )}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  );
}
