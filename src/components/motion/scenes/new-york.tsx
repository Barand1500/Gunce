"use client";

import { motion } from "motion/react";
import { useId } from "react";
import { cn } from "@/lib/utils";
import type { SceneProps } from "./types";

/**
 * New York — Brooklyn kıyısından Manhattan'a gün batımı. Güneş Chrysler'in sivri tepesinin
 * arkasında batar; uzakta One WTC, ortada Empire State. Önde Brooklyn Köprüsü'nün gotik kulesi
 * ve halat ağı, East River'da karşıya geçen küçük bir vapur, gökte yanıp sönen bir uçak ışığı.
 * Pencereler akşam oldukça birer birer yanar.
 */

const BANK = 228; // Manhattan kıyısı
const EASE = [0.22, 1, 0.36, 1] as const;

/** Durumsuz sözde-rastgele (0–1): her çizimde aynı şehir */
const rnd = (n: number) => {
  const x = Math.sin(n * 91.7 + 13.1) * 43758.5453;
  // Yuvarlanır: sunucu ve tarayıcı Math.sin son basamakta ayrışabilir (hidrasyon uyuşmazlığı)
  return Math.round((x - Math.floor(x)) * 1000) / 1000;
};

/** Basamaklı kule: [yarı genişlik, basamağın tepe y'si] listesi, aşağıdan yukarı */
function stepped(cx: number, steps: [number, number][], base = BANK) {
  let d = `M${cx - steps[0][0]} ${base}`;
  steps.forEach(([hw, y], i) => {
    if (i > 0) d += ` H${cx - hw}`;
    d += ` V${y}`;
  });
  for (let i = steps.length - 1; i >= 0; i--) {
    d += ` H${cx + steps[i][0]}`;
    d += ` V${i > 0 ? steps[i - 1][1] : base}`;
  }
  return `${d} Z`;
}

/* Uzak sıra: alçak, sık bloklar (x, genişlik, yükseklik) */
const FAR: [number, number, number][] = [
  [-4, 16, 30], [10, 11, 44], [19, 15, 28], [32, 9, 50], [40, 14, 36], [52, 12, 56], [62, 16, 40],
  [76, 10, 62], [84, 15, 34], [97, 12, 48], [107, 10, 66], [115, 16, 42], [129, 12, 54], [139, 14, 38],
  [151, 10, 60], [159, 16, 44], [173, 12, 70], [183, 14, 50], [195, 10, 38], [203, 16, 64], [217, 12, 46],
  [227, 14, 56], [239, 10, 42], [247, 16, 58], [261, 12, 48], [271, 14, 66], [283, 10, 40], [291, 16, 54],
  [305, 12, 44], [315, 14, 62], [327, 10, 38], [335, 16, 50], [349, 12, 58], [359, 14, 42], [371, 10, 54],
  [379, 16, 36], [393, 12, 48],
];

/* Orta sıra: (x, genişlik, yükseklik, çatıda su deposu) */
const MID: [number, number, number, boolean][] = [
  [2, 22, 58, false],
  [22, 17, 76, false],
  [86, 20, 64, true],
  [104, 13, 84, false],
  [146, 20, 78, false],
  [166, 14, 56, true],
  [196, 18, 72, false],
  [214, 16, 50, true],
  [272, 17, 62, false],
  [318, 20, 62, false],
  [338, 15, 54, true],
  [354, 23, 70, false],
  [378, 18, 60, false],
];

const midPath = ([x, w, h]: (typeof MID)[number]) =>
  h > 66
    ? // Uzun binalarda üstte bir geri çekilme
      `M${x} ${BANK} V${BANK - h * 0.8} H${x + w * 0.15} V${BANK - h} H${x + w * 0.85} V${BANK - h * 0.8} H${x + w} V${BANK} Z`
    : `M${x} ${BANK} V${BANK - h} H${x + w} V${BANK} Z`;

/** Çatı su deposu: ayaklar, fıçı, sivri külah */
function WaterTower({ cx, top }: { cx: number; top: number }) {
  return (
    <g>
      <path d={`M${cx - 2.4} ${top} L${cx - 1.9} ${top - 4} M${cx + 2.4} ${top} L${cx + 1.9} ${top - 4}`} stroke="var(--sunset-4)" strokeWidth="0.7" />
      <rect x={cx - 2.8} y={top - 9.4} width="5.6" height="5.6" rx="0.6" />
      <path d={`M${cx - 3.3} ${top - 9.2} L${cx} ${top - 12.8} L${cx + 3.3} ${top - 9.2} Z`} />
    </g>
  );
}

/* Landmark'lar */
const EMPIRE_X = 250;
const EMPIRE = stepped(EMPIRE_X, [
  [17, 174],
  [13, 154],
  [9, 116],
  [6.5, 107],
  [4.5, 101],
  [2.6, 95],
  [1, 77],
  [0.4, 66],
]);

const WTC_X = 128;
const WTC = `M${WTC_X - 11} ${BANK} V196 L${WTC_X - 7} 106 H${WTC_X + 7} L${WTC_X + 11} 196 V${BANK} Z`;

const CHRYSLER_X = 302;
/** Chrysler tacı: üst üste binen kemerler, aşağıdan yukarı (yarı genişlik, taban y) */
const CROWN: [number, number][] = [
  [7, 130],
  [5.6, 123.5],
  [4.3, 118],
  [3.1, 113.4],
  [1.9, 109.6],
];

/* Pencereler: orta sıranın binalarına dağılmış, akşam oldukça sırayla yanar */
const WINDOWS = MID.flatMap(([x, w, h], b) => {
  const out: { x: number; y: number; order: number }[] = [];
  const rows = Math.floor((h * 0.8 - 10) / 8);
  for (let r = 0; r < rows; r++) {
    for (const col of [x + 3.5, x + w / 2 - 0.8, x + w - 5]) {
      const k = b * 97 + r * 13 + Math.round(col);
      if (rnd(k) < 0.22) out.push({ x: col, y: BANK - h * 0.8 + 6 + r * 8, order: rnd(k + 7) });
    }
  }
  return out;
}).sort((a, b) => a.order - b.order);

/* Brooklyn Köprüsü (önde, solda) */
const TOWER_X = 62;
const TOWER_TOP = 150;
const DECK = (x: number) => 210 + ((x + 10) / 272) * 16; // Manhattan'a doğru uzaklaşan yol
const gothic = (x: number) => `M${x - 3.1} 214 V181 Q${x - 3.1} 174.5 ${x} 171.5 Q${x + 3.1} 174.5 ${x + 3.1} 181 V214 Z`;
const TOWER =
  `M${TOWER_X - 15} 262 L${TOWER_X - 13} 159 L${TOWER_X - 14.4} 156 V${TOWER_TOP} H${TOWER_X + 14.4} V156 L${TOWER_X + 13} 159 L${TOWER_X + 15} 262 Z ` +
  gothic(TOWER_X - 6.4) +
  gothic(TOWER_X + 6.4);

/** Ana halat (sağ açıklık): kule tepesinden sarkıp Manhattan kulesine çıkar */
const CABLE_R = { a: [TOWER_X + 12.5, TOWER_TOP + 2], c: [180, 240], b: [262, 203] } as const;
const CABLE_L = { a: [TOWER_X - 12.5, TOWER_TOP + 2], c: [24, 198], b: [-24, 206] } as const;
const quad = (q: { a: readonly number[]; c: readonly number[]; b: readonly number[] }, t: number) => [
  (1 - t) ** 2 * q.a[0] + 2 * (1 - t) * t * q.c[0] + t * t * q.b[0],
  (1 - t) ** 2 * q.a[1] + 2 * (1 - t) * t * q.c[1] + t * t * q.b[1],
];
const qPath = (q: typeof CABLE_R | typeof CABLE_L) => `M${q.a[0]} ${q.a[1]} Q${q.c[0]} ${q.c[1]} ${q.b[0]} ${q.b[1]}`;
const SUSPENDERS = [
  ...Array.from({ length: 34 }, (_, i) => quad(CABLE_R, 0.06 + i * 0.027)),
  ...Array.from({ length: 12 }, (_, i) => quad(CABLE_L, 0.1 + i * 0.075)),
].filter(([x, y]) => DECK(x) - y > 1.5);
/** Brooklyn'in imzası: kule tepesinden yola yelpaze gibi açılan çapraz halatlar */
const STAYS = [86, 100, 114, 128, 142, 30, 18, 6, -6];

export function NewYork({ className, compact = false, delay = 0, sun = true, night = false }: SceneProps) {
  const id = useId().replace(/:/g, "");
  const sunId = `ny-sun-${id}`;
  const lit = night ? WINDOWS : compact ? WINDOWS.filter((_, i) => i % 2 === 0) : WINDOWS;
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
      </defs>

      {/* Güneş: Chrysler'in arkasında */}
      {sun && !night && (
        <motion.g initial={{ y: 50, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 2.2, delay, ease: EASE }}>
          <circle cx={CHRYSLER_X} cy="170" r="104" fill={`url(#${sunId})`} />
          <circle cx={CHRYSLER_X} cy="170" r="30" fill="var(--sunset-3)" opacity="0.9" />
        </motion.g>
      )}

      {/* Uçak: ufkun üstünde yavaşça geçen, yanıp sönen ışık */}
      {moving && !compact && (
        <motion.g
          initial={{ x: 30, y: 62, opacity: 0 }}
          animate={{ x: [30, 370], y: [62, 44], opacity: [0, 1, 1, 0] }}
          transition={{ duration: 70, delay: delay + 2, repeat: Infinity, ease: "linear", times: [0, 0.08, 0.92, 1] }}
        >
          <motion.circle
            r="1.1"
            fill="var(--brand-foreground)"
            animate={{ opacity: [1, 0.15, 1, 1] }}
            transition={{ duration: 1.6, repeat: Infinity, times: [0, 0.12, 0.24, 1] }}
          />
          <circle cx="-2.2" r="0.55" fill="var(--sunset-3)" opacity="0.8" />
        </motion.g>
      )}

      {/* Uzak sıra */}
      <motion.g initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 1.4, delay: delay + 0.2, ease: EASE }}>
        <g fill="var(--sunset-4)" opacity="0.36">
          <path d={FAR.map(([x, w, h]) => `M${x} ${BANK} V${BANK - h} H${x + w} V${BANK} Z`).join(" ")} />
          {/* Birkaç anten */}
          {FAR.filter((_, i) => i % 5 === 2).map(([x, w, h]) => (
            <rect key={x} x={x + w / 2 - 0.35} y={BANK - h - 7} width="0.7" height="7" />
          ))}
        </g>
      </motion.g>

      {/* Orta sıra: Manhattan'ın simgeleri */}
      <motion.g initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 1.4, delay: delay + 0.3, ease: EASE }}>
        <g fill="var(--sunset-4)" opacity="0.8">
          {/* One World Trade Center: incelen gövde + anten */}
          <path d={WTC} />
          <rect x={WTC_X - 0.6} y="80" width="1.2" height="26" />
          <rect x={WTC_X - 1.6} y="103" width="3.2" height="3" />

          {MID.map((m) => (
            <path key={m[0]} d={midPath(m)} />
          ))}
          {MID.filter((m) => m[3]).map(([x, w, h]) => (
            <WaterTower key={x} cx={x + w * 0.62} top={BANK - h} />
          ))}

          {/* Empire State: basamaklı tepe + direk */}
          <path d={EMPIRE} />

          {/* Chrysler: gövde, üst üste kemerler, iğne */}
          <path d={stepped(CHRYSLER_X, [[10, 168], [8.4, 146], [7, CROWN[0][1]]])} />
          {CROWN.map(([hw, y]) => (
            <path key={y} d={`M${CHRYSLER_X - hw} ${y + 0.6} Q${CHRYSLER_X} ${y - hw * 1.25} ${CHRYSLER_X + hw} ${y + 0.6} Z`} />
          ))}
          <path d={`M${CHRYSLER_X - 1.1} 110 L${CHRYSLER_X} 84 L${CHRYSLER_X + 1.1} 110 Z`} />

          {/* Manhattan ayağının kulesi (köprünün öbür ucu) */}
          <path d={`M257 ${BANK} L258 204 H266 L267 ${BANK} Z`} />
        </g>

        {/* One WTC'nin üçgen cephesi gün batımını yakalar */}
        <path d={`M${WTC_X - 7} 106 H${WTC_X + 7} L${WTC_X} 196 Z`} fill="var(--sunset-3)" opacity="0.13" />

        {/* Empire State'in ışıklı tepesi */}
        <g fill="var(--sunset-3)">
          <rect x={EMPIRE_X - 5.6} y="108.4" width="11.2" height="1.3" opacity="0.55" />
          <rect x={EMPIRE_X - 3.7} y="102.4" width="7.4" height="1.1" opacity="0.7" />
          <rect x={EMPIRE_X - 1.9} y="96.4" width="3.8" height="1" opacity="0.85" />
        </g>

        {/* Chrysler tacındaki üçgen pencereler */}
        <g fill="var(--sunset-3)">
          {CROWN.slice(0, 4).flatMap(([hw, y], lvl) =>
            [-0.5, 0, 0.5].map((f) => {
              const x = CHRYSLER_X + f * hw;
              const ty = y - hw * 0.28 - (f === 0 ? hw * 0.25 : 0);
              return (
                <motion.path
                  key={`${lvl}-${f}`}
                  d={`M${x - 0.75} ${ty + 1.1} L${x} ${ty - 0.6} L${x + 0.75} ${ty + 1.1} Z`}
                  initial={{ opacity: night ? 0.9 : 0 }}
                  animate={{ opacity: 0.9 }}
                  transition={{ duration: 0.8, delay: delay + 1.4 + lvl * 0.25 }}
                />
              );
            }),
          )}
        </g>

        {/* Akşam oldukça birer birer yanan pencereler */}
        <g fill="var(--sunset-3)">
          {lit.map((w, i) => (
            <motion.rect
              key={`${w.x}-${w.y}`}
              x={w.x}
              y={w.y}
              width="1.6"
              height="2.2"
              initial={{ opacity: night ? 0.85 : 0 }}
              animate={{ opacity: 0.85 }}
              transition={{ duration: 0.5, delay: night ? 0 : delay + 1.6 + i * 0.32 }}
            />
          ))}
        </g>
      </motion.g>

      {/* East River */}
      <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.6, delay: delay + 0.35, ease: EASE }}>
        <rect x="-40" y={BANK} width="480" height="40" fill="var(--sunset-4)" opacity="0.5" />
        {/* Kıyı çizgisi ışıkları */}
        <g fill="var(--sunset-3)" opacity="0.32">
          {Array.from({ length: 16 }, (_, i) => (
            <rect key={i} x={10 + i * 25 + rnd(i) * 12} y={BANK + 0.5 + rnd(i + 60) * 0.8} width={1.2 + rnd(i + 30) * 2.4} height="0.6" />
          ))}
        </g>
        {/* Şehrin suya düşen yansıması: basık, soluk, ters */}
        <g fill="var(--sunset-4)" opacity="0.22" transform={`translate(0 ${BANK}) scale(1 -0.32) translate(0 ${-BANK})`}>
          <path d={WTC} />
          <path d={EMPIRE} />
          {MID.map((m) => (
            <path key={m[0]} d={midPath(m)} />
          ))}
          <path d={stepped(CHRYSLER_X, [[10, 168], [8.4, 146], [7, CROWN[0][1]]])} />
        </g>
        <g fill="var(--sunset-3)" opacity="0.28">
          {lit.slice(0, 14).map((w, i) => (
            <motion.rect
              key={i}
              x={w.x}
              y={BANK + (BANK - w.y) * 0.32}
              width="1.6"
              height="0.7"
              initial={{ opacity: night ? 1 : 0 }}
              animate={{ opacity: [0.4, 1, 0.4] }}
              transition={{ duration: 2.6 + (i % 4) * 0.7, repeat: Infinity, delay: night ? i * 0.2 : delay + 2 + i * 0.32 }}
            />
          ))}
        </g>
        {/* Güneşin suya düşen yansıması */}
        {sun && !night && (
          <g fill="var(--sunset-3)">
            {Array.from({ length: 7 }, (_, i) => {
              const w = 24 - i * 2.8;
              return (
                <motion.rect
                  key={i}
                  x={CHRYSLER_X - w / 2}
                  y={BANK + 3.2 + i * 3.6}
                  width={w}
                  height="1.1"
                  rx="0.55"
                  animate={{ opacity: [0.2, 0.62, 0.2], x: [0, i % 2 ? 1.6 : -1.6, 0] }}
                  transition={{ duration: 3.4 + (i % 3) * 0.9, repeat: Infinity, ease: "easeInOut", delay: i * 0.3 }}
                />
              );
            })}
          </g>
        )}
      </motion.g>

      {/* Karşıya geçen küçük vapur */}
      {moving && (
        <g transform="translate(0 242)">
          <motion.g
            initial={{ x: -30 }}
            animate={{ x: [-30, 430] }}
            transition={{ duration: 46, delay: delay + 1, repeat: Infinity, ease: "linear" }}
          >
            <motion.g animate={{ y: [0, -0.5, 0], rotate: [-0.6, 0.6, -0.6] }} transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}>
              <path d="M-12 0 H11 L13 -2 H-13.4 Z" fill="var(--sunset-4)" />
              <path d="M-8 -2 V-6.2 H6.5 V-2 Z M-4 -6.2 V-8.4 H2.5 V-6.2 Z" fill="var(--sunset-4)" />
              <g fill="var(--sunset-3)" opacity="0.9">
                {[-6.5, -3.8, -1.1, 1.6, 4.3].map((x) => (
                  <rect key={x} x={x} y="-4.8" width="1.3" height="1.2" />
                ))}
              </g>
            </motion.g>
          </motion.g>
        </g>
      )}

      {/* Yakın: Brooklyn Köprüsü ve kıyıdaki depolar */}
      <motion.g initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 1.4, delay: delay + 0.35, ease: EASE }}>
        <g opacity="0.92">
          {/* Halatlar */}
          <g fill="none" stroke="var(--sunset-4)" strokeLinecap="round">
            <path d={qPath(CABLE_R)} strokeWidth="1" />
            <path d={qPath(CABLE_L)} strokeWidth="1" />
            <g strokeWidth="0.35" opacity="0.85">
              {SUSPENDERS.map(([x, y]) => (
                <line key={`${x.toFixed(1)}-${y.toFixed(1)}`} x1={x} y1={y} x2={x} y2={DECK(x)} />
              ))}
            </g>
            <g strokeWidth="0.4" opacity="0.9">
              {STAYS.map((x) => (
                <line key={x} x1={x > TOWER_X ? TOWER_X + 12 : TOWER_X - 12} y1={TOWER_TOP + 4} x2={x} y2={DECK(x)} />
              ))}
            </g>
          </g>

          {/* Yol */}
          <path d={`M-12 ${DECK(-12) - 1.6} L262 ${DECK(262) - 0.6} V${DECK(262) + 0.6} L-12 ${DECK(-12) + 2} Z`} fill="var(--sunset-4)" />
          <g fill="var(--sunset-3)">
            {Array.from({ length: 13 }, (_, i) => {
              const x = 4 + i * 19;
              return (
                <motion.circle
                  key={x}
                  cx={x}
                  cy={DECK(x) - 2.4}
                  r={0.85 - i * 0.03}
                  initial={{ opacity: night ? 0.95 : 0 }}
                  animate={{ opacity: 0.95 }}
                  transition={{ duration: 0.6, delay: night ? 0 : delay + 2.2 + i * 0.12 }}
                />
              );
            })}
          </g>

          {/* Gotik kule: kemerlerden yol görünür */}
          <path d={TOWER} fill="var(--sunset-4)" fillRule="evenodd" />
          <rect x={TOWER_X - 15.4} y={TOWER_TOP + 9} width="30.8" height="1.4" fill="var(--sunset-4)" />

          {/* Brooklyn kıyısı: tuğla depolar ve su depoları */}
          <g fill="var(--sunset-4)">
            <path d="M286 262 V250 Q330 246 404 248 V262 Z" />
            {[
              [298, 26, 20, false],
              [322, 20, 30, true],
              [341, 33, 18, false],
              [372, 30, 27, true],
            ].map(([x, w, h, t]) => (
              <g key={x as number}>
                <rect x={x as number} y={250 - (h as number)} width={w as number} height={(h as number) + 4} />
                {t && <WaterTower cx={(x as number) + (w as number) * 0.4} top={250 - (h as number)} />}
              </g>
            ))}
          </g>
          <g fill="var(--sunset-3)">
            {[
              [302, 236], [309, 236], [302, 243], [326, 228], [333, 228], [326, 236], [346, 240], [353, 240], [360, 240],
              [376, 230], [383, 230], [390, 238],
            ].map(([x, y], i) => (
              <motion.rect
                key={`${x}-${y}`}
                x={x}
                y={y}
                width="2.2"
                height="2.6"
                initial={{ opacity: night ? 0.9 : 0 }}
                animate={{ opacity: i % 3 === 1 ? 0.5 : 0.9 }}
                transition={{ duration: 0.6, delay: night ? 0 : delay + 2 + i * 0.5 }}
              />
            ))}
          </g>
        </g>
      </motion.g>
    </svg>
  );
}
