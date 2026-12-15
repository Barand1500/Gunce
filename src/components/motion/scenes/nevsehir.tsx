"use client";

import { motion } from "motion/react";
import { useId, type CSSProperties } from "react";
import { cn } from "@/lib/utils";
import type { SceneProps } from "./types";

/**
 * Nevşehir: Kapadokya sahnesi — peribacaları, pencerelerinde yanan ışıklar,
 * süzülen sıcak hava balonları ve ufukta batan güneş. "Kapadokya Gün Batımı" paletinin hikâyesi.
 * Tüm renkler token'lardan gelir.
 */

const BASE = 260;

function chimney(c: number, w: number, h: number) {
  const top = BASE - h;
  const body = `M${c - w / 2} ${BASE} Q${c - w * 0.3} ${BASE - h * 0.55} ${c - w * 0.15} ${top} L${c + w * 0.15} ${top} Q${c + w * 0.3} ${BASE - h * 0.55} ${c + w / 2} ${BASE} Z`;
  const cap = `M${c - w * 0.27} ${top + 2} Q${c} ${top - w * 0.36} ${c + w * 0.27} ${top + 2} Z`;
  return { body, cap, top };
}

const FAR = [
  [18, 60, 70],
  [70, 44, 52],
  [128, 66, 86],
  [196, 50, 64],
  [262, 70, 92],
  [330, 52, 70],
  [388, 64, 82],
] as const;

const NEAR = [
  [44, 74, 104, 2],
  [104, 56, 74, 1],
  [168, 84, 128, 3],
  [236, 60, 86, 1],
  [300, 78, 112, 2],
  [364, 62, 80, 1],
] as const;

/**
 * Balonlar vadiden (yakın peribacalarının arkasından) havalanır, yükseldikçe küçülür
 * ve solarak uzaklaşır; sonra döngü baştan başlar. Hiçbiri kenarda kesilmez.
 * x: yatay konum · s: başlangıç ölçeği · drift: yükselirken yana kayma
 */
const BALLOONS = [
  { x: 262, s: 1, drift: -18, main: "var(--brand-foreground)", stripe: "var(--sunset-1)", dur: 19, delay: 0 },
  { x: 350, s: 0.72, drift: 10, main: "var(--sunset-3)", stripe: "var(--sunset-2)", dur: 23, delay: 2.2 },
  { x: 168, s: 0.62, drift: 14, main: "var(--sunset-1)", stripe: "var(--brand-foreground)", dur: 17, delay: 5 },
  { x: 60, s: 0.5, drift: 12, main: "var(--sunset-3)", stripe: "var(--sunset-4)", dur: 25, delay: 8.5 },
  { x: 392, s: 0.46, drift: -16, main: "var(--brand-foreground)", stripe: "var(--sunset-3)", dur: 21, delay: 11 },
];

/** Balonun yolculuğu: vadide (y=232) doğar, ufkun üstünde (y=56) kaybolur. */
const RISE_FROM = 232;
const RISE_TO = 56;

const ENVELOPE = "M0 -30C17 -30 25 -17 25 -5C25 8 13 15 7 23L-7 23C-13 15-25 8-25-5C-25-17-17-30 0-30Z";

function Balloon({ main, stripe }: { main: string; stripe: string }) {
  return (
    <g>
      <path d={ENVELOPE} fill={main} />
      <path d={ENVELOPE} fill={stripe} transform="scale(0.55 1)" />
      <path d={ENVELOPE} fill={main} transform="scale(0.2 1)" />
      <path d="M-24.4 -2 Q0 4 24.4 -2" stroke="black" strokeOpacity="0.1" strokeWidth="1.4" fill="none" />
      <ellipse cx="-11" cy="-14" rx="3.6" ry="9" fill="white" opacity="0.28" transform="rotate(18 -11 -14)" />
      <path d="M-7 23 L-4.5 30 M7 23 L4.5 30" stroke="var(--sunset-4)" strokeWidth="0.9" />
      <rect x="-5" y="30" width="10" height="7" rx="1.6" fill="var(--sunset-4)" />
    </g>
  );
}

export function Nevsehir({ className, compact = false, delay = 0, sun = true, night = false }: SceneProps) {
  // Gece balon uçmaz; güneş de yok
  const balloons = night ? [] : compact ? BALLOONS.slice(0, 3) : BALLOONS;
  const showSun = sun && !night;
  const sunId = `sun-${useId().replace(/:/g, "")}`;

  return (
    <svg
      viewBox="0 0 400 260"
      preserveAspectRatio="xMidYMax slice"
      overflow="visible"
      className={cn("pointer-events-none overflow-visible", className)}
      aria-hidden
    >
      <defs>
        <radialGradient id={sunId} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="var(--sunset-3)" stopOpacity="0.95" />
          <stop offset="0.45" stopColor="var(--sunset-3)" stopOpacity="0.5" />
          <stop offset="1" stopColor="var(--sunset-3)" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Güneş */}
      {showSun && (
        <motion.g
          initial={{ y: 50, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 2.2, delay, ease: [0.22, 1, 0.36, 1] }}
        >
          <circle cx="300" cy="184" r="104" fill={`url(#${sunId})`} />
          <circle cx="300" cy="184" r="30" fill="var(--sunset-3)" opacity="0.9" />
        </motion.g>
      )}

      {/* Uzak peribacaları */}
      <motion.g
        initial={{ y: 30, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 1.4, delay: delay + 0.2, ease: [0.22, 1, 0.36, 1] }}
      >
        <path
          d={`M0 ${BASE} L0 222 Q60 206 120 214 T240 208 T400 216 L400 ${BASE}Z`}
          fill="var(--sunset-4)"
          opacity="0.32"
        />
        {FAR.map(([c, w, h]) => {
          const p = chimney(c, w, h);
          return (
            <g key={c} fill="var(--sunset-4)" opacity="0.42">
              <path d={p.body} />
              <path d={p.cap} />
            </g>
          );
        })}
      </motion.g>

      {/* Balonlar */}
      {/* CSS ile (globals.css › balloon-rise, sway): her karede JS çalışmaz, yol aynı */}
      {balloons.map((b, i) => (
        <g key={i} transform={`translate(${b.x} 0)`}>
          <g
            className="[transform-origin:center] [transform-box:fill-box]"
            style={
              {
                animation: `balloon-rise ${b.dur}s linear ${delay + 0.4 + b.delay}s infinite both`,
                "--y0": `${RISE_FROM}px`,
                "--y1": `${RISE_FROM - 40}px`,
                "--y2": `${RISE_TO + 40}px`,
                "--y3": `${RISE_TO}px`,
                "--x1": `${b.drift * 0.25}px`,
                "--x2": `${b.drift * 0.75}px`,
                "--x3": `${b.drift}px`,
                "--s0": b.s,
                "--s1": b.s * 0.92,
                "--s2": b.s * 0.62,
                "--s3": b.s * 0.48,
              } as CSSProperties
            }
          >
            <g
              className="[transform-origin:center] [transform-box:fill-box]"
              style={{ animation: `sway ${5 + i}s ease-in-out infinite` }}
            >
              <Balloon main={b.main} stripe={b.stripe} />
            </g>
          </g>
        </g>
      ))}

      {/* Yakın peribacaları + yanan pencereler */}
      <motion.g
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 1.4, delay: delay + 0.35, ease: [0.22, 1, 0.36, 1] }}
      >
        <path
          d={`M0 ${BASE} L0 238 Q80 228 160 236 T320 232 T400 238 L400 ${BASE}Z`}
          fill="var(--sunset-4)"
          opacity="0.9"
        />
        {NEAR.map(([c, w, h, windows], i) => {
          const p = chimney(c, w, h);
          return (
            <g key={c}>
              <path d={p.body} fill="var(--sunset-4)" opacity="0.88" />
              <path d={p.cap} fill="var(--sunset-4)" />
              {Array.from({ length: windows }, (_, k) => (
                <motion.ellipse
                  key={k}
                  cx={c + (k % 2 ? 5 : -5)}
                  cy={p.top + 26 + k * 18}
                  rx="2.6"
                  ry="3.6"
                  fill="var(--sunset-3)"
                  animate={{ opacity: [0.55, 1, 0.7, 1, 0.55] }}
                  transition={{ duration: 3 + ((i + k) % 3), repeat: Infinity, delay: (i + k) * 0.4 }}
                />
              ))}
            </g>
          );
        })}
      </motion.g>
    </svg>
  );
}
