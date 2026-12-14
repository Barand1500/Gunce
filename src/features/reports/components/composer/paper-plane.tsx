"use client";

import { motion } from "motion/react";
import { useEffect, useId, useMemo } from "react";
import { createPortal } from "react-dom";

/**
 * Kâğıt uçak: katlanan rapor sayfasının ortasından kalkar, kıvrılarak sağ üstten çıkar.
 * Arkasında noktalı bir iz bırakır. Ekrana dokununca (ya da Esc) hemen biter.
 */
type Pt = { x: number; y: number };

const DURATION = 1.05;
const SAMPLES = 36;

function bezier(p0: Pt, p1: Pt, p2: Pt, p3: Pt, t: number): Pt {
  const u = 1 - t;
  return {
    x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
    y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
  };
}

export function PaperPlaneFlight({ from, onDone }: { from: { x: number; y: number }; onDone: () => void }) {
  const maskId = useId().replace(/:/g, "");

  // İki kübik eğri: önce hafif aşağı süzülüş, sonra sağ üste tırmanış
  const { d, xs, ys, rot, scale } = useMemo(() => {
    const vw = window.innerWidth;
    const s = from;
    const mid: Pt = { x: s.x + Math.min(260, vw * 0.22), y: s.y + 30 };
    const end: Pt = { x: vw + 90, y: -90 };
    const segA = [s, { x: s.x - 120, y: s.y + 110 }, { x: mid.x - 160, y: mid.y + 120 }, mid] as const;
    const segB = [mid, { x: mid.x + 160, y: mid.y - 120 }, { x: end.x - 260, y: end.y + 260 }, end] as const;
    const pts: Pt[] = [];
    for (let i = 0; i <= SAMPLES; i++) {
      const t = i / SAMPLES;
      pts.push(t <= 0.5 ? bezier(...segA, t * 2) : bezier(...segB, (t - 0.5) * 2));
    }
    const ang = pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      return (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    });
    return {
      d: `M ${s.x} ${s.y} C ${segA[1].x} ${segA[1].y}, ${segA[2].x} ${segA[2].y}, ${mid.x} ${mid.y} C ${segB[1].x} ${segB[1].y}, ${segB[2].x} ${segB[2].y}, ${end.x} ${end.y}`,
      xs: pts.map((p) => p.x),
      ys: pts.map((p) => p.y),
      rot: ang,
      scale: pts.map((_, i) => 1.25 - (i / SAMPLES) * 0.6),
    };
  }, [from]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onDone();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onDone]);

  return createPortal(
    <div className="fixed inset-0 z-[80] cursor-pointer" onClick={onDone} aria-hidden>
      {/* Noktalı iz: maske, düz bir yolu uçakla birlikte açar */}
      <svg className="absolute inset-0 size-full overflow-visible">
        <defs>
          <mask id={maskId} maskUnits="userSpaceOnUse">
            <motion.path
              d={d}
              fill="none"
              stroke="white"
              strokeWidth={8}
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: DURATION, ease: "easeIn" }}
            />
          </mask>
        </defs>
        <motion.path
          d={d}
          fill="none"
          className="stroke-primary/75"
          strokeWidth={2.6}
          strokeLinecap="round"
          strokeDasharray="0.5 10"
          mask={`url(#${maskId})`}
          initial={{ opacity: 1 }}
          animate={{ opacity: [1, 1, 0] }}
          transition={{ duration: DURATION + 0.35, times: [0, 0.75, 1] }}
        />
      </svg>

      <motion.div
        className="absolute top-0 left-0 -mt-7 -ml-11"
        initial={{ x: xs[0], y: ys[0], rotate: rot[0], scale: 0.4, opacity: 0 }}
        animate={{ x: xs, y: ys, rotate: rot, scale, opacity: 1 }}
        transition={{ duration: DURATION, ease: "easeIn", opacity: { duration: 0.12 } }}
        onAnimationComplete={onDone}
      >
        <PlaneSvg />
      </motion.div>
    </div>,
    document.body,
  );
}

function PlaneSvg() {
  return (
    <svg
      width="88"
      height="55"
      viewBox="0 0 64 40"
      className="overflow-visible drop-shadow-[0_8px_10px_rgb(0_0_0/0.22)]"
    >
      {/* üst kanat */}
      <path
        d="M2 17 L62 2 L24 23 Z"
        className="fill-paper stroke-paper-ink/35 dark:fill-paper-ink dark:stroke-paper/40"
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
      {/* alt kanat (gölgeli) */}
      <path
        d="M24 23 L62 2 L33 37 Z"
        className="fill-paper-line stroke-paper-ink/35 dark:fill-paper-ink/70 dark:stroke-paper/40"
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
      {/* omurga */}
      <path d="M24 23 L28 31 L33 37 Z" className="fill-paper-ink/20 dark:fill-paper/40" />
      <path d="M24 23 L62 2" className="stroke-paper-margin" strokeWidth="1" />
    </svg>
  );
}
