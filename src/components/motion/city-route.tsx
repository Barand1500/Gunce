"use client";

import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { ease } from "@/theme/motion";

/**
 * Nevşehir ↔ Antalya hattı. İki ışık zıt yönlerde akar:
 * raporlar Antalya'ya gider, geri bildirimler Nevşehir'e döner.
 * (Haritadaki gerçek konumlara benzer: Nevşehir kuzeydoğuda, Antalya güneybatıda.)
 */
const ROUTE = "M58 158 C 118 70, 196 168, 262 52";
const ANTALYA = { x: 58, y: 158 };
const NEVSEHIR = { x: 262, y: 52 };

export function CityRoute({ className, delay = 0 }: { className?: string; delay?: number }) {
  const reduce = useReducedMotion();

  return (
    <svg viewBox="0 0 320 210" fill="none" className={cn("overflow-visible", className)} aria-hidden>
      <defs>
        <radialGradient id="route-glow">
          <stop offset="0" stopColor="white" stopOpacity="1" />
          <stop offset="0.4" stopColor="var(--sunset-3)" stopOpacity="0.8" />
          <stop offset="1" stopColor="var(--sunset-3)" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Hat */}
      <motion.path
        d={ROUTE}
        stroke="currentColor"
        strokeOpacity={0.35}
        strokeWidth={1.5}
        strokeDasharray="2 6"
        strokeLinecap="round"
        initial={reduce ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.6, delay, ease: ease.inOut }}
      />

      {/* Akan ışıklar */}
      {!reduce &&
        [
          { dur: "4.5s", points: "0;1", begin: `${delay + 1.4}s` },
          { dur: "5.5s", points: "1;0", begin: `${delay + 2.8}s` },
        ].map((p, i) => (
          <g key={i} opacity={0}>
            <animate attributeName="opacity" from="0" to="1" begin={p.begin} dur="0.4s" fill="freeze" />
            <circle r={10} fill="url(#route-glow)">
              <animateMotion
                dur={p.dur}
                begin={p.begin}
                repeatCount="indefinite"
                path={ROUTE}
                keyPoints={p.points}
                keyTimes="0;1"
                calcMode="spline"
                keySplines="0.65 0 0.35 1"
              />
            </circle>
            <circle r={2.2} fill="white">
              <animateMotion
                dur={p.dur}
                begin={p.begin}
                repeatCount="indefinite"
                path={ROUTE}
                keyPoints={p.points}
                keyTimes="0;1"
                calcMode="spline"
                keySplines="0.65 0 0.35 1"
              />
            </circle>
          </g>
        ))}

      {/* Şehirler */}
      {[
        { ...NEVSEHIR, name: "NEVŞEHİR", anchor: "end" as const, dx: -14, d: delay + 0.2 },
        { ...ANTALYA, name: "ANTALYA", anchor: "start" as const, dx: 14, d: delay + 0.9 },
      ].map((c) => (
        <motion.g
          key={c.name}
          initial={reduce ? false : { opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: c.d, ease: ease.out }}
          style={{ transformOrigin: `${c.x}px ${c.y}px` }}
        >
          {!reduce && (
            <circle cx={c.x} cy={c.y} r={6} fill="currentColor" opacity={0.25}>
              <animate attributeName="r" values="6;18" dur="2.6s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.35;0" dur="2.6s" repeatCount="indefinite" />
            </circle>
          )}
          <circle cx={c.x} cy={c.y} r={5} fill="currentColor" />
          <circle cx={c.x} cy={c.y} r={2} fill="var(--sunset-2)" />
          <text
            x={c.x + c.dx}
            y={c.y + 4}
            textAnchor={c.anchor}
            fill="currentColor"
            fillOpacity={0.8}
            className="font-mono"
            style={{ fontSize: 10, letterSpacing: "0.18em" }}
          >
            {c.name}
          </text>
        </motion.g>
      ))}
    </svg>
  );
}
