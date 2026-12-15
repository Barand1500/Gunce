"use client";

import { useCallback, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import type { InkToken, PenTool, Stroke } from "../notes";

/**
 * Sayfanın üstündeki çizim katmanı. Çizgiler yumuşatılır (orta noktalardan ikinci derece eğri),
 * noktalar sayfaya oranlı saklanır. Kalem kapalıyken yalnızca gösterir, dokunuşları geçirir.
 */

export type DrawTool = PenTool | "eraser";

const WIDTH: Record<PenTool, number> = { pen: 0.0062, marker: 0.034 };

function color(el: Element, ink: InkToken) {
  return getComputedStyle(el).getPropertyValue(`--${ink}`).trim() || "#000";
}

function paint(ctx: CanvasRenderingContext2D, s: Stroke, W: number, H: number, el: Element) {
  const p = s.pts;
  if (p.length < 2) return;
  ctx.save();
  ctx.strokeStyle = color(el, s.ink);
  ctx.fillStyle = ctx.strokeStyle;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(1.2, s.w * W);
  if (s.tool === "marker") {
    // Koyu kâğıtta "screen" karışımı yazıyı parlak tutar; bant daha dolu çizilebilir
    ctx.globalAlpha = document.documentElement.classList.contains("dark") ? 0.72 : 0.5;
    ctx.lineCap = "butt";
  }
  if (p.length === 2) {
    // Tek dokunuş: nokta
    ctx.beginPath();
    ctx.arc(p[0] * W, p[1] * H, ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  ctx.beginPath();
  ctx.moveTo(p[0] * W, p[1] * H);
  for (let i = 2; i < p.length - 2; i += 2) {
    const mx = ((p[i] + p[i + 2]) / 2) * W;
    const my = ((p[i + 1] + p[i + 3]) / 2) * H;
    ctx.quadraticCurveTo(p[i] * W, p[i + 1] * H, mx, my);
  }
  ctx.lineTo(p[p.length - 2] * W, p[p.length - 1] * H);
  ctx.stroke();
  ctx.restore();
}

export function PenLayer({
  strokes,
  active,
  tool,
  ink,
  onAdd,
  onErase,
}: {
  strokes: Stroke[];
  active: boolean;
  tool: DrawTool;
  ink: InkToken;
  onAdd: (s: Stroke) => void;
  onErase: (ids: string[]) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const live = useRef<Stroke | null>(null);
  const erased = useRef<Set<string>>(new Set());
  const all = useRef(strokes);

  // Çiz: kayıtlı çizgiler + o an çizilen
  const redraw = useCallback(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const W = c.width;
    const H = c.height;
    ctx.clearRect(0, 0, W, H);
    for (const s of all.current) if (!erased.current.has(s.id)) paint(ctx, s, W, H, c);
    if (live.current) paint(ctx, live.current, W, H, c);
  }, []);

  useEffect(() => {
    all.current = strokes;
    redraw();
  }, [strokes, redraw]);

  // Boyut (keskin çizgi için cihaz piksel oranı) ve tema değişince yeniden çiz
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const fit = () => {
      const r = c.getBoundingClientRect();
      const dpr = Math.min(2.5, window.devicePixelRatio || 1);
      // 3B dönüşümde ölçü bozulmasın diye yerleşim boyutu kullanılır
      const w = c.offsetWidth || r.width;
      const h = c.offsetHeight || r.height;
      c.width = Math.max(1, Math.round(w * dpr));
      c.height = Math.max(1, Math.round(h * dpr));
      redraw();
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(c);
    const mo = new MutationObserver(() => redraw());
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style", "data-theme"] });
    return () => {
      ro.disconnect();
      mo.disconnect();
    };
  }, [redraw]);

  const at = (e: React.PointerEvent) => {
    const c = ref.current!;
    const r = c.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height] as const;
  };

  const eraseAt = (x: number, y: number) => {
    const c = ref.current!;
    const ratio = c.offsetHeight / Math.max(1, c.offsetWidth);
    const R = 0.028;
    for (const s of all.current) {
      if (erased.current.has(s.id)) continue;
      const pad = s.w / 2 + R;
      for (let i = 0; i < s.pts.length; i += 2) {
        const dx = s.pts[i] - x;
        const dy = (s.pts[i + 1] - y) * ratio;
        if (dx * dx + dy * dy < pad * pad) {
          erased.current.add(s.id);
          break;
        }
      }
    }
    redraw();
  };

  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!active) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const [x, y] = at(e);
    if (tool === "eraser") {
      erased.current = new Set();
      eraseAt(x, y);
      return;
    }
    live.current = {
      id: `st-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      tool,
      ink: tool === "marker" ? "sunset-3" : ink,
      w: WIDTH[tool],
      pts: [x, y],
    };
    redraw();
  };

  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!active || !(e.buttons & 1)) return;
    e.stopPropagation();
    const [x, y] = at(e);
    if (tool === "eraser") return eraseAt(x, y);
    const s = live.current;
    if (!s) return;
    const lx = s.pts[s.pts.length - 2];
    const ly = s.pts[s.pts.length - 1];
    const c = ref.current!;
    // 1,5 pikselden kısa hareketler atlanır: çizgi titremez
    if (Math.hypot((x - lx) * c.offsetWidth, (y - ly) * c.offsetHeight) < 1.5) return;
    s.pts.push(x, y);
    redraw();
  };

  const up = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!active) return;
    e.stopPropagation();
    if (tool === "eraser") {
      const ids = [...erased.current];
      erased.current = new Set();
      if (ids.length) onErase(ids);
      redraw();
      return;
    }
    const s = live.current;
    live.current = null;
    if (s) {
      // Noktaları 4 basamağa yuvarla: kayıt küçük kalsın
      s.pts = s.pts.map((v) => Math.round(v * 10000) / 10000);
      onAdd(s);
    }
  };

  return (
    <canvas
      ref={ref}
      aria-hidden
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      className={cn(
        // Fosforlu gerçek gibi: açıkta yazının rengini koyulaştırır, koyuda parlatır
        "absolute inset-0 z-10 size-full mix-blend-multiply dark:mix-blend-screen",
        active ? "touch-none" : "pointer-events-none",
        active && (tool === "eraser" ? "cursor-cell" : "cursor-crosshair"),
      )}
    />
  );
}
