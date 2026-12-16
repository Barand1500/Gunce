"use client";

import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight, Clock, Plus, UserPlus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { ColorDot } from "@/components/ui/badge";
import { clockHours, firstName, formatDuration, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Project, ScheduleBlock, User } from "@/server/types";
import { DAY_END, DAY_START, KINDS } from "../kinds";
import { hhmm, snap, type Span } from "../time";

/**
 * Kişi × saat zaman çizelgesi (masaüstü).
 * Satırlar kişiler, sütunlar mesai aralığı (Ayarlar › Çalışma saatleri). Turuncu çizgi "şimdi".
 * Mesai dışı taralı, öğle arası bantlı. Düzenleme yetkisi olan satırda boş yere tıklayınca
 * blok eklenir; bloklar sürüklenerek taşınır, sağ kenarından uzatılır (15 dakikaya yapışır).
 * Kaydırma: açılışta "şimdi"ye ortalanır; fareyle sürüklenir; kenarlarda solma + ok düğmeleri.
 */

/** Saat ekseninin iki yanındaki boşluk: ilk/son saat etiketi kesilmesin */
const PAD = 28;
/** "Şimdi 14:23" etiketinin yarı genişliği + saat etiketinin yarısı + nefes payı (px) */
const NOW_CLEAR = 60;
const STRIPES =
  "repeating-linear-gradient(135deg, color-mix(in srgb, var(--muted-foreground) 9%, transparent) 0 5px, transparent 5px 11px)";

type Drag = { id: string; mode: "move" | "resize"; x: number; s: number; e: number; moved: boolean };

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
  span,
  canEdit,
  onCreate,
  onChange,
  nameOf,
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
  /** Mesai aralığı ve bantlar; verilmezse 09–18, bantsız */
  span?: Span;
  /** Bu kişinin satırı düzenlenebilir mi */
  canEdit?: (userId: string) => boolean;
  /** Boş yere tıklandı: kişi + başlangıç saati */
  onCreate?: (userId: string, h: number) => void;
  /** Blok taşındı/uzatıldı (saat cinsinden yeni başlangıç-bitiş) */
  onChange?: (b: ScheduleBlock, s: number, e: number) => void;
  /** Rehberden ad: bloğu başkası eklediyse "Emre ekledi" yazmak için */
  nameOf?: (id: string) => string;
}) {
  const from = span?.from ?? DAY_START;
  const to = span?.to ?? DAY_END;
  const hours = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const nowH = clockHours(now);
  const nowX = (nowH - from) * hourWidth;
  const showNow = nowH >= from && nowH <= to;
  const rowH = compact ? 54 : 68;
  const leftW = compact ? 176 : 220;
  const projectOf = (id?: string) => projects.find((p) => p.id === id);
  /** Bloğu kişinin kendisi değil başkası eklediyse kısa adı */
  const adder = (b: ScheduleBlock) =>
    b.addedBy && b.addedBy !== b.userId
      ? firstName(nameOf?.(b.addedBy) || users.find((u) => u.id === b.addedBy)?.name || "")
      : "";
  const width = (to - from) * hourWidth;
  const { scroller, m, dragging, scrollBy, scrollerProps, thumbProps } = useTimelineScroll(nowX, leftW, showNow);

  const drag = useRef<Drag | null>(null);
  const justDragged = useRef(false);
  const [preview, setPreview] = useState<{ id: string; s: number; e: number } | null>(null);
  const [ghost, setGhost] = useState<{ userId: string; h: number } | null>(null);

  const startDrag = (e: React.PointerEvent, b: ScheduleBlock, mode: Drag["mode"]) => {
    if (e.pointerType === "touch" || e.button !== 0) return;
    e.stopPropagation(); // çizelgenin kaydırma-sürüklemesi başlamasın
    drag.current = { id: b.id, mode, x: e.clientX, s: clockHours(b.start), e: clockHours(b.end), moved: false };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const moveDrag = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) < 4) return;
    d.moved = true;
    const dh = snap(dx / hourWidth);
    if (d.mode === "move") {
      const dur = d.e - d.s;
      const s = Math.min(Math.max(from, d.s + dh), to - dur);
      setPreview({ id: d.id, s, e: s + dur });
    } else {
      setPreview({ id: d.id, s: d.s, e: Math.min(to, Math.max(d.s + 0.25, d.e + dh)) });
    }
  };
  const endDrag = (b: ScheduleBlock) => {
    const d = drag.current;
    drag.current = null;
    if (d?.moved && preview && preview.id === b.id) {
      justDragged.current = true;
      setTimeout(() => (justDragged.current = false), 0);
      if (preview.s !== d.s || preview.e !== d.e) onChange?.(b, preview.s, preview.e);
    }
    setPreview(null);
  };

  const hourAt = (e: React.PointerEvent | React.MouseEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    return from + (e.clientX - r.left) / hourWidth;
  };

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
          <div style={{ width: width + leftW + PAD * 2 }} className="relative">
            {/* Saat ekseni */}
            <div className="sticky top-0 z-20 flex h-11 border-b border-border bg-card/95 backdrop-blur">
              <div
                style={{ width: leftW }}
                className="sticky left-0 z-10 flex shrink-0 items-center border-r border-border bg-card px-4 text-xs font-semibold"
              >
                Ekip
              </div>
              <div className="relative flex-1">
                {hours.map((h) => {
                  const off = span && (h < span.ws || h > span.we);
                  // "Şimdi" etiketi bu saatin üstüne biniyorsa saat etiketi çekilir (etiket zaten saati söylüyor)
                  const covered = showNow && Math.abs((h - from) * hourWidth - nowX) < NOW_CLEAR;
                  return (
                    <span
                      key={h}
                      aria-hidden={covered || undefined}
                      className={cn(
                        "absolute top-1/2 -translate-x-1/2 -translate-y-1/2 font-mono text-[11px] transition-opacity",
                        off ? "text-muted-foreground/50" : "text-muted-foreground",
                        covered && "opacity-0",
                      )}
                      style={{ left: (h - from) * hourWidth + PAD }}
                    >
                      {String(h).padStart(2, "0")}:00
                    </span>
                  );
                })}
              </div>
            </div>

            {/* Satırlar */}
            <div className="relative">
              {/* Mesai dışı, öğle arası ve ızgara çizgileri */}
              <div className="pointer-events-none absolute inset-y-0 right-0" style={{ left: leftW + PAD }}>
                {span && (
                  <>
                    <span
                      className="absolute inset-y-0 left-0"
                      style={{ width: (span.ws - from) * hourWidth, background: STRIPES }}
                    />
                    <span
                      className="absolute inset-y-0"
                      style={{
                        left: (span.we - from) * hourWidth,
                        width: (to - span.we) * hourWidth,
                        background: STRIPES,
                      }}
                    />
                    {span.le > span.ls && (
                      <span
                        className="absolute inset-y-0 bg-chart-4/[0.07]"
                        style={{ left: (span.ls - from) * hourWidth, width: (span.le - span.ls) * hourWidth }}
                      />
                    )}
                  </>
                )}
                {hours.map((h) => (
                  <span
                    key={h}
                    className="absolute inset-y-0 w-px bg-border/70"
                    style={{ left: (h - from) * hourWidth }}
                  />
                ))}
                {hours.slice(0, -1).map((h) => (
                  <span
                    key={`h${h}`}
                    className="absolute inset-y-0 w-px bg-border/30"
                    style={{ left: (h - from + 0.5) * hourWidth }}
                  />
                ))}
              </div>

              {users.map((u, ui) => {
                const mine = blocks.filter((b) => b.userId === u.id);
                const focus = mine
                  .filter((b) => b.kind === "FOCUS")
                  .reduce((a, b) => a + Date.parse(b.end) - Date.parse(b.start), 0);
                const editable = !!canEdit?.(u.id);
                const lanes = laneLayout(mine);
                const avail = rowH - 12;
                const g = ghost?.userId === u.id ? ghost.h : null;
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
                    <div
                      className={cn("relative flex-1", editable && !dragging && "cursor-copy")}
                      style={{ marginLeft: PAD }}
                      onPointerMove={(e) => {
                        if (!editable || e.pointerType !== "mouse" || drag.current) return;
                        if (e.target !== e.currentTarget) return setGhost(null);
                        const h = Math.min(to - 1, Math.max(from, Math.floor(hourAt(e) * 2) / 2));
                        if (g !== h) setGhost({ userId: u.id, h });
                      }}
                      onPointerLeave={() => setGhost(null)}
                      onClick={(e) => {
                        if (!editable || e.target !== e.currentTarget) return;
                        const h = Math.min(to - 0.5, Math.max(from, Math.floor(hourAt(e) * 2) / 2));
                        setGhost(null);
                        onCreate?.(u.id, h);
                      }}
                    >
                      {g !== null && (
                        <span
                          className="pointer-events-none absolute top-1.5 bottom-1.5 flex items-center justify-center gap-1 rounded-lg border border-dashed border-primary/50 bg-primary/5 text-[11px] font-medium text-primary"
                          style={{ left: (g - from) * hourWidth + 2, width: hourWidth - 4 }}
                        >
                          <Plus className="size-3.5" /> {hhmm(g)}
                        </span>
                      )}
                      {mine.map((b, bi) => {
                        const pv = preview?.id === b.id ? preview : null;
                        const s = pv?.s ?? clockHours(b.start);
                        const e = pv?.e ?? clockHours(b.end);
                        const k = KINDS[b.kind];
                        const past = Date.parse(b.end) < Date.parse(now);
                        const live = Date.parse(b.start) <= Date.parse(now) && !past;
                        const w = (e - s) * hourWidth - 4;
                        const p = projectOf(b.projectId);
                        const Icon = k.icon;
                        const ln = lanes.get(b.id) ?? { lane: 0, of: 1 };
                        const stacked = ln.of > 1;
                        return (
                          <motion.button
                            key={b.id}
                            type="button"
                            onClick={() => !justDragged.current && onSelect?.(b)}
                            onPointerDown={editable ? (ev) => startDrag(ev, b, "move") : undefined}
                            onPointerMove={editable ? moveDrag : undefined}
                            onPointerUp={editable ? () => endDrag(b) : undefined}
                            onPointerCancel={editable ? () => endDrag(b) : undefined}
                            initial={animateIn ? { opacity: 0, scaleX: 0.6 } : false}
                            animate={{ opacity: past && !pv ? 0.55 : 1, scaleX: 1 }}
                            transition={{ delay: 0.03 * ui + 0.02 * bi, type: "spring", stiffness: 260, damping: 26 }}
                            title={`${b.title} · ${formatTime(b.start)}–${formatTime(b.end)}${adder(b) ? ` · ${adder(b)} ekledi` : ""}`}
                            className={cn(
                              "group/b hover:shadow-soft absolute origin-left overflow-hidden rounded-lg border-l-[3px] text-left transition-shadow",
                              !stacked && "top-1.5 bottom-1.5",
                              w < 40 ? "px-0" : "px-2",
                              k.block,
                              live && "ring-1 ring-primary/50",
                              editable && "cursor-grab active:cursor-grabbing",
                              pv && "shadow-soft z-10 ring-2 ring-primary/60",
                            )}
                            style={{
                              left: (s - from) * hourWidth + 2,
                              width: w,
                              ...(stacked && { top: 6 + ln.lane * (avail / ln.of), height: avail / ln.of - 2 }),
                            }}
                          >
                            {live && w >= 40 && (
                              <span className="absolute top-1.5 right-1.5 size-1.5 animate-pulse rounded-full bg-primary" />
                            )}
                            {w < 40 ? (
                              // Dar blok: yalnızca tür simgesi (ad üzerine gelince)
                              <span className="grid size-full place-items-center">
                                <Icon className={cn("size-3.5", k.text)} />
                              </span>
                            ) : (
                              <>
                                <p
                                  className={cn(
                                    "truncate text-xs font-semibold",
                                    k.text,
                                    stacked
                                      ? "flex h-full items-center gap-1.5 text-[11px]"
                                      : compact
                                        ? "pt-1"
                                        : "pt-1.5",
                                  )}
                                >
                                  {stacked && <Icon className="size-3 shrink-0" />}
                                  <span className="truncate">{b.title}</span>
                                </p>
                                {w > 70 && !stacked && (
                                  <p className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] text-muted-foreground">
                                    <span className="font-mono">
                                      {pv ? `${hhmm(s)}–${hhmm(e)}` : formatTime(b.start)}
                                    </span>
                                    {adder(b) && !pv && (
                                      // Dar blokta da sığsın: simge + ad ("ekledi" üzerine gelince)
                                      <span className="flex shrink-0 items-center gap-0.5">
                                        <UserPlus className="size-3" aria-hidden />
                                        {adder(b)}
                                        <span className="sr-only"> ekledi</span>
                                      </span>
                                    )}
                                    {p && !compact && !pv && (
                                      <>
                                        <ColorDot color={p.color} className="size-1.5" />
                                        <span className="truncate">{p.name}</span>
                                      </>
                                    )}
                                  </p>
                                )}
                              </>
                            )}
                            {editable && (
                              <span
                                aria-hidden
                                onPointerDown={(ev) => startDrag(ev, b, "resize")}
                                className="absolute inset-y-0 right-0 w-2 cursor-ew-resize opacity-0 transition-opacity group-hover/b:opacity-100"
                              >
                                <span className="absolute inset-y-3 right-0.5 w-0.5 rounded-full bg-current opacity-40" />
                              </span>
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
                  style={{ left: leftW + PAD + nowX }}
                >
                  <span className="absolute -top-1 -left-[3px] size-[7px] rounded-full bg-primary" />
                </div>
              )}
            </div>
            {showNow && (
              <span
                className="shadow-soft absolute top-[22px] z-30 -translate-x-1/2 -translate-y-1/2 rounded-md bg-primary px-1.5 py-0.5 font-mono text-[10px] font-semibold text-primary-foreground"
                style={{ left: leftW + PAD + nowX }}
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
        <div className="border-t border-border/70 py-2.5 pr-4" style={{ paddingLeft: leftW + PAD }}>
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

/**
 * Aynı kişinin çakışan blokları üst üste binmesin: çakışan küme içinde her bloğa bir şerit
 * (lane) verilir, küme kaç şeritse satır yüksekliği o kadar parçaya bölünür.
 */
function laneLayout(blocks: ScheduleBlock[]) {
  const out = new Map<string, { lane: number; of: number }>();
  const sorted = [...blocks].sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  let cluster: string[] = [];
  let ends: number[] = [];
  let clusterEnd = -Infinity;
  const flush = () => {
    cluster.forEach((id) => (out.get(id)!.of = ends.length));
    cluster = [];
    ends = [];
  };
  for (const b of sorted) {
    const s = Date.parse(b.start);
    const e = Date.parse(b.end);
    if (s >= clusterEnd) flush();
    let lane = ends.findIndex((x) => x <= s);
    if (lane === -1) lane = ends.push(e) - 1;
    else ends[lane] = e;
    out.set(b.id, { lane, of: 1 });
    cluster.push(b.id);
    clusterEnd = Math.max(clusterEnd, e);
  }
  flush();
  return out;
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
