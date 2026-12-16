"use client";

import { motion } from "motion/react";
import { useId } from "react";
import { cn } from "@/lib/utils";
import type { SceneProps } from "./types";

/**
 * Tokyo — Sumida kıyısından Asakusa'ya gün batımı. Ufukta karlı Fuji, önünde Sensō-ji'nin beş katlı
 * pagodası, sağda incecik Skytree. Nehirde fenerli yakatabune süzülür; önde sakura dalından
 * yapraklar savrulur, kıyıda taş fener yanar. Gece (kilit ekranı) Skytree'nin tepe ışığı kırpışır.
 */

const EASE = [0.22, 1, 0.36, 1] as const;
const BANK = 228;
const WATER = 232;

/** Sunucu ve tarayıcı aynı sayıyı üretsin */
const r2 = (n: number) => Math.round(n * 100) / 100;
const rnd = (n: number) => {
  const x = Math.sin(n * 57.3 + 7.7) * 43758.5453;
  return Math.round((x - Math.floor(x)) * 1000) / 1000;
};

const SUN_X = 222;
const SUN_Y = 190;

/* Fuji: geniş etekli, tepesi karlı */
const FUJI_X = 112;
const FUJI = `M-14 ${WATER} L-14 222 Q30 221 62 206 Q84 190 101 166 Q108 157 ${FUJI_X} 156 Q116 157 123 166 Q140 190 162 206 Q194 221 240 222 L410 222 L410 ${WATER} Z`;
const SNOW = `M101 166 Q108 157 ${FUJI_X} 156 Q116 157 123 166 L119.6 170.4 L116.4 167 L113 172 L109.4 167.6 L105.6 171.4 Z`;

/* Pagoda: beş kat, ucu kalkık saçaklar, tepede sōrin */
const PX = 158;
const TIERS = Array.from({ length: 5 }, (_, i) => {
  const bottom = i === 0 ? BANK : BANK - 1 - i * 9;
  const h = i === 0 ? 6 : 5;
  const y = bottom - h; // saçağın alt kenarı
  return { bottom, y, hw: r2(14 - i * 1.5), bw: r2(6.4 - i * 0.6) };
});
const PAGODA = TIERS.map(({ bottom, y, hw, bw }) => {
  const body = `M${r2(PX - bw)} ${bottom} V${y} H${r2(PX + bw)} V${bottom} Z`;
  const roof =
    `M${r2(PX - hw)} ${r2(y - 1.4)} Q${r2(PX - hw * 0.7)} ${r2(y - 1.8)} ${r2(PX - hw * 0.45)} ${y - 4} ` +
    `H${r2(PX + hw * 0.45)} Q${r2(PX + hw * 0.7)} ${r2(y - 1.8)} ${r2(PX + hw)} ${r2(y - 1.4)} Q${PX} ${r2(y + 0.6)} ${r2(PX - hw)} ${r2(y - 1.4)} Z`;
  return body + " " + roof;
}).join(" ");
const PAGODA_TOP = TIERS[4].y - 4;

/* Skytree: üç ayaklı taban, incelen gövde, iki gözlem katı, anten */
const SX = 334;
const SKYTREE = [
  `M${SX - 9} ${BANK} L${SX - 3.2} 178 H${SX + 3.2} L${SX + 9} ${BANK} H${SX + 4} L${SX} 206 L${SX - 4} ${BANK} Z`,
  `M${SX - 3.2} 178.4 L${SX - 2.2} 124 H${SX + 2.2} L${SX + 3.2} 178.4 Z`,
  `M${SX - 5.6} 156 H${SX + 5.6} V152.6 Q${SX + 5.6} 150 ${SX + 3.4} 149.6 H${SX - 3.4} Q${SX - 5.6} 150 ${SX - 5.6} 152.6 Z`,
  `M${SX - 3.8} 125.6 H${SX + 3.8} V123.2 Q${SX} 121 ${SX - 3.8} 123.2 Z`,
  `M${SX - 1.4} 122 L${SX - 0.7} 96 H${SX + 0.7} L${SX + 1.4} 122 Z`,
].join(" ");

/** Karşı kıyının alçak, düz damlı binaları (pagoda ile Skytree'nin çevresi boş kalmaz) */
const BLOCKS = Array.from({ length: 24 }, (_, i) => ({
  x: r2(-12 + i * 18 + rnd(i + 10) * 4),
  w: r2(10 + rnd(i + 20) * 8),
  h: r2(5 + rnd(i + 30) * (i > 15 ? 14 : 8)),
})).filter((b) => Math.abs(b.x + b.w / 2 - PX) > 18);

const WINDOWS = BLOCKS.flatMap((b, i) => {
  const out: { x: number; y: number; order: number }[] = [];
  const rows = Math.max(1, Math.floor((b.h - 2) / 4));
  for (let r = 0; r < rows; r++)
    for (const c of [0.3, 0.66]) {
      const k = i * 37 + r * 11 + c * 10;
      if (rnd(k) < 0.32) out.push({ x: r2(b.x + b.w * c), y: r2(BANK - b.h + 2 + r * 4), order: rnd(k + 5) });
    }
  return out;
}).sort((a, b) => a.order - b.order);

/** Pagodanın yanındaki sakura kümeleri (orta katman) */
const MID_BLOSSOM = Array.from({ length: 7 }, (_, i) => ({
  x: r2(128 + i * 9 + (i > 2 ? 20 : 0) + rnd(i + 3) * 3),
  y: r2(222 + rnd(i + 8) * 3),
  r: r2(4 + rnd(i + 13) * 2.4),
}));

/** Öndeki sakura ağacının çiçek kümeleri (sol üst köşeden sarkar) */
const NEAR_BLOSSOM = Array.from({ length: 22 }, (_, i) => {
  const t = i / 21;
  return {
    x: r2(-14 + t * 92 + (rnd(i + 40) - 0.5) * 14),
    y: r2(150 + t * 26 + Math.sin(t * 5) * 8 + (rnd(i + 60) - 0.5) * 14),
    r: r2(5 + rnd(i + 80) * 4.6),
  };
});

/** Savrulan yapraklar: daldan düşüp sağa doğru süzülür */
const PETALS = Array.from({ length: 6 }, (_, i) => ({
  x: r2(10 + rnd(i + 100) * 70),
  y: r2(160 + rnd(i + 120) * 18),
  dx: r2(60 + rnd(i + 140) * 80),
  dur: r2(9 + rnd(i + 160) * 6),
  d: r2(i * 1.7),
}));

export function Tokyo({ className, compact = false, delay = 0, sun = true, night = false }: SceneProps) {
  const id = useId().replace(/:/g, "");
  const sunId = `tok-sun-${id}`;
  const glowId = `tok-glow-${id}`;
  const moving = !night;
  const petals = compact ? PETALS.slice(0, 3) : PETALS;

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
        <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="var(--sunset-3)" stopOpacity="0.9" />
          <stop offset="1" stopColor="var(--sunset-3)" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Güneş */}
      {sun && !night && (
        <motion.g initial={{ y: 50, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 2.2, delay, ease: EASE }}>
          <circle cx={SUN_X} cy={SUN_Y} r="104" fill={`url(#${sunId})`} />
          <circle cx={SUN_X} cy={SUN_Y} r="30" fill="var(--sunset-3)" opacity="0.9" />
        </motion.g>
      )}

      {/* Uzak: Fuji */}
      <motion.g initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 1.4, delay: delay + 0.2, ease: EASE }}>
        <path d={FUJI} fill="var(--sunset-4)" opacity="0.34" />
        <path d={SNOW} fill="var(--brand-foreground)" opacity={night ? 0.22 : 0.4} />
      </motion.g>

      {/* Orta: Asakusa — binalar, pagoda, Skytree, sakura */}
      <motion.g initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 1.4, delay: delay + 0.3, ease: EASE }}>
        <g fill="var(--sunset-4)" opacity="0.8">
          <rect x="-40" y={BANK - 1} width="480" height={WATER - BANK + 2} />
          <path d={SKYTREE} />
          {BLOCKS.map((b, i) => (
            <rect key={i} x={b.x} y={r2(BANK - b.h)} width={b.w} height={b.h + 1} />
          ))}
          <path d={PAGODA} />
          {/* Sōrin: halkalı tepe direği */}
          <rect x={PX - 0.5} y={PAGODA_TOP - 15} width="1" height="15.4" />
          {[0, 1, 2, 3, 4, 5].map((k) => (
            <rect key={k} x={PX - 1.5} y={PAGODA_TOP - 3 - k * 2} width="3" height="0.7" rx="0.3" />
          ))}
        </g>
        <g fill="var(--sunset-1)" opacity="0.7">
          {MID_BLOSSOM.map((b, i) => (
            <circle key={i} cx={b.x} cy={b.y} r={b.r} />
          ))}
        </g>

        {/* Pencerelerde ve pagodanın saçak fenerlerinde yanan ışıklar */}
        <g fill="var(--sunset-3)">
          {WINDOWS.map((w, i) => (
            <motion.rect
              key={`${w.x}-${w.y}`}
              x={w.x}
              y={w.y}
              width="1.2"
              height="1.4"
              initial={{ opacity: night ? 0.85 : 0 }}
              animate={{ opacity: 0.85 }}
              transition={{ duration: 0.6, delay: night ? 0 : delay + 1.7 + i * 0.1 }}
            />
          ))}
          {TIERS.map((t, i) => (
            <motion.circle
              key={t.y}
              cx={r2(PX - t.hw + 0.6)}
              cy={r2(t.y + 0.4)}
              r="0.7"
              initial={{ opacity: night ? 0.95 : 0 }}
              animate={{ opacity: 0.95 }}
              transition={{ duration: 0.6, delay: night ? 0 : delay + 2 + i * 0.15 }}
            />
          ))}
        </g>
        {/* Skytree'nin gözlem katları ve tepe ışığı */}
        <g fill="var(--sunset-3)">
          {[
            [SX - 4.6, 152.4, 9.2],
            [SX - 3, 123.6, 6],
          ].map(([x, y, w], i) => (
            <motion.rect
              key={y}
              x={x}
              y={y}
              width={w}
              height="0.9"
              rx="0.45"
              initial={{ opacity: night ? 0.9 : 0 }}
              animate={{ opacity: 0.9 }}
              transition={{ duration: 0.8, delay: night ? 0 : delay + 2.2 + i * 0.3 }}
            />
          ))}
        </g>
        <motion.circle
          cx={SX}
          cy="96"
          r="5"
          fill={`url(#${glowId})`}
          initial={{ opacity: 0 }}
          animate={{ opacity: night ? [0.2, 1, 0.2] : [0, 0.6] }}
          transition={night ? { duration: 2.4, repeat: Infinity, ease: "easeInOut" } : { duration: 1, delay: delay + 2.6 }}
        />
      </motion.g>

      {/* Sumida */}
      <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.6, delay: delay + 0.35, ease: EASE }}>
        <rect x="-40" y={WATER} width="480" height="34" fill="var(--sunset-4)" opacity="0.5" />
        {sun && !night && (
          <g fill="var(--sunset-3)">
            {Array.from({ length: 6 }, (_, i) => {
              const w = 30 - i * 3.6;
              return (
                <motion.rect
                  key={i}
                  x={SUN_X - w / 2}
                  y={WATER + 2.4 + i * 3.2}
                  width={w}
                  height="1.1"
                  rx="0.55"
                  animate={{ opacity: [0.22, 0.66, 0.22], x: [0, i % 2 ? 1.8 : -1.8, 0] }}
                  transition={{ duration: 3.2 + (i % 3) * 0.8, repeat: Infinity, ease: "easeInOut", delay: i * 0.25 }}
                />
              );
            })}
          </g>
        )}
        <g fill="var(--sunset-3)" opacity="0.18">
          {Array.from({ length: 12 }, (_, i) => (
            <rect key={i} x={r2(rnd(i + 400) * 390)} y={r2(WATER + 3 + rnd(i + 500) * 16)} width={r2(4 + rnd(i + 600) * 8)} height="0.6" rx="0.3" />
          ))}
        </g>
      </motion.g>

      {/* Yakatabune: çatılı, saçağında fenerler */}
      {moving && (
        <g transform="translate(0 245)">
          <motion.g initial={{ x: 440 }} animate={{ x: [440, -60] }} transition={{ duration: 60, delay: delay + 0.8, repeat: Infinity, ease: "linear" }}>
            <motion.g animate={{ y: [0, -0.5, 0] }} transition={{ duration: 3.6, repeat: Infinity, ease: "easeInOut" }}>
              <path d="M-22 -2.2 Q-23.6 -2.6 -24.4 -4 Q-21 0.8 -16 1 H18 Q21.4 0.6 22.6 -2.2 Z" fill="var(--sunset-4)" />
              <rect x="-17" y="-8.2" width="33" height="6.2" fill="var(--sunset-4)" />
              <path d="M-19.6 -8 Q-1 -11.6 18.6 -8 Z" fill="var(--sunset-4)" />
              <g fill="var(--sunset-3)" opacity="0.92">
                {[-14, -10, -6, -2, 2, 6, 10].map((x) => (
                  <rect key={x} x={x} y="-6.6" width="2.4" height="3" rx="0.3" />
                ))}
              </g>
              {/* Saçak fenerleri */}
              <g fill="var(--sunset-3)">
                {[-15, -7.6, -0.2, 7.2, 14.6].map((x) => (
                  <ellipse key={x} cx={x} cy="-7.4" rx="0.9" ry="1.2" />
                ))}
              </g>
            </motion.g>
            <path d="M26 2.6 H38 M28 4.2 H34" stroke="var(--sunset-3)" strokeWidth="0.6" strokeLinecap="round" opacity="0.4" />
          </motion.g>
        </g>
      )}

      {/* Yakın: sakura ağacı, kıyı, taş fener */}
      <motion.g initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 1.4, delay: delay + 0.35, ease: EASE }}>
        <g opacity="0.92">
          <path d="M-20 262 V251.4 H420 V262 Z" fill="var(--sunset-4)" />
          <rect x="-20" y="249.6" width="440" height="2.2" rx="0.6" fill="var(--sunset-4)" />

          {/* Sakura gövdesi ve dalları */}
          <g stroke="var(--sunset-4)" strokeLinecap="round" fill="none">
            <path d="M6 252 Q12 222 4 196 Q0 180 -12 166" strokeWidth="4.2" />
            <path d="M8 214 Q30 196 52 184 Q66 177 82 178" strokeWidth="2.2" />
            <path d="M5 198 Q22 176 40 164" strokeWidth="1.6" />
            <path d="M40 188 Q48 196 56 198" strokeWidth="1" />
          </g>
          <g fill="var(--sunset-1)">
            {NEAR_BLOSSOM.map((b, i) => (
              <circle key={i} cx={b.x} cy={b.y} r={b.r} opacity={0.7 + rnd(i + 200) * 0.25} />
            ))}
          </g>

          {/* Taş fener (tōrō) */}
          <g fill="var(--sunset-4)">
            <path d="M354 249.8 L355.4 246 H364.6 L366 249.8 Z" />
            <rect x="358" y="234" width="4" height="12.4" />
            <rect x="355.4" y="231.6" width="9.2" height="2.6" rx="0.4" />
            <rect x="356.4" y="225" width="7.2" height="6.8" />
            <path d="M352.6 225.4 Q356 224 357 221.4 H363 Q364 224 367.4 225.4 Z" />
            <path d="M359 221.6 Q360 218.4 361 221.6 Z" />
          </g>
          <circle cx="360" cy="228.4" r="7.4" fill={`url(#${glowId})`} opacity="0.7" />
          <rect x="358.2" y="226.6" width="3.6" height="3.6" fill="var(--sunset-3)" />
        </g>

        {/* Savrulan sakura yaprakları */}
        {moving && (
          <g fill="var(--sunset-1)">
            {petals.map((p, i) => (
              <motion.ellipse
                key={i}
                cx={p.x}
                cy={p.y}
                rx="1.3"
                ry="0.8"
                initial={{ opacity: 0 }}
                animate={{ x: [0, p.dx * 0.1, p.dx * 0.85, p.dx], y: [0, 8, 64, 76], opacity: [0, 0.95, 0.95, 0], rotate: [0, 20, 280, 320] }}
                transition={{ duration: p.dur, delay: delay + 2 + p.d, repeat: Infinity, ease: "linear", times: [0, 0.1, 0.85, 1] }}
              />
            ))}
          </g>
        )}
      </motion.g>
    </svg>
  );
}
