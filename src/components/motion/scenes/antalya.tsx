"use client";

import { motion } from "motion/react";
import { useId } from "react";
import { cn } from "@/lib/utils";
import type { SceneProps } from "./types";

/**
 * Antalya: Kaleiçi'nden akşam. Arkada karlı Beydağları, güneş Akdeniz'e batar ve suya altın bir yol
 * çizer; falezlerin üstünde eski şehir, Yivli Minare ve Hıdırlık Kulesi; limanda sallanan gületler,
 * mendirekte göz kırpan fener, süzülen martılar. Tüm renkler token'lardan gelir.
 */

const BASE = 260;
const HORIZON = 198;
const EASE = [0.22, 1, 0.36, 1] as const;

/* Beydağları: iki sıra; uzaktaki karlı (Tahtalı zirvesi) */
const RIDGE_FAR =
  "M0 198 L0 122 L14 114 L28 119 L44 104 L58 109 L72 95 L84 84 L96 92 L108 89 L122 101 L138 97 L156 111 L174 116 L194 128 L214 144 L234 164 L252 184 L264 198 Z";
const RIDGE_NEAR =
  "M0 198 L0 152 L20 143 L40 148 L60 134 L80 142 L102 130 L124 139 L146 135 L168 148 L190 160 L210 175 L226 188 L236 198 Z";
/* Kar: zirvelere oturan düzensiz şapkalar (dağla kaynaşsın, kuş gibi durmasın) */
const SNOW = [
  "M75.5 94.5 L84 84 L92.5 91 L90 93.5 L87.5 92 L85 95 L82 93 L79 96 Z",
  "M39.5 108.5 L44 104 L50.5 107.5 L48 109 L45.5 107.5 L43 110 Z",
  "M103 91.5 L108 89 L114.5 93.5 L111.5 94.5 L109 93 L106 94.5 Z",
];

/* Denizde hafif dalga çizgileri: y, x, uzunluk */
const RIPPLES: [number, number, number][] = [
  [206, 40, 26],
  [214, 150, 34],
  [221, 248, 22],
  [229, 120, 30],
  [243, 290, 28],
  [210, 352, 24],
];

/* Kaleiçi evleri: x, genişlik, yükseklik, çatı (true: kırma), pencere sayısı */
const HOUSES: [number, number, number, boolean, number][] = [
  [2, 18, 14, true, 1],
  [22, 16, 21, false, 2],
  [40, 20, 12, true, 1],
  [78, 18, 16, true, 1],
  [144, 20, 17, false, 2],
  [164, 10, 11, true, 0],
];

/* Martılar: yükseklik, süre, gecikme, ölçek */
const GULLS = [
  { y: 92, dur: 30, delay: 0, s: 1 },
  { y: 118, dur: 36, delay: 9, s: 0.8 },
  { y: 74, dur: 42, delay: 19, s: 0.65 },
];

function Window({ x, y, i, w = 2.4, h = 3.4 }: { x: number; y: number; i: number; w?: number; h?: number }) {
  return (
    <motion.rect
      x={x - w / 2}
      y={y}
      width={w}
      height={h}
      rx={w / 2}
      fill="var(--sunset-3)"
      animate={{ opacity: [0.55, 1, 0.7, 1, 0.55] }}
      transition={{ duration: 3 + (i % 3), repeat: Infinity, delay: i * 0.37 }}
    />
  );
}

/** Palmiye: gövde sabit, yapraklar rüzgârda hafifçe salınır */
function Palm({ x, y, h, lean, i, still }: { x: number; y: number; h: number; lean: number; i: number; still: boolean }) {
  const tx = x + lean;
  const ty = y - h;
  const frond = "M0 0 Q9 -6 19 -1 Q13 -2 8 1 Q4 1 0 0 Z";
  return (
    <g>
      <path d={`M${x} ${y} Q${x + lean * 0.2} ${y - h * 0.55} ${tx} ${ty}`} stroke="var(--sunset-4)" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <motion.g
        style={{ transformOrigin: `${tx}px ${ty}px`, transformBox: "view-box" }}
        animate={still ? undefined : { rotate: [-4, 3, -4] }}
        transition={{ duration: 5.5 + i, repeat: Infinity, ease: "easeInOut" }}
      >
        {[-168, -138, -102, -64, -28, 6].map((a) => (
          <path key={a} d={frond} fill="var(--sunset-4)" transform={`translate(${tx} ${ty}) rotate(${a})`} />
        ))}
      </motion.g>
    </g>
  );
}

/** Gület: kıvrık pruva, iki direk, ince armalar; gece direkte fener yanar */
function Gulet({ night }: { night: boolean }) {
  return (
    <g>
      <path d="M-24 -6 L20 -6 Q28 -8 33 -15 L31 -4 Q27 2 18 2 L-19 2 Q-24 0 -24 -6 Z" fill="var(--sunset-4)" />
      <rect x="-13" y="-11" width="17" height="5.5" rx="1" fill="var(--sunset-4)" />
      <g stroke="var(--sunset-4)" fill="none">
        <path d="M-4 -6 V-42 M13 -6 V-31" strokeWidth="1.1" />
        <path d="M31 -13 L42 -17" strokeWidth="0.9" />
        <path d="M-4 -42 L42 -17 M-4 -42 L-23 -7 M13 -31 L32 -14" strokeWidth="0.5" opacity="0.75" />
      </g>
      <rect x="-12" y="-9.5" width="2" height="2" rx="0.5" fill="var(--sunset-3)" opacity="0.9" />
      <rect x="-6" y="-9.5" width="2" height="2" rx="0.5" fill="var(--sunset-3)" opacity="0.7" />
      {night && (
        <motion.circle
          cx="-4"
          cy="-43"
          r="1.3"
          fill="var(--sunset-3)"
          animate={{ opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 2.6, repeat: Infinity }}
        />
      )}
    </g>
  );
}

function Gull({ s }: { s: number }) {
  return (
    <motion.path
      d="M-7 0 Q-3.5 -3.6 0 0 Q3.5 -3.6 7 0"
      stroke="var(--sunset-4)"
      strokeWidth={1.3 / s}
      strokeLinecap="round"
      fill="none"
      style={{ scale: s }}
      animate={{ scaleY: [s, s * 0.35, s] }}
      transition={{ duration: 0.9, repeat: Infinity, ease: "easeInOut" }}
    />
  );
}

export function Antalya({ className, compact = false, delay = 0, sun = true, night = false }: SceneProps) {
  const uid = useId().replace(/:/g, "");
  const sunId = `ant-sun-${uid}`;
  const clipId = `ant-sky-${uid}`;
  const showSun = sun && !night;
  const gulls = night ? [] : compact ? GULLS.slice(0, 1) : GULLS;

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
          <stop offset="0.45" stopColor="var(--sunset-3)" stopOpacity="0.45" />
          <stop offset="1" stopColor="var(--sunset-3)" stopOpacity="0" />
        </radialGradient>
        {/* Güneş ufkun altına geçince denizin arkasında kalsın */}
        <clipPath id={clipId}>
          <rect x="-200" y="-200" width="800" height={HORIZON + 200} />
        </clipPath>
      </defs>

      {/* Güneş: denize batıyor */}
      {showSun && (
        <motion.g
          clipPath={`url(#${clipId})`}
          initial={{ y: -40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 2.4, delay, ease: EASE }}
        >
          <circle cx="300" cy={HORIZON} r="100" fill={`url(#${sunId})`} />
          <circle cx="300" cy={HORIZON + 6} r="27" fill="var(--sunset-3)" opacity="0.92" />
        </motion.g>
      )}

      {/* Uzak: Beydağları + deniz */}
      <motion.g initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 1.4, delay: delay + 0.2, ease: EASE }}>
        <path d={RIDGE_FAR} fill="var(--sunset-4)" opacity="0.32" />
        {SNOW.map((d) => (
          <path key={d} d={d} fill="var(--brand-foreground)" opacity="0.2" />
        ))}
        <path d={RIDGE_NEAR} fill="var(--sunset-4)" opacity="0.42" />

        <rect x="-200" y={HORIZON} width="800" height={BASE - HORIZON + 40} fill="var(--sunset-4)" opacity="0.36" />
        <rect x="-200" y="228" width="800" height="72" fill="var(--sunset-4)" opacity="0.16" />
        <rect x="-200" y={HORIZON} width="800" height="0.8" fill="var(--brand-foreground)" opacity="0.18" />
        {RIPPLES.map(([y, x, w], i) => (
          <motion.path
            key={i}
            d={`M${x} ${y} q${w / 4} -1.4 ${w / 2} 0 t${w / 2} 0`}
            stroke="var(--brand-foreground)"
            strokeWidth="0.6"
            strokeLinecap="round"
            fill="none"
            opacity="0.16"
            animate={night ? undefined : { x: [0, 6, 0] }}
            transition={{ duration: 7 + i, repeat: Infinity, ease: "easeInOut" }}
          />
        ))}
      </motion.g>

      {/* Suyun üstündeki altın yol */}
      {showSun && (
        <g>
          {Array.from({ length: 8 }, (_, i) => {
            const w = 8 + i * 5.5;
            const y = HORIZON + 4 + i * 6.4;
            return (
              <motion.rect
                key={i}
                x={300 - w / 2}
                y={y}
                width={w}
                height={1.5 + i * 0.12}
                rx="0.9"
                fill="var(--sunset-3)"
                style={{ transformOrigin: `300px ${y}px`, transformBox: "view-box" }}
                initial={{ opacity: 0 }}
                animate={{ opacity: [0.2, 0.75, 0.3, 0.6, 0.2], scaleX: [0.85, 1.12, 0.92, 1.05, 0.85] }}
                transition={{ duration: 3.2 + (i % 3) * 0.7, repeat: Infinity, delay: delay + 1 + i * 0.22, ease: "easeInOut" }}
              />
            );
          })}
        </g>
      )}

      {/* Martılar: soldan sağa süzülür */}
      {gulls.map((g, i) => (
        <motion.g
          key={i}
          initial={{ x: -30, y: g.y, opacity: 0 }}
          animate={{ x: [-30, 430], y: [g.y, g.y - 10, g.y + 4, g.y - 6], opacity: [0, 1, 1, 0] }}
          transition={{ duration: g.dur, delay: delay + 1.2 + g.delay, repeat: Infinity, ease: "linear", times: [0, 0.1, 0.9, 1] }}
        >
          <Gull s={g.s} />
        </motion.g>
      ))}

      {/* Liman: gületler, mendirek, fener */}
      <motion.g initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 1.4, delay: delay + 0.45, ease: EASE }}>
        {(compact
          ? [
              { x: 270, y: 222, s: 0.82, dur: 4.6 },
              { x: 328, y: 218, s: 0.64, dur: 5.4 },
            ]
          : [
              { x: 268, y: 238, s: 1, dur: 4.6 },
              { x: 330, y: 233, s: 0.78, dur: 5.4 },
            ]
        ).map((b, i) => (
          <g key={i} transform={`translate(${b.x} ${b.y}) scale(${b.s})`}>
            <motion.g
              animate={night ? undefined : { y: [0, -1.6, 0], rotate: [-1.3, 1.2, -1.3] }}
              transition={{ duration: b.dur, repeat: Infinity, ease: "easeInOut" }}
            >
              <g opacity="0.9">
                <Gulet night={night} />
              </g>
            </motion.g>
            {/* Su çizgisi */}
            <path d="M-30 4 Q-15 2.6 0 4 T30 4" stroke="var(--brand-foreground)" strokeWidth="0.7" fill="none" opacity="0.18" />
          </g>
        ))}

        {/* Mendirek + fener */}
        <path d="M300 260 L306 251 L400 249 L420 249 L420 260 Z" fill="var(--sunset-4)" opacity="0.92" />
        <g fill="var(--sunset-4)" opacity="0.92">
          <path d="M369 250 L370.5 224 L377.5 224 L379 250 Z" />
          <rect x="367.5" y="218" width="13" height="6" rx="1" />
          <path d="M366.5 218 L374 211 L381.5 218 Z" />
        </g>
        <rect x="370.5" y="231" width="7" height="2.2" fill="var(--brand-foreground)" opacity="0.22" />
        <rect x="370.2" y="239" width="7.6" height="2.2" fill="var(--brand-foreground)" opacity="0.22" />
        <motion.circle
          cx="374"
          cy="221"
          r="7"
          fill={`url(#${sunId})`}
          animate={{ opacity: [0.2, 0.95, 0.2] }}
          transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.rect
          x="371.5"
          y="219.4"
          width="5"
          height="3.2"
          rx="0.8"
          fill="var(--sunset-3)"
          animate={{ opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
        />
      </motion.g>

      {/* Yakın: falez, Kaleiçi, Yivli Minare, Hıdırlık Kulesi, palmiyeler */}
      <motion.g initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 1.4, delay: delay + 0.35, ease: EASE }}>
        <g fill="var(--sunset-4)" opacity="0.93">
          {/* Falez: düz bir sırt, denize dik iner */}
          <path d="M-40 260 L-40 203 Q14 199 34 201 L62 198 Q96 196 124 199 L168 198 Q190 197 206 200 L211 208 L214 222 L219 236 L222 248 L226 260 Z" />

          {/* Evler */}
          {HOUSES.map(([x, w, h, gable]) => (
            <g key={x}>
              <rect x={x} y={200 - h} width={w} height={h + 2} />
              {gable && <path d={`M${x - 1.5} ${200 - h} L${x + w / 2} ${200 - h - 6} L${x + w + 1.5} ${200 - h} Z`} />}
            </g>
          ))}

          {/* Yivli Minare: kare kaide, yivli gövde, şerefe, külah */}
          <rect x="99" y="177" width="18" height="23" />
          <path d="M101.5 177 L102.6 104 L113.4 104 L114.5 177 Z" />
          <rect x="98.5" y="100.5" width="19" height="3.5" rx="0.8" />
          <rect x="100.5" y="98" width="15" height="2.5" />
          <path d="M103.6 98 L104 85 L112 85 L112.4 98 Z" />
          <path d="M102.8 85.5 L108 69 L113.2 85.5 Z" />
          <rect x="107.5" y="64" width="1" height="5.5" />

          {/* Cami: kubbe */}
          <rect x="117" y="186" width="25" height="14" />
          <path d="M119 186.5 Q129.5 171 140 186.5 Z" />

          {/* Hıdırlık Kulesi: kare kaide, yuvarlak gövde, mazgallar */}
          <rect x="176" y="183" width="26" height="17" />
          <rect x="179" y="164" width="20" height="20" rx="1.5" />
          {[179, 184.5, 190, 195.5].map((x) => (
            <rect key={x} x={x} y="160" width="3.5" height="4.5" />
          ))}
        </g>

        {/* Yivler: gövdede ince ışık çizgileri */}
        <g stroke="var(--brand-foreground)" strokeWidth="0.55" opacity="0.13">
          <path d="M105.2 175 L105.6 106 M108 175 V106 M110.8 175 L110.4 106" />
        </g>
        {/* Falezin katmanları */}
        <g stroke="black" strokeOpacity="0.1" strokeWidth="0.8" fill="none">
          <path d="M207 212 Q196 214 186 212 M212 228 Q200 231 190 229 M217 244 Q206 246 196 245" />
        </g>

        <Palm x={66} y={199} h={38} lean={-5} i={0} still={night} />
        <Palm x={156} y={199} h={30} lean={6} i={1} still={night} />

        {/* Yanan pencereler */}
        {HOUSES.flatMap(([x, w, h, , n], hi) =>
          Array.from({ length: n }, (_, k) => (
            <Window key={`${x}-${k}`} x={x + (w / (n + 1)) * (k + 1)} y={200 - h + 4} i={hi + k} />
          )),
        )}
        <Window x={108} y={150} i={2} w={1.8} h={4} />
        <Window x={189} y={170} i={4} w={2} h={4.5} />
        <Window x={129.5} y={191} i={5} />
      </motion.g>
    </svg>
  );
}
