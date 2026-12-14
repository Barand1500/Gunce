"use client";

import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight, Clock } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { ColorDot } from "@/components/ui/badge";
import { clockHours, formatDuration, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Project, ScheduleBlock, User } from "@/server/types";
import { DAY_END, DAY_START, KINDS } from "../kinds";

/**
 * Kişi × saat zaman çizelgesi (masaüstü).
 * Satırlar kişiler, sütunlar 09:00–18:00. Turuncu çizgi "şimdi"yi gösterir.
 * Kaydırma: açılışta "şimdi"ye ortalanır; fareyle sürüklenir; kenarlarda solma +
 * ok düğmeleri; tarayıcı çubuğu yerine ince, sürüklenebilir özel çubuk.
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
  animateIn = true,
}: {
  users: User[];
  blocks: ScheduleBlock[];
  projects: Project[];
  now: string;
  hourWidth?: number;
  compact?: boolean;
  highlightId?: string;
  onSelect?: (b: ScheduleBlock) => void;
  /** Açılışta blokların açılma animasyonu (ağır sayfalarda kapatılır) */
  animateIn?: boolean;
}) {
  const hours = Array.from({ length: DAY_END - DAY_START + 1 }, (_, i) => DAY_START + i);
  const nowH = clockHours(now);
  const nowX = (nowH - DAY_START) * hourWidth;
  const showNow = nowH >= DAY_START && nowH <= DAY_END;
  const rowH = compact ? 54 : 68;
  const leftW = compact ? 176 : 220;
  const projectOf = (id?: string) => projects.find((p) => p.id === id);
  const width = (DAY_END - DAY_START) * hourWidth;
  const { scroller, m, dragging, scrollBy, scrollerProps, thumbProps } = useTimelineScroll(nowX, leftW, showNow);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-border bg-card">
      <div className="relative">
        <div
          ref={scroller}
          {...scrollerProps}
          className={cn(
            "scrollbar-none overflow-x-auto overscroll-x-contain",
            dragging && "cursor-grabbing select-none",
          )}
        >
          <div style={{ width: width + leftW + 24 }} className="relative">
            {/* Saat ekseni */}
            <div className="sticky top-0 z-20 flex h-11 border-b border-border bg-card/95 backdrop-blur">
              <div
                style={{ width: leftW }}
                className="sticky left-0 z-10 flex shrink-0 items-center border-r border-border bg-card px-4 text-xs font-semibold"
              >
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
                  <span
                    key={h}
                    className="absolute inset-y-0 w-px bg-border/70"
                    style={{ left: (h - DAY_START) * hourWidth }}
                  />
                ))}
                {hours.slice(0, -1).map((h) => (
                  <span
                    key={`h${h}`}
                    className="absolute inset-y-0 w-px bg-border/30"
                    style={{ left: (h - DAY_START + 0.5) * hourWidth }}
                  />
                ))}
              </div>

              {users.map((u, ui) => {
                const mine = blocks.filter((b) => b.userId === u.id);
                const focus = mine
                  .filter((b) => b.kind === "FOCUS")
                  .reduce((a, b) => a + Date.parse(b.end) - Date.parse(b.start), 0);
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
                            initial={animateIn ? { opacity: 0, scaleX: 0.6 } : false}
                            animate={{ opacity: past ? 0.55 : 1, scaleX: 1 }}
                            transition={{ delay: 0.03 * ui + 0.02 * bi, type: "spring", stiffness: 260, damping: 26 }}
                            whileHover={{ y: -2 }}
                            title={`${b.title} · ${formatTime(b.start)}–${formatTime(b.end)}`}
                            className={cn(
                              "hover:shadow-soft absolute top-1.5 bottom-1.5 origin-left overflow-hidden rounded-lg border-l-[3px] px-2 text-left transition-shadow",
                              k.block,
                              live && "ring-1 ring-primary/50",
                            )}
                            style={{ left: (s - DAY_START) * hourWidth + 2, width: w }}
                          >
                            {live && (
                              <span className="absolute top-1.5 right-1.5 size-1.5 animate-pulse rounded-full bg-primary" />
                            )}
                            <p className={cn("truncate pt-1.5 text-xs font-semibold", k.text, compact && "pt-1")}>
                              {b.title}
                            </p>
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
                <div
                  className="pointer-events-none absolute inset-y-0 z-[5] w-px bg-primary"
                  style={{ left: leftW + 12 + nowX }}
                >
                  <span className="absolute -top-1 -left-[3px] size-[7px] rounded-full bg-primary" />
                </div>
              )}
            </div>
            {showNow && (
              <span
                className="shadow-soft absolute top-2 z-30 -translate-x-1/2 rounded-md bg-primary px-1.5 py-0.5 font-mono text-[10px] font-semibold text-primary-foreground"
                style={{ left: leftW + 12 + nowX }}
                suppressHydrationWarning
              >
                Şimdi {formatTime(now)}
              </span>
            )}
          </div>
        </div>

        {/* Kenar solmaları ve ok düğmeleri */}
        <AnimatePresence>
          {m.left > 4 && (
            <motion.div
              key="l"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="pointer-events-none absolute inset-y-0 z-30 flex w-16 items-center bg-gradient-to-r from-card to-transparent pl-2"
              style={{ left: leftW }}
            >
              <EdgeButton side="left" onClick={() => scrollBy(-1)} />
            </motion.div>
          )}
          {m.left < m.max - 4 && (
            <motion.div
              key="r"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="pointer-events-none absolute inset-y-0 right-0 z-30 flex w-16 items-center justify-end bg-gradient-to-l from-card to-transparent pr-2"
            >
              <EdgeButton side="right" onClick={() => scrollBy(1)} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Özel kaydırma çubuğu */}
      {m.max > 0 && (
        <div className="border-t border-border/70 py-2.5 pr-4" style={{ paddingLeft: leftW + 12 }}>
          <div {...thumbProps.track} className="group relative h-1.5 cursor-pointer rounded-full bg-muted">
            <div
              {...thumbProps.thumb}
              className={cn(
                "absolute inset-y-0 rounded-full bg-muted-foreground/35 transition-colors group-hover:bg-primary/60",
                dragging && "bg-primary/70",
              )}
              style={{ width: `${m.ratio * 100}%`, left: `${m.max ? (m.left / m.max) * (1 - m.ratio) * 100 : 0}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function EdgeButton({ side, onClick }: { side: "left" | "right"; onClick: () => void }) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={side === "left" ? "Daha erken" : "Daha geç"}
      className="shadow-soft pointer-events-auto grid size-8 place-items-center rounded-full border border-border bg-card/90 text-muted-foreground backdrop-blur transition-colors hover:text-foreground"
    >
      <Icon className="size-4" />
    </button>
  );
}

/** Çizelgenin kaydırma davranışı: ölçüm, şimdiye ortalama, sürükleme, özel çubuk. */
function useTimelineScroll(nowX: number, leftW: number, showNow: boolean) {
  const scroller = useRef<HTMLDivElement>(null);
  const [m, setM] = useState({ left: 0, max: 0, ratio: 1 });
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ x: number; left: number; moved: boolean; mode: "pan" | "thumb"; scale: number } | null>(null);
  const centered = useRef(false);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const measure = () =>
      setM({ left: el.scrollLeft, max: el.scrollWidth - el.clientWidth, ratio: el.clientWidth / el.scrollWidth });
    // Açılışta "şimdi" çizgisini görünür alanın ortasına getir (bir kez)
    if (!centered.current && showNow) {
      centered.current = true;
      el.scrollLeft = Math.max(0, nowX - (el.clientWidth - leftW) / 2);
    }
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    el.addEventListener("scroll", measure, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener("scroll", measure);
    };
  }, [nowX, leftW, showNow]);

  const scrollBy = (dir: 1 | -1) => {
    const el = scroller.current;
    if (el) el.scrollBy({ left: dir * (el.clientWidth - leftW) * 0.6, behavior: "smooth" });
  };

  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    const el = scroller.current;
    if (!d || !el) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) > 4) {
      d.moved = true;
      setDragging(true);
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
    if (d.moved) el.scrollLeft = d.mode === "pan" ? d.left - dx : d.left + dx * d.scale;
  };
  const end = () => {
    drag.current = null;
    setDragging(false);
  };

  const scrollerProps = {
    onPointerDown: (e: React.PointerEvent) => {
      // Dokunmatikte tarayıcının kendi kaydırması daha iyi
      if (e.pointerType !== "mouse" || e.button !== 0 || !scroller.current) return;
      drag.current = { x: e.clientX, left: scroller.current.scrollLeft, moved: false, mode: "pan", scale: 1 };
    },
    onPointerMove: move,
    onPointerUp: end,
    onPointerCancel: end,
    // Sürükleme bittiyse altındaki bloğa tıklanmış sayılmasın
    onClickCapture: (e: React.MouseEvent) => {
      if (dragging) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
  };

  const thumbProps = {
    track: {
      onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
        const el = scroller.current;
        if (!el || e.target !== e.currentTarget) return;
        const r = e.currentTarget.getBoundingClientRect();
        el.scrollTo({
          left: ((e.clientX - r.left) / r.width) * el.scrollWidth - el.clientWidth / 2,
          behavior: "smooth",
        });
      },
    },
    thumb: {
      onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
        const el = scroller.current;
        const track = e.currentTarget.parentElement;
        if (!el || !track) return;
        e.preventDefault();
        drag.current = {
          x: e.clientX,
          left: el.scrollLeft,
          moved: false,
          mode: "thumb",
          scale: el.scrollWidth / track.clientWidth,
        };
      },
      onPointerMove: move,
      onPointerUp: end,
      onPointerCancel: end,
    },
  };

  return { scroller, m, dragging, scrollBy, scrollerProps, thumbProps };
}
