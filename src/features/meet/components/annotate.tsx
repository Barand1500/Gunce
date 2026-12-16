"use client";

import { motion } from "motion/react";
import { Eraser, MousePointer2, PenLine } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { getEngine } from "../engine";
import { colorFor } from "../protocol";
import { useMeetStore } from "../store";
import { StreamVideo } from "./parts";

/**
 * Paylaşılan ekran sahnesi + işaretleme.
 * Koordinatlar görüntü karesine göre 0–1 arası normalize edilir; böylece farklı ekran boyutlarında
 * herkesin lazer imleci ve çizimi aynı noktaya düşer.
 */
/** "Ahmet ekranını paylaşıyor" */
export const shareLabel = (sharerName: string, self: boolean) => (self ? "Ekranını paylaşıyorsun" : `${sharerName} ekranını paylaşıyor`);

/**
 * Paylaşılan ekran. fit: kutuya sığar, ortalanır (masaüstü) · width: genişliği doldurur, yüksekliği
 * görüntünün oranından gelir (telefon: üstte/altta boşluk kalmaz). label: etiket karenin üstünde mi.
 */
export function ScreenStage({
  stream,
  sharerName,
  self,
  fill = "fit",
  label = true,
}: {
  stream: MediaStream;
  sharerName: string;
  self: boolean;
  fill?: "fit" | "width";
  label?: boolean;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [aspect, setAspect] = useState(16 / 9);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setBox({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const track = stream.getVideoTracks()[0];
    const read = () => {
      const s = track?.getSettings();
      if (s?.width && s?.height) setAspect(s.width / s.height);
    };
    read();
    const id = setInterval(read, 1500);
    return () => clearInterval(id);
  }, [stream]);

  // Kareyi kutuya sığdır
  let w = box.w;
  let h = w / aspect;
  if (h > box.h) {
    h = box.h;
    w = h * aspect;
  }

  if (fill === "width")
    return (
      <div className="relative w-full overflow-hidden rounded-2xl bg-black ring-1 ring-[var(--meet-line)]" style={{ aspectRatio: aspect }}>
        <StreamVideo stream={stream} fit="contain" />
        <AnnotateLayer />
      </div>
    );

  return (
    <div ref={boxRef} className="relative grid size-full place-items-center">
      {w > 0 && (
        <div className="relative overflow-hidden rounded-2xl bg-black shadow-[0_30px_80px_-20px_rgb(0_0_0/0.8)] ring-1 ring-[var(--meet-line)]" style={{ width: w, height: h }}>
          <StreamVideo stream={stream} fit="contain" />
          <AnnotateLayer />
          {label && (
            <span className="pointer-events-none absolute top-3 left-3 rounded-full bg-black/55 px-3 py-1 text-xs font-medium text-[var(--meet-ink)] backdrop-blur">
              {shareLabel(sharerName, self)}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

function AnnotateLayer() {
  const strokes = useMeetStore((s) => s.strokes);
  const pointers = useMeetStore((s) => s.pointers);
  const room = useMeetStore((s) => s.room);
  const tool = useMeetStore((s) => s.tool);
  const mySid = useMeetStore((s) => s.sid);
  const drawing = useRef<{ id: string; pending: [number, number][]; last: number } | null>(null);

  const norm = (e: React.PointerEvent<HTMLDivElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))];
  };
  const flush = () => {
    const d = drawing.current;
    if (!d || !d.pending.length) return;
    getEngine().pointer({ kind: "stroke", id: d.id, color: getEngine().myColor(), pts: d.pending });
    d.pending = [];
    d.last = performance.now();
  };

  const people = room?.participants ?? [];
  const nameOf = (sid: string) => people.find((p) => p.sid === sid);

  return (
    <>
      <div
        className={cn("absolute inset-0 touch-none", tool === "pen" ? "cursor-crosshair" : "cursor-none")}
        onPointerMove={(e) => {
          const [x, y] = norm(e);
          if (drawing.current) {
            drawing.current.pending.push([x, y]);
            if (performance.now() - drawing.current.last > 50 || drawing.current.pending.length > 12) flush();
          }
          getEngine().pointer({ kind: "move", x, y });
        }}
        onPointerDown={(e) => {
          if (tool !== "pen") return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drawing.current = { id: `${mySid}-${Date.now().toString(36)}`, pending: [norm(e)], last: 0 };
          flush();
        }}
        onPointerUp={() => {
          flush();
          drawing.current = null;
        }}
        onPointerCancel={() => (drawing.current = null)}
      />
      {/* Çizimler */}
      <svg viewBox="0 0 1 1" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 size-full">
        {strokes.map((s) => (
          <polyline
            key={s.id}
            points={s.pts.map(([x, y]) => `${x},${y}`).join(" ")}
            fill="none"
            stroke={s.color}
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
            style={{ filter: "drop-shadow(0 0 4px rgb(0 0 0 / 0.5))" }}
          />
        ))}
      </svg>
      {/* Lazer imleçleri */}
      {Object.entries(pointers).map(([sid, p]) => {
        const who = nameOf(sid);
        if (!who) return null;
        const color = colorFor(who.userId);
        return (
          <div
            key={sid}
            className="pointer-events-none absolute z-10 transition-[left,top] duration-75 ease-linear"
            style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
          >
            <motion.div key={p.at} initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ delay: 1.6, duration: 0.6 }} className="relative -translate-x-1/2 -translate-y-1/2">
              <span className="absolute inset-0 -m-2 animate-ping rounded-full opacity-40" style={{ background: color }} />
              <span className="block size-3.5 rounded-full ring-2 ring-white" style={{ background: color, boxShadow: `0 0 16px 4px ${color}` }} />
              <span className="absolute top-4 left-3 rounded-full px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap text-white shadow" style={{ background: color }}>
                {sid === mySid ? "Sen" : who.name.split(" ")[0]}
              </span>
            </motion.div>
          </div>
        );
      })}
    </>
  );
}

export function AnnotateTools() {
  const tool = useMeetStore((s) => s.tool);
  const has = useMeetStore((s) => s.strokes.length > 0);
  const btn = "grid size-9 place-items-center rounded-full transition-colors";
  return (
    <div className="flex items-center gap-1 rounded-full bg-black/50 p-1 ring-1 ring-[var(--meet-line)] backdrop-blur-md">
      <button
        onClick={() => useMeetStore.setState({ tool: "laser" })}
        aria-label="Lazer imleci"
        title="Lazer imleci"
        className={cn(btn, tool === "laser" ? "bg-white text-black" : "text-[var(--meet-ink)] hover:bg-white/10")}
      >
        <MousePointer2 className="size-4" />
      </button>
      <button
        onClick={() => useMeetStore.setState({ tool: "pen" })}
        aria-label="Kalem"
        title="Ekrana çiz"
        className={cn(btn, tool === "pen" ? "bg-white text-black" : "text-[var(--meet-ink)] hover:bg-white/10")}
      >
        <PenLine className="size-4" />
      </button>
      <button
        onClick={() => getEngine().pointer({ kind: "clear" })}
        disabled={!has}
        aria-label="Çizimleri temizle"
        title="Herkes için temizle"
        className={cn(btn, "text-[var(--meet-ink)] hover:bg-white/10 disabled:opacity-35")}
      >
        <Eraser className="size-4" />
      </button>
    </div>
  );
}
