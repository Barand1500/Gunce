"use client";

import { motion } from "motion/react";
import { useId } from "react";
import { cn } from "@/lib/utils";
import type { SceneProps } from "./types";

/**
 * Paris — Seine kıyısından gün batımı. Uzakta Montmartre tepesinde Sacré-Cœur, karşı kıyıda
 * mansart çatılı Haussmann sıraları ve Invalides'in kubbesi, sağda Eyfel Kulesi. Önünde taş köprü,
 * nehirde camlı tur teknesi geçer; beri kıyıda fener direği ve korkuluğa yaslanmış bir bisiklet.
 * Gece (kilit ekranı) Eyfel ışıl ışıl yanıp söner.
 */

const EASE = [0.22, 1, 0.36, 1] as const;
const BANK = 228; // karşı kıyı
const WATER = 232;

/** Sunucu ve tarayıcı aynı sayıyı üretsin (Math.sin son basamakta ayrışabilir) */
const r2 = (n: number) => Math.round(n * 100) / 100;
const rnd = (n: number) => {
  const x = Math.sin(n * 57.3 + 7.7) * 43758.5453;
  return Math.round((x - Math.floor(x)) * 1000) / 1000;
};

const SUN_X = 150;
const SUN_Y = 186;

/* Eyfel Kulesi */
const EX = 290;
const EIFFEL = [
  // Ayaklar ve aradaki kemer
  `M${EX - 26} ${BANK} Q${EX - 18} 214 ${EX - 15.5} 199 H${EX + 15.5} Q${EX + 18} 214 ${EX + 26} ${BANK} H${EX + 14} A14 20 0 0 0 ${EX - 14} ${BANK} Z`,
  // Birinci katla ikinci kat arası
  `M${EX - 14.2} 196 Q${EX - 10} 181 ${EX - 8} 166 H${EX + 8} Q${EX + 10} 181 ${EX + 14.2} 196 Z`,
  // Gövde: incelerek yükselir
  `M${EX - 7} 164 Q${EX - 3.4} 128 ${EX - 2} 100 H${EX + 2} Q${EX + 3.4} 128 ${EX + 7} 164 Z`,
  // Tepedeki oda ve külah
  `M${EX - 2.8} 100.4 V95 H${EX + 2.8} V100.4 Z M${EX - 2.2} 95.2 L${EX} 91.6 L${EX + 2.2} 95.2 Z`,
].join(" ");

/** Gece ışıltısı: kule boyunca rastgele yanıp sönen noktalar */
const SPARKLES = Array.from({ length: 14 }, (_, i) => {
  const y = r2(108 + rnd(i + 40) * 118);
  // O yükseklikte kulenin yarı genişliği (kabaca)
  const half = y > 199 ? 15 + ((y - 199) / 29) * 9 : y > 166 ? 8 + ((y - 166) / 30) * 6 : 2 + ((y - 100) / 64) * 5;
  return { x: r2(EX + (rnd(i + 80) * 2 - 1) * half * 0.8), y, d: r2(rnd(i + 120) * 2.4), dur: r2(1.1 + rnd(i + 160) * 1.2) };
});

/** Karşı kıyının Haussmann sıraları (Eyfel'in solunda): gövde + mansart çatı + bacalar */
const BLOCKS = Array.from({ length: 13 }, (_, i) => {
  const w = r2(15 + rnd(i + 10) * 6);
  const x = r2(-12 + i * 19.5 + rnd(i + 20) * 2);
  const h = r2(11 + rnd(i + 30) * 7);
  return { x, w, h };
}).filter((b) => b.x < 250 && Math.abs(b.x + b.w / 2 - 128) > 14);

const block = ({ x, w, h }: { x: number; w: number; h: number }) => {
  const top = r2(BANK - h);
  return (
    `M${x} ${BANK} V${top} L${r2(x + 2)} ${r2(top - 4.6)} H${r2(x + w - 2)} L${x + w} ${top} V${BANK} Z ` +
    `M${r2(x + 3)} ${r2(top - 4)} V${r2(top - 7)} H${r2(x + 4.4)} V${r2(top - 4)} Z ` +
    `M${r2(x + w - 5)} ${r2(top - 4)} V${r2(top - 6.4)} H${r2(x + w - 3.6)} V${r2(top - 4)} Z`
  );
};

/** Pencereler akşam oldukça sırayla yanar */
const WINDOWS = BLOCKS.flatMap((b, i) => {
  const out: { x: number; y: number; order: number }[] = [];
  for (let r = 0; r < 2; r++)
    for (const c of [0.28, 0.62]) {
      const k = i * 31 + r * 7 + c * 10;
      if (rnd(k) < 0.4) out.push({ x: r2(b.x + b.w * c), y: r2(BANK - b.h + 3 + r * 4.6), order: rnd(k + 3) });
    }
  return out;
}).sort((a, b) => a.order - b.order);

/** Kıyı ağaçları: Eyfel'in ayaklarını yarı yarıya saklar */
const TREES = Array.from({ length: 12 }, (_, i) => ({
  x: r2(240 + i * 9.6 + rnd(i + 70) * 3),
  y: r2(222 + rnd(i + 90) * 2),
  r: r2(4.6 + rnd(i + 110) * 2.6),
}));

/* Taş köprü (Iéna gibi): kemerli, ayakları suya iner */
const PIERS = [196, 238, 280, 322, 364];
const SPANS = PIERS.slice(1).map((b, i) => [PIERS[i], b] as const);

/** Kuş: iki kavisli kanat, kanat çırpar */
const WING_UP = "M-3.2 -0.2 Q-1.6 -2 0 0 Q1.6 -2 3.2 -0.2";
const WING_DOWN = "M-3.2 -1 Q-1.6 0.6 0 0 Q1.6 0.6 3.2 -1";
function Bird({ x, y, s = 1, flap = 0.9, d = 0 }: { x: number; y: number; s?: number; flap?: number; d?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <motion.path
        d={WING_UP}
        fill="none"
        stroke="var(--sunset-4)"
        strokeWidth="0.75"
        strokeLinecap="round"
        animate={{ d: [WING_UP, WING_DOWN, WING_UP] }}
        transition={{ duration: flap, repeat: Infinity, ease: "easeInOut", delay: d }}
      />
    </g>
  );
}

export function Paris({ className, compact = false, delay = 0, sun = true, night = false }: SceneProps) {
  const id = useId().replace(/:/g, "");
  const sunId = `par-sun-${id}`;
  const glowId = `par-glow-${id}`;
  const moving = !night;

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

      {/* Gökte süzülen iki kuş */}
      {moving && !compact && (
        <motion.g
          initial={{ x: 0, y: 0, opacity: 0 }}
          animate={{ x: [0, 70, 140], y: [0, -8, 4], opacity: [0, 1, 1, 0] }}
          transition={{ duration: 30, delay: delay + 2.5, repeat: Infinity, ease: "linear", times: [0, 0.15, 0.85, 1] }}
        >
          <Bird x={60} y={104} s={1.2} flap={1.3} />
          <Bird x={75} y={111} s={0.9} flap={1.1} d={0.3} />
        </motion.g>
      )}

      {/* Uzak: Montmartre ve Sacré-Cœur */}
      <motion.g initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 1.4, delay: delay + 0.2, ease: EASE }}>
        <g fill="var(--sunset-4)" opacity="0.36">
          <path d={`M-12 ${WATER} L-12 206 Q18 194 58 192.6 Q96 194 132 209 T220 214 T410 211 L410 ${WATER} Z`} />
          {/* Sacré-Cœur: gövde, yan kubbeler, kasnak, ana kubbe ve çan kulesi */}
          <rect x="46" y="184" width="24" height="9.4" />
          <path d="M47.6 184.2 A3 3.4 0 0 1 53.6 184.2 Z M62.4 184.2 A3 3.4 0 0 1 68.4 184.2 Z" />
          <rect x="53.6" y="177.4" width="8.8" height="7" />
          <path d="M52.8 177.6 Q52.8 169.6 58 168.6 Q63.2 169.6 63.2 177.6 Z" />
          <rect x="57.3" y="164.2" width="1.4" height="4.6" />
          <path d="M57 164.4 L58 161.6 L59 164.4 Z" />
          <rect x="71" y="176" width="3.6" height="17.4" />
          <path d="M70.6 176.2 Q72.8 171.2 75 176.2 Z" />
        </g>
      </motion.g>

      {/* Orta: karşı kıyı, Invalides, Eyfel, ağaçlar */}
      <motion.g initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 1.4, delay: delay + 0.3, ease: EASE }}>
        <g fill="var(--sunset-4)" opacity="0.8">
          <rect x="-40" y={BANK - 1} width="480" height={WATER - BANK + 2} />
          {BLOCKS.map((b, i) => (
            <path key={i} d={block(b)} />
          ))}
          {/* Invalides: kasnak, kubbe, fener ve sivri tepe */}
          <rect x="114" y="214" width="28" height="14" />
          <rect x="120" y="203" width="16" height="11.4" />
          <path d="M119 203.4 Q119 191 128 189.6 Q137 191 137 203.4 Z" />
          <rect x="126.6" y="184.4" width="2.8" height="5.6" />
          <path d="M126.4 184.6 L128 177.6 L129.6 184.6 Z" />

          <path d={EIFFEL} />
          <rect x={EX - 17.6} y="195.4" width="35.2" height="3.8" rx="0.4" />
          <rect x={EX - 9.6} y="163.4" width="19.2" height="2.8" rx="0.4" />
          <rect x={EX - 0.35} y="82" width="0.7" height="10" />

          {TREES.map((t, i) => (
            <circle key={i} cx={t.x} cy={t.y} r={t.r} />
          ))}
        </g>

        {/* Kemerin altından görünen ince kafes çizgileri */}
        <g stroke="var(--sunset-3)" strokeWidth="0.35" opacity="0.28" fill="none">
          <path d={`M${EX - 15} 199.4 L${EX} 207.6 L${EX + 15} 199.4 M${EX - 13} 194 L${EX - 6} 168 M${EX + 13} 194 L${EX + 6} 168 M${EX - 6.4} 162 L${EX - 1.8} 104 M${EX + 6.4} 162 L${EX + 1.8} 104`} />
        </g>

        {/* Pencerelerde yanan ışıklar */}
        <g fill="var(--sunset-3)">
          {WINDOWS.map((w, i) => (
            <motion.rect
              key={`${w.x}-${w.y}`}
              x={w.x}
              y={w.y}
              width="1.3"
              height="1.6"
              initial={{ opacity: night ? 0.85 : 0 }}
              animate={{ opacity: 0.85 }}
              transition={{ duration: 0.6, delay: night ? 0 : delay + 1.7 + i * 0.12 }}
            />
          ))}
        </g>

        {/* Eyfel'in katlarında yanan ışıklar */}
        <g fill="var(--sunset-3)">
          {[
            [EX - 12, 196.6, 24],
            [EX - 7, 164.4, 14],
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
              transition={{ duration: 0.8, delay: night ? 0 : delay + 2 + i * 0.3 }}
            />
          ))}
        </g>
        {/* Tepedeki fener */}
        <motion.circle
          cx={EX}
          cy="97"
          r="8"
          fill={`url(#${glowId})`}
          initial={{ opacity: 0 }}
          animate={{ opacity: night ? [0.4, 0.95, 0.4] : [0, 0.7] }}
          transition={night ? { duration: 3.4, repeat: Infinity, ease: "easeInOut" } : { duration: 1, delay: delay + 2.6 }}
        />
        {/* Gece: Eyfel ışıl ışıl */}
        {night && (
          <g fill="var(--brand-foreground)">
            {SPARKLES.map((s, i) => (
              <motion.circle
                key={i}
                cx={s.x}
                cy={s.y}
                r="0.7"
                initial={{ opacity: 0 }}
                animate={{ opacity: [0, 1, 0] }}
                transition={{ duration: s.dur, repeat: Infinity, delay: s.d, repeatDelay: 1.6, ease: "easeInOut" }}
              />
            ))}
          </g>
        )}
      </motion.g>

      {/* Seine */}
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

      {/* Taş köprü */}
      <motion.g initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 1.4, delay: delay + 0.32, ease: EASE }}>
        <g fill="var(--sunset-4)" opacity="0.86">
          <rect x={PIERS[0] - 4} y="225.4" width={PIERS[PIERS.length - 1] - PIERS[0] + 8} height="3.4" />
          <rect x={PIERS[0] - 4} y="224.2" width={PIERS[PIERS.length - 1] - PIERS[0] + 8} height="0.8" />
          {SPANS.map(([a, b]) => (
            <path key={a} d={`M${a} 228.6 H${b} V235 Q${(a + b) / 2} 229 ${a} 235 Z`} />
          ))}
          {PIERS.map((x) => (
            <rect key={x} x={x - 2.6} y="228.6" width="5.2" height="9" />
          ))}
          {PIERS.map((x) => (
            <rect key={`l${x}`} x={x - 0.3} y="219.6" width="0.6" height="4.8" />
          ))}
        </g>
        <g fill="var(--sunset-3)">
          {PIERS.map((x, i) => (
            <motion.circle
              key={x}
              cx={x}
              cy="219.4"
              r="0.9"
              initial={{ opacity: night ? 0.9 : 0 }}
              animate={{ opacity: 0.9 }}
              transition={{ duration: 0.6, delay: night ? 0 : delay + 2.2 + i * 0.18 }}
            />
          ))}
        </g>
      </motion.g>

      {/* Tur teknesi: camlı, alçak, ışıklı */}
      {moving && (
        <g transform="translate(0 246)">
          <motion.g initial={{ x: -60 }} animate={{ x: [-60, 450] }} transition={{ duration: 56, delay: delay + 0.8, repeat: Infinity, ease: "linear" }}>
            <motion.g animate={{ y: [0, -0.5, 0] }} transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }}>
              <path d="M-22 -2.4 H21 Q23.4 -2.2 24 -0.6 Q22 1 18 1 H-19 Q-21.6 0.6 -22 -2.4 Z" fill="var(--sunset-4)" />
              <path d="M-18 -2.4 V-6 Q-17.4 -7.6 -14 -7.6 H14 Q17.6 -7.6 18.4 -5.6 L19 -2.4 Z" fill="var(--sunset-4)" />
              <g fill="var(--sunset-3)" opacity="0.9">
                {[-15.6, -12, -8.4, -4.8, -1.2, 2.4, 6, 9.6, 13.2].map((x) => (
                  <rect key={x} x={x} y="-6.2" width="2.4" height="2.6" rx="0.3" />
                ))}
              </g>
              <path d="M-21 -2.4 V-4.2 M23 -1.6 V-4" stroke="var(--sunset-4)" strokeWidth="0.6" />
            </motion.g>
            {/* Ardında kalan iz */}
            <path d="M-36 2.6 H-24 M-32 4.2 H-26" stroke="var(--sunset-3)" strokeWidth="0.6" strokeLinecap="round" opacity="0.4" />
          </motion.g>
        </g>
      )}

      {/* Yakın: beri kıyı, fener direği, bisiklet */}
      <motion.g initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 1.4, delay: delay + 0.35, ease: EASE }}>
        <g opacity="0.92">
          {/* Taş parapet */}
          <path d="M-20 262 V251.4 H420 V262 Z" fill="var(--sunset-4)" />
          <rect x="-20" y="249.6" width="440" height="2.2" rx="0.6" fill="var(--sunset-4)" />

          {/* Korkuluğa yaslanmış bisiklet */}
          <g stroke="var(--sunset-4)" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <circle cx="62" cy="243.6" r="4.6" strokeWidth="0.8" />
            <circle cx="79" cy="243.6" r="4.6" strokeWidth="0.8" />
            <path d="M62 243.6 L67.6 236.4 H76.4 L79 243.6 M67.6 236.4 L71 243.6 L76.4 236.4 M71 243.6 H62" strokeWidth="0.9" />
            <path d="M67.6 236.4 L66.8 234.2 M65.4 234 H68.4 M76.4 236.4 L77.4 233 M76 232.8 L78.8 233.4" strokeWidth="0.9" />
          </g>
          {/* Ön sepette bir baget */}
          <path d="M77.4 232.6 H82.4 V235.6 H78.2 Z" fill="var(--sunset-4)" />
          <path d="M79 232.8 L83 228.8" stroke="var(--sunset-4)" strokeWidth="1.2" strokeLinecap="round" />

          {/* Fener direği: kaide, gövde, iki kollu fener */}
          <g fill="var(--sunset-4)">
            <path d="M348 249.8 L349.6 244 H354.4 L356 249.8 Z" />
            <rect x="351" y="214" width="2" height="30" />
            <rect x="350.2" y="226" width="3.6" height="1.2" rx="0.4" />
            <path d="M352 216.6 Q352 212.4 345.4 212.4 M352 216.6 Q352 212.4 358.6 212.4" stroke="var(--sunset-4)" strokeWidth="1" fill="none" />
            <path d="M343.6 212.6 H347.2 L346.6 208 H344.2 Z M356.8 212.6 H360.4 L359.8 208 H357.4 Z" />
            <path d="M343.8 208.2 L345.4 205.6 L347 208.2 Z M357 208.2 L358.6 205.6 L360.2 208.2 Z" />
          </g>
          <circle cx="345.4" cy="210.6" r="7" fill={`url(#${glowId})`} opacity="0.6" />
          <circle cx="358.6" cy="210.6" r="7" fill={`url(#${glowId})`} opacity="0.6" />
          <rect x="344.6" y="209" width="1.6" height="2.6" fill="var(--sunset-3)" />
          <rect x="357.8" y="209" width="1.6" height="2.6" fill="var(--sunset-3)" />
        </g>
      </motion.g>
    </svg>
  );
}
