"use client";

import { motion } from "motion/react";
import { Clock } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { ColorDot } from "@/components/ui/badge";
import { clockHours, formatDuration, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Project, ScheduleBlock, User } from "@/server/types";
import { DAY_END, DAY_START, KINDS } from "../kinds";

/**
 * Kişi × saat zaman çizelgesi (masaüstü).
 * Satırlar kişiler, sütunlar 09:00–18:00. Turuncu çizgi "şimdi"yi gösterir.
 */
export function Timeline({
  users,
  blocks,
  projects,
  now,
  hourWidth = 110,
  compact = false,
  highlightId,
  onSelect,
}: {
  users: User[];
  blocks: ScheduleBlock[];
  projects: Project[];
  now: string;
  hourWidth?: number;
  compact?: boolean;
  highlightId?: string;
  onSelect?: (b: ScheduleBlock) => void;
}) {
  const hours = Array.from({ length: DAY_END - DAY_START + 1 }, (_, i) => DAY_START + i);
  const nowH = clockHours(now);
  const nowX = (nowH - DAY_START) * hourWidth;
  const showNow = nowH >= DAY_START && nowH <= DAY_END;
  const rowH = compact ? 54 : 68;
  const leftW = compact ? 176 : 220;
  const projectOf = (id?: string) => projects.find((p) => p.id === id);
  const width = (DAY_END - DAY_START) * hourWidth;

  return (
    <div className="relative overflow-x-auto overscroll-x-contain rounded-2xl border border-border bg-card">
      <div style={{ width: width + leftW + 24 }} className="relative">
        {/* Saat ekseni */}
        <div className="sticky top-0 z-20 flex h-11 border-b border-border bg-card/95 backdrop-blur">
          <div style={{ width: leftW }} className="sticky left-0 z-10 flex shrink-0 items-center border-r border-border bg-card px-4 text-xs font-semibold">
            Ekip
          </div>
          <div className="relative flex-1">
            {hours.map((h) => (
              <span
                key={h}
                className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 font-mono text-[11px] text-muted-foreground"
                style={{ left: (h - DAY_START) * hourWidth + 12 }}
              >
                {String(h).padStart(2, "0")}:00
              </span>
            ))}
          </div>
        </div>

        {/* Satırlar */}
        <div className="relative">
          {/* Izgara çizgileri */}
          <div className="pointer-events-none absolute inset-y-0 right-0" style={{ left: leftW + 12 }}>
            {hours.map((h) => (
              <span key={h} className="absolute inset-y-0 w-px bg-border/70" style={{ left: (h - DAY_START) * hourWidth }} />
            ))}
            {hours.slice(0, -1).map((h) => (
              <span key={`h${h}`} className="absolute inset-y-0 w-px bg-border/30" style={{ left: (h - DAY_START + 0.5) * hourWidth }} />
            ))}
          </div>

          {users.map((u, ui) => {
            const mine = blocks.filter((b) => b.userId === u.id);
            const focus = mine.filter((b) => b.kind === "FOCUS").reduce((a, b) => a + Date.parse(b.end) - Date.parse(b.start), 0);
            return (
              <div key={u.id} className="flex border-b border-border/70 last:border-0" style={{ height: rowH }}>
                <div
                  style={{ width: leftW }}
                  className={cn(
                    "sticky left-0 z-10 flex shrink-0 items-center gap-2.5 border-r border-border bg-card px-4",
                    highlightId === u.id && "bg-primary/5",
                  )}
                >
                  <Avatar name={u.name} size={compact ? "sm" : "md"} />
                  <div className="min-w-0 leading-tight">
                    <p className="truncate text-sm font-medium">{u.name}</p>
                    {!compact && (
                      <p className="flex items-center gap-1 truncate text-[11px] text-muted-foreground">
                        <Clock className="size-3" /> {formatDuration(focus)} odak
                      </p>
                    )}
                  </div>
                </div>
                <div className="relative flex-1" style={{ marginLeft: 12 }}>
                  {mine.map((b, bi) => {
                    const s = clockHours(b.start);
                    const e = clockHours(b.end);
                    const k = KINDS[b.kind];
                    const past = Date.parse(b.end) < Date.parse(now);
                    const live = Date.parse(b.start) <= Date.parse(now) && !past;
                    const w = (e - s) * hourWidth - 4;
                    const p = projectOf(b.projectId);
                    return (
                      <motion.button
                        key={b.id}
                        type="button"
                        onClick={() => onSelect?.(b)}
                        initial={{ opacity: 0, scaleX: 0.6 }}
                        animate={{ opacity: past ? 0.55 : 1, scaleX: 1 }}
                        transition={{ delay: 0.03 * ui + 0.02 * bi, type: "spring", stiffness: 260, damping: 26 }}
                        whileHover={{ y: -2 }}
                        title={`${b.title} · ${formatTime(b.start)}–${formatTime(b.end)}`}
                        className={cn(
                          "absolute top-1.5 bottom-1.5 origin-left overflow-hidden rounded-lg border-l-[3px] px-2 text-left transition-shadow hover:shadow-soft",
                          k.block,
                          live && "ring-1 ring-primary/50",
                        )}
                        style={{ left: (s - DAY_START) * hourWidth + 2, width: w }}
                      >
                        {live && <span className="absolute top-1.5 right-1.5 size-1.5 animate-pulse rounded-full bg-primary" />}
                        <p className={cn("truncate pt-1.5 text-xs font-semibold", k.text, compact && "pt-1")}>{b.title}</p>
                        {w > 70 && (
                          <p className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] text-muted-foreground">
                            <span className="font-mono">{formatTime(b.start)}</span>
                            {p && !compact && (
                              <>
                                <ColorDot color={p.color} className="size-1.5" />
                                <span className="truncate">{p.name}</span>
                              </>
                            )}
                          </p>
                        )}
                      </motion.button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Şimdi çizgisi */}
          {showNow && (
            <div className="pointer-events-none absolute inset-y-0 z-[5] w-px bg-primary" style={{ left: leftW + 12 + nowX }}>
              <span className="absolute -top-1 -left-[3px] size-[7px] rounded-full bg-primary" />
            </div>
          )}
        </div>
        {showNow && (
          <span
            className="absolute top-2 z-30 -translate-x-1/2 rounded-md bg-primary px-1.5 py-0.5 font-mono text-[10px] font-semibold text-primary-foreground shadow-soft"
            style={{ left: leftW + 12 + nowX }}
            suppressHydrationWarning
          >
            Şimdi {formatTime(now)}
          </span>
        )}
      </div>
    </div>
  );
}
