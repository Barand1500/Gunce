"use client";

import { motion } from "motion/react";
import { useId } from "react";
import { cn } from "@/lib/utils";
import type { SceneProps } from "./types";

/**
 * İstanbul — Üsküdar sahilinden Tarihi Yarımada'ya gün batımı. Tepede Süleymaniye'nin kubbeleri
 * ve ince minareleri, solda Sultanahmet, sağda Galata Kulesi, uzakta Boğaz Köprüsü.
 * Önde Kız Kulesi güneşin suya düşen yansımasında durur; vapur martılarıyla karşıya geçer.
 */

const EASE = [0.22, 1, 0.36, 1] as const;
const WATER = 226;

/** Sunucu ve tarayıcı aynı sayıyı üretsin (Math.sin/pow son basamakta ayrışabilir) */
const r2 = (n: number) => Math.round(n * 100) / 100;
const rnd = (n: number) => {
  const x = Math.sin(n * 57.3 + 7.7) * 43758.5453;
  return Math.round((x - Math.floor(x)) * 1000) / 1000;
};

/** Tarihi Yarımada'nın tepe çizgisi */
const hill = (x: number) => {
  const t = Math.min(1, Math.max(0, (x + 12) / 252));
  return r2(225 - 17 * Math.sin(Math.PI * t) ** 0.8);
};
/** Galata sırtı */
const hill2 = (x: number) => {
  const t = Math.min(1, Math.max(0, (x - 228) / 64));
  return r2(WATER - 11 * Math.sin(Math.PI * t) ** 0.9);
};
const sampled = (from: number, to: number, f: (x: number) => number) => {
  let d = `M${from} ${WATER + 4}`;
  for (let x = from; x <= to; x += 4) d += ` L${x} ${f(x)}`;
  return `${d} L${to} ${WATER + 4} Z`;
};
const HILL = sampled(-14, 242, hill);
const HILL2 = sampled(226, 294, hill2);

/** Kubbe: yarım elips, tepesinde alem */
function Dome({ cx, y, r }: { cx: number; y: number; r: number }) {
  return (
    <>
      <path d={`M${cx - r} ${y} A${r} ${r * 0.9} 0 0 1 ${cx + r} ${y} Z`} />
      <rect x={cx - 0.3} y={y - r * 0.9 - (r > 8 ? 4.5 : 2.4)} width="0.6" height={r > 8 ? 4.6 : 2.5} />
    </>
  );
}

/** İnce minare: gövde, iki şerefe, sivri külah */
function Minaret({ x, base, h }: { x: number; base: number; h: number }) {
  const top = base - h;
  return (
    <>
      <rect x={x - 1.05} y={top} width="2.1" height={h} />
      <rect x={x - 1.7} y={top + h * 0.22} width="3.4" height="0.9" rx="0.3" />
      {h > 30 && <rect x={x - 1.7} y={top + h * 0.45} width="3.4" height="0.9" rx="0.3" />}
      <path d={`M${x - 1.25} ${top + 0.2} L${x} ${top - 8} L${x + 1.25} ${top + 0.2} Z`} />
    </>
  );
}

/** Kubbeli cami: gövde, yan yarım kubbeler, kasnak, ana kubbe, minareler */
function Mosque({ cx, scale, minarets }: { cx: number; scale: number; minarets: [number, number][] }) {
  const g = hill(cx) + 2;
  const s = scale;
  return (
    <g>
      <rect x={cx - 27 * s} y={g - 18 * s} width={54 * s} height={20 * s} />
      <rect x={cx - 40 * s} y={g - 9 * s} width={80 * s} height={11 * s} />
      <Dome cx={cx - 24 * s} y={g - 18 * s} r={4.4 * s} />
      <Dome cx={cx + 24 * s} y={g - 18 * s} r={4.4 * s} />
      <Dome cx={cx - 14 * s} y={g - 18 * s} r={10 * s} />
      <Dome cx={cx + 14 * s} y={g - 18 * s} r={10 * s} />
      <rect x={cx - 14 * s} y={g - 27 * s} width={28 * s} height={9.2 * s} />
      <Dome cx={cx} y={g - 27 * s} r={16 * s} />
      {minarets.map(([dx, h]) => (
        <Minaret key={dx} x={cx + dx * s} base={g} h={h * s} />
      ))}
    </g>
  );
}

/** Yarımadaya serpilmiş küçük evler (tepe çizgisine oturur) */
const HOUSES = Array.from({ length: 34 }, (_, i) => {
  const x = r2(-10 + i * 7.4 + rnd(i) * 3);
  const h = r2(3 + rnd(i + 50) * 5);
  return { x, h, w: r2(4.5 + rnd(i + 90) * 3) };
}).filter((p) => p.x < 236);
const HOUSES2 = Array.from({ length: 8 }, (_, i) => ({ x: r2(230 + i * 7.6), h: r2(3 + rnd(i + 200) * 6), w: r2(5 + rnd(i + 300) * 2) }));

const SUN_X = 300;
const SUN_Y = 186;

/* Kız Kulesi (önde, güneşin yansımasında) */
const KIZ_X = 293;

/** Martı: iki kavisli kanat, kanat çırpar */
const WING_UP = "M-3.2 -0.2 Q-1.6 -2 0 0 Q1.6 -2 3.2 -0.2";
const WING_DOWN = "M-3.2 -1 Q-1.6 0.6 0 0 Q1.6 0.6 3.2 -1";
function Gull({ x, y, s = 1, flap = 0.9, d = 0 }: { x: number; y: number; s?: number; flap?: number; d?: number }) {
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

export function Istanbul({ className, compact = false, delay = 0, sun = true, night = false }: SceneProps) {
  const id = useId().replace(/:/g, "");
  const sunId = `ist-sun-${id}`;
  const glowId = `ist-glow-${id}`;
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

      {/* Gökte süzülen iki martı */}
      {moving && !compact && (
        <motion.g
          initial={{ x: 0, y: 0, opacity: 0 }}
          animate={{ x: [0, 60, 120], y: [0, -10, 4], opacity: [0, 1, 1, 0] }}
          transition={{ duration: 28, delay: delay + 2.5, repeat: Infinity, ease: "linear", times: [0, 0.15, 0.85, 1] }}
        >
          <Gull x={150} y={96} s={1.25} flap={1.4} />
          <Gull x={166} y={104} s={0.95} flap={1.2} d={0.3} />
        </motion.g>
      )}

      {/* Uzak: Asya ve Avrupa yakasının tepeleri, Boğaz Köprüsü */}
      <motion.g initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 1.4, delay: delay + 0.2, ease: EASE }}>
        <g fill="var(--sunset-4)" opacity="0.34">
          <path d={`M-10 ${WATER + 2} L-10 216 Q40 208 96 214 T200 210 T300 214 T410 209 L410 ${WATER + 2} Z`} />
        </g>
        <g fill="none" stroke="var(--sunset-4)" opacity="0.5" strokeLinecap="round">
          {/* Kuleler */}
          <path d="M352 212 V184 M355 212 V184 M352 188 H355 M352 199 H355" strokeWidth="1" />
          <path d="M414 212 V184 M417 212 V184 M414 188 H417 M414 199 H417" strokeWidth="1" />
          {/* Yol ve halatlar */}
          <path d="M300 211.6 L420 210.6" strokeWidth="1.2" />
          <path d="M353.5 184.5 Q384 215 415.5 184.5 M353.5 184.5 Q332 203 300 210" strokeWidth="0.6" />
          <g strokeWidth="0.25">
            {Array.from({ length: 11 }, (_, i) => {
              const t = (i + 1) / 12;
              const x = r2((1 - t) * (1 - t) * 353.5 + 2 * (1 - t) * t * 384 + t * t * 415.5);
              const y = r2((1 - t) * (1 - t) * 184.5 + 2 * (1 - t) * t * 215 + t * t * 184.5);
              return <line key={i} x1={x} y1={y} x2={x} y2="211" />;
            })}
          </g>
        </g>
        {/* Köprü ışıkları */}
        <g fill="var(--sunset-3)">
          {Array.from({ length: 9 }, (_, i) => {
            const t = (i + 1) / 10;
            const x = r2((1 - t) * (1 - t) * 353.5 + 2 * (1 - t) * t * 384 + t * t * 415.5);
            const y = r2((1 - t) * (1 - t) * 184.5 + 2 * (1 - t) * t * 215 + t * t * 184.5);
            return (
              <motion.circle
                key={i}
                cx={x}
                cy={y}
                r="0.6"
                initial={{ opacity: night ? 0.9 : 0 }}
                animate={{ opacity: night ? [0.5, 1, 0.5] : [0, 0.75] }}
                transition={night ? { duration: 3, repeat: Infinity, delay: i * 0.25 } : { duration: 0.8, delay: delay + 2 + i * 0.15 }}
              />
            );
          })}
        </g>
      </motion.g>

      {/* Orta: Tarihi Yarımada ve Galata */}
      <motion.g initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 1.4, delay: delay + 0.3, ease: EASE }}>
        <g fill="var(--sunset-4)" opacity="0.8">
          <path d={HILL} />
          <path d={HILL2} />
          {[...HOUSES.map((p) => ({ ...p, g: hill(p.x + p.w / 2) })), ...HOUSES2.map((p) => ({ ...p, g: hill2(p.x + p.w / 2) }))].map((p, i) => (
            <path
              key={i}
              d={`M${p.x} ${p.g + 2} V${p.g - p.h} L${p.x + p.w / 2} ${p.g - p.h - 2} L${p.x + p.w} ${p.g - p.h} V${p.g + 2} Z`}
            />
          ))}

          {/* Sultanahmet: altı minare */}
          <Mosque cx={62} scale={0.78} minarets={[[-32, 40], [32, 40], [-41, 34], [41, 34], [-50, 28], [50, 28]]} />
          {/* Süleymaniye: tepede, dört minare */}
          <Mosque cx={168} scale={1.05} minarets={[[-33, 46], [33, 46], [-44, 36], [44, 36]]} />

          {/* Galata Kulesi */}
          <path d={`M${254 - 6.6} ${hill2(254) + 2} L${254 - 5.6} 180 H${254 + 5.6} L${254 + 6.6} ${hill2(254) + 2} Z`} />
          <rect x={254 - 7.4} y="175.6" width="14.8" height="4.6" rx="0.6" />
          <rect x={254 - 5.8} y="169.4" width="11.6" height="6.4" />
          <path d={`M${254 - 6.6} 169.8 L254 148 L${254 + 6.6} 169.8 Z`} />
          <rect x={254 - 0.3} y="143" width="0.6" height="5.4" />
        </g>

        {/* Galata'nın yanan pencereleri */}
        <g fill="var(--sunset-3)">
          {[-3.6, 0, 3.6].map((dx, i) => (
            <motion.path
              key={dx}
              d={`M${254 + dx - 0.8} 174.4 V172 Q${254 + dx} 170.8 ${254 + dx + 0.8} 172 V174.4 Z`}
              initial={{ opacity: night ? 0.95 : 0 }}
              animate={{ opacity: 0.95 }}
              transition={{ duration: 0.7, delay: night ? 0 : delay + 1.6 + i * 0.2 }}
            />
          ))}
          {[[252, 186], [255.4, 194], [252.4, 203]].map(([x, y], i) => (
            <motion.rect
              key={y}
              x={x}
              y={y}
              width="1.2"
              height="2"
              initial={{ opacity: night ? 0.8 : 0 }}
              animate={{ opacity: 0.8 }}
              transition={{ duration: 0.6, delay: night ? 0 : delay + 2.3 + i * 0.4 }}
            />
          ))}
        </g>

        {/* Yarımadada yanan ışıklar */}
        <g fill="var(--sunset-3)">
          {HOUSES.filter((_, i) => i % 3 === 1).map((p, i) => (
            <motion.rect
              key={p.x}
              x={p.x + p.w / 2 - 0.6}
              y={hill(p.x + p.w / 2) - p.h + 1.4}
              width="1.2"
              height="1.4"
              initial={{ opacity: night ? 0.85 : 0 }}
              animate={{ opacity: 0.85 }}
              transition={{ duration: 0.6, delay: night ? 0 : delay + 1.8 + rnd(i + 5) * 3 }}
            />
          ))}
        </g>
      </motion.g>

      {/* Boğaz */}
      <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.6, delay: delay + 0.35, ease: EASE }}>
        <rect x="-40" y={WATER} width="480" height="40" fill="var(--sunset-4)" opacity="0.5" />
        {sun && !night && (
          <g fill="var(--sunset-3)">
            {Array.from({ length: 8 }, (_, i) => {
              const w = 36 - i * 3.4;
              return (
                <motion.rect
                  key={i}
                  x={SUN_X - w / 2}
                  y={WATER + 2.6 + i * 3.4}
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
        {/* Uzakta kıpırdayan dalga çizgileri */}
        <g fill="var(--sunset-3)" opacity="0.18">
          {Array.from({ length: 14 }, (_, i) => (
            <rect key={i} x={rnd(i + 400) * 390} y={WATER + 3 + rnd(i + 500) * 26} width={4 + rnd(i + 600) * 8} height="0.6" rx="0.3" />
          ))}
        </g>
      </motion.g>

      {/* Vapur: martılarıyla karşıya geçer */}
      {moving && (
        <g transform="translate(0 241)">
          <motion.g initial={{ x: 440 }} animate={{ x: [440, -50] }} transition={{ duration: 52, delay: delay + 0.8, repeat: Infinity, ease: "linear" }}>
            <motion.g animate={{ y: [0, -0.6, 0], rotate: [-0.5, 0.5, -0.5] }} transition={{ duration: 3.6, repeat: Infinity, ease: "easeInOut" }}>
              {/* Gövde: pruvası hafif kalkık */}
              <path d="M-17 -2.6 Q-16 0 -13 0.6 H13 Q16 0 17.4 -2.8 Z" fill="var(--sunset-4)" />
              {/* İki kat güverte */}
              <path d="M-13 -2.6 V-6.4 H12 V-2.6 Z M-10 -6.4 V-9.4 H9 V-6.4 Z" fill="var(--sunset-4)" />
              <g fill="var(--sunset-3)" opacity="0.9">
                {[-11, -8.2, -5.4, -2.6, 0.2, 3, 5.8, 8.6].map((x) => (
                  <rect key={x} x={x} y="-5.2" width="1.4" height="1.3" />
                ))}
              </g>
              {/* Baca ve bandı */}
              <path d="M-1.6 -9.4 L-1.2 -14.6 H1.8 L2 -9.4 Z" fill="var(--sunset-4)" />
              <rect x="-1.3" y="-13.4" width="3.2" height="0.8" fill="var(--sunset-3)" opacity="0.8" />
              {/* Duman */}
              {[0, 1, 2].map((k) => (
                <motion.circle
                  key={k}
                  cx="0.3"
                  cy="-15.4"
                  r="1.4"
                  fill="var(--brand-foreground)"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: [0, 0.32, 0], x: [0, 3.5, 8], y: [0, -4, -8], scale: [0.6, 1.4, 2.2] }}
                  transition={{ duration: 3.6, repeat: Infinity, delay: k * 1.2, ease: "easeOut" }}
                />
              ))}
            </motion.g>
            {/* Peşindeki martılar */}
            <Gull x={22} y={-20} s={0.8} flap={0.8} />
            {!compact && <Gull x={30} y={-14} s={0.65} flap={0.7} d={0.25} />}
            {!compact && <Gull x={14} y={-27} s={0.6} flap={0.9} d={0.5} />}
          </motion.g>
        </g>
      )}

      {/* Yakın: Kız Kulesi ve Üsküdar sahili */}
      <motion.g initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 1.4, delay: delay + 0.35, ease: EASE }}>
        <g fill="var(--sunset-4)" opacity="0.92">
          {/* Adacık */}
          <path d={`M${KIZ_X - 22} 248 Q${KIZ_X - 14} 241 ${KIZ_X - 2} 241.4 Q${KIZ_X + 12} 240.6 ${KIZ_X + 22} 247 Q${KIZ_X + 26} 249 ${KIZ_X + 20} 249.6 H${KIZ_X - 20} Z`} />
          {/* Yapı */}
          <rect x={KIZ_X - 14} y="233" width="20" height="9" />
          <path d={`M${KIZ_X - 15} 233.4 L${KIZ_X - 4} 229.6 L${KIZ_X + 7} 233.4 Z`} />
          <rect x={KIZ_X + 4} y="236" width="10" height="6" />
          {/* Kule: gövde, şerefe, fener, kurşun külah */}
          <rect x={KIZ_X + 5.4} y="214" width="7" height="24" />
          <rect x={KIZ_X + 4.4} y="212.4" width="9" height="2" rx="0.4" />
          <rect x={KIZ_X + 5.8} y="207" width="6.2" height="5.6" />
          <path d={`M${KIZ_X + 5} 207.4 L${KIZ_X + 8.9} 196.4 L${KIZ_X + 12.8} 207.4 Z`} />
          <rect x={KIZ_X + 8.6} y="192.6" width="0.6" height="4" />
        </g>
        {/* Fenerin ışığı */}
        <motion.circle
          cx={KIZ_X + 8.9}
          cy="209.8"
          r="7"
          fill={`url(#${glowId})`}
          animate={{ opacity: [0.35, 0.8, 0.35] }}
          transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
        />
        <g fill="var(--sunset-3)">
          <rect x={KIZ_X + 7.6} y="208.6" width="2.6" height="2.6" opacity="0.95" />
          {[[KIZ_X - 11, 236], [KIZ_X - 6.6, 236], [KIZ_X - 2.2, 236], [KIZ_X + 8, 220]].map(([x, y], i) => (
            <motion.rect
              key={`${x}-${y}`}
              x={x}
              y={y}
              width="1.6"
              height="2.2"
              initial={{ opacity: night ? 0.9 : 0 }}
              animate={{ opacity: 0.9 }}
              transition={{ duration: 0.6, delay: night ? 0 : delay + 1.9 + i * 0.35 }}
            />
          ))}
        </g>

        {/* Üsküdar sahili: korkuluk ve fener direği */}
        <g opacity="0.92">
          <path d="M-20 262 V255.4 H420 V262 Z" fill="var(--sunset-4)" />
          <g stroke="var(--sunset-4)" strokeLinecap="round" fill="none">
            <path d="M-20 249.6 H420" strokeWidth="1" />
            <path d="M-20 252.4 H420" strokeWidth="0.5" />
            {Array.from({ length: 31 }, (_, i) => (
              <path key={i} d={`M${-6 + i * 14} 249.6 V255.6`} strokeWidth="0.8" />
            ))}
            {/* Sokak lambası */}
            <path d="M378 255.6 V224 M378 224 Q378 220.6 381.6 220.6" strokeWidth="1.1" />
          </g>
          <path d="M379.6 220.6 H384.6 L383.6 223.4 H380.6 Z" fill="var(--sunset-4)" />
          <circle cx="382.1" cy="224.4" r="7" fill={`url(#${glowId})`} opacity="0.6" />
          <circle cx="382.1" cy="223.8" r="1" fill="var(--sunset-3)" />
        </g>
      </motion.g>
    </svg>
  );
}
