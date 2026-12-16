"use client";

import { ArrowUpRight, Bell, Lock, Users } from "lucide-react";
import { motion } from "motion/react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { shortDay } from "../dates";
import { LAYERS, type CalItem, type LayerId } from "../types";

/** Katman çipleri: Notlarım · Şirket · Toplantılar · Görevler · Maaş · Tatiller */
export function LayerChips({
  isOn,
  toggle,
  counts,
  hide = [],
}: {
  isOn: (id: LayerId) => boolean;
  toggle: (id: LayerId) => void;
  counts?: Partial<Record<LayerId, number>>;
  /** Gösterilmeyecek katmanlar (ör. Masam modülü kapalıysa "desk") */
  hide?: LayerId[];
}) {
  return (
    <div className="-mx-1 flex scrollbar-none gap-1.5 overflow-x-auto px-1 py-0.5" role="group" aria-label="Katmanlar">
      {LAYERS.filter((l) => !hide.includes(l.id)).map((l) => {
        const on = isOn(l.id);
        return (
          <button
            key={l.id}
            type="button"
            aria-pressed={on}
            title={l.hint}
            onClick={() => toggle(l.id)}
            className={cn(
              "flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition-all",
              on
                ? "shadow-soft border-border bg-card text-foreground"
                : "border-dashed border-border text-muted-foreground/70 hover:text-foreground",
            )}
          >
            <span
              className={cn("size-2.5 rounded-full transition-transform", !on && "scale-75 opacity-40")}
              style={{ background: l.color }}
            />
            {l.label}
            {(l.id === "personal" || l.id === "desk") && <Lock className="size-3 opacity-60" />}
            {counts?.[l.id] ? <span className="text-xs text-muted-foreground tabular-nums">{counts[l.id]}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

/** Kâğıt üzerindeki küçük yapışkan not (ay görünümü) */
export function MiniSticky({
  item,
  wiggle,
  onClick,
}: {
  item: CalItem;
  wiggle?: boolean;
  onClick?: (rect: DOMRect) => void;
}) {
  const tilt = tiltOf(item.id);
  const reduce = useReducedMotion();
  return (
    <motion.button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick?.((e.currentTarget.closest("[role=gridcell]") ?? e.currentTarget).getBoundingClientRect());
      }}
      data-cal-item={item.id}
      className={cn(
        "relative block w-full truncate rounded-[3px] px-1.5 pt-1.5 pb-1 text-left text-[11px] leading-tight font-medium text-[var(--sticky-ink)]",
        "shadow-[0_1px_1px_rgb(0_0_0/0.08),0_3px_6px_-3px_rgb(0_0_0/0.25)] transition-transform hover:z-[1] hover:-translate-y-px",
      )}
      style={{ background: item.color }}
      initial={false}
      animate={{ rotate: wiggle && !reduce ? [tilt, tilt - 7, tilt + 6, tilt - 4, tilt + 2, tilt] : tilt }}
      transition={wiggle ? { duration: 0.7, ease: "easeInOut" } : { duration: 0 }}
    >
      <span
        aria-hidden
        className="absolute -top-[3px] left-1/2 size-[7px] -translate-x-1/2 rounded-full bg-[var(--pin)] shadow-[0_1px_1px_rgb(0_0_0/0.3)]"
      />
      {item.time && <span className="mr-1 tabular-nums opacity-70">{item.time}</span>}
      {item.title}
    </motion.button>
  );
}

/** İnce çizgi kayıt (şirket, toplantı, görev) */
export function Line({ item, onClick }: { item: CalItem; onClick?: (rect: DOMRect) => void }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick?.((e.currentTarget.closest("[role=gridcell]") ?? e.currentTarget).getBoundingClientRect());
      }}
      data-cal-item={item.id}
      className="flex w-full min-w-0 items-center gap-1 rounded-[4px] border-l-[3px] py-[1px] pr-1 pl-1 text-left text-[11px] leading-[1.35] transition-colors hover:bg-[color-mix(in_srgb,var(--paper-ink)_6%,transparent)]"
      style={{ borderColor: item.color }}
    >
      {item.time && <span className="shrink-0 tabular-nums opacity-60">{item.time}</span>}
      {item.icon && !item.time && <span className="shrink-0 text-[10px] opacity-70">{item.icon}</span>}
      <span className={cn("truncate", item.icon === "✓" && "line-through opacity-60")}>{item.title}</span>
    </button>
  );
}

/** Maaş günü mührü — yalnızca gün, tutar yok */
export function PayStamp({ className }: { className?: string }) {
  return (
    <span
      title="Maaş günü"
      className={cn(
        "pointer-events-none inline-flex shrink-0 rotate-[-9deg] items-center gap-0.5 rounded-[4px] border-[1.5px] border-success px-1 py-px text-[10px] leading-none font-bold whitespace-nowrap text-success",
        className,
      )}
    >
      💸 Maaş
    </span>
  );
}

/** Liste satırı (bugün paneli, gün kartı, ajanda) */
export function ItemRow({
  item,
  onOpen,
  tone = "default",
}: {
  item: CalItem;
  onOpen?: (i: CalItem, rect: DOMRect) => void;
  tone?: "default" | "onPrimary";
}) {
  const onPrimary = tone === "onPrimary";
  const content = (
    <>
      <span
        className={cn(
          "w-12 shrink-0 pt-[3px] text-[11px] whitespace-nowrap tabular-nums",
          onPrimary ? "opacity-75" : "text-muted-foreground",
        )}
      >
        {item.time ?? "tüm gün"}
      </span>
      <span
        className="mt-[5px] size-2 shrink-0 rounded-full"
        style={{ background: onPrimary ? "currentColor" : item.color, opacity: onPrimary ? 0.8 : 1 }}
      />
      <span className="min-w-0 flex-1">
        <span className={cn("block truncate text-sm font-medium", item.icon === "✓" && "line-through opacity-60")}>
          {item.icon && item.layer !== "personal" ? <span className="mr-1">{item.icon}</span> : null}
          {item.title}
        </span>
        {(item.by || item.endTime || item.layer === "personal" || item.event?.remindAt || item.day !== item.endDay) && (
          <span className={cn("flex items-center gap-1.5 text-xs", onPrimary ? "opacity-75" : "text-muted-foreground")}>
            {item.layer === "personal" && (
              <>
                <Lock className="size-3" /> Yalnızca sen
              </>
            )}
            {item.by && (
              <>
                <Users className="size-3" /> {item.by} ekledi
              </>
            )}
            {item.endTime && (
              <span className="tabular-nums">
                {item.by || item.layer === "personal" ? "· " : ""}
                {item.time}–{item.endTime}
              </span>
            )}
            {item.day !== item.endDay && (
              <span className="tabular-nums">
                {item.by || item.layer === "personal" ? "· " : ""}
                {shortDay(item.day)} – {shortDay(item.endDay)}
              </span>
            )}
            {item.event?.remindAt && <Bell className="size-3" aria-label="Hatırlatma var" />}
          </span>
        )}
      </span>
      {item.href && <ArrowUpRight className="mt-0.5 size-4 shrink-0 opacity-50" />}
    </>
  );
  const cls = cn(
    "flex w-full items-start gap-2.5 rounded-xl px-2 py-1.5 text-left transition-colors",
    onPrimary ? "hover:bg-white/10" : "hover:bg-muted/70",
  );
  if (item.href && item.auto)
    return (
      <Link href={item.href} className={cls}>
        {content}
      </Link>
    );
  return (
    <button type="button" className={cls} onClick={(e) => onOpen?.(item, e.currentTarget.getBoundingClientRect())}>
      {content}
    </button>
  );
}

/** Kimliğe göre kararlı küçük eğim (−2.5…2.5°) */
export function tiltOf(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return ((Math.abs(h) % 50) - 25) / 10;
}
