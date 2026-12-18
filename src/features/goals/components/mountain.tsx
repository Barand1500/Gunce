"use client";

import { motion } from "motion/react";
import { useId, useState } from "react";
import { useMedia } from "@/hooks/use-media";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { cn } from "@/lib/utils";

/*
 * Hedef dağı: Manzaran sahneleriyle aynı çizim dili (sıcak gün batımı, katmanlı siluetler, token renkler).
 * Her hedef, dağ yolunda ilerlemesi kadar yükseğe tırmanmış küçük, numaralı bir bayrak. Zirveye varan
 * bayrak tepede dalgalanır. Yolda küçük bir çadır: dönemin bu anında "varmış olmamız gereken" yer.
 *
 * viewBox 800×260, alttan hizalı. Genişte "meet" + taşan çizim (sıradağlar viewBox dışına uzar, kart ne kadar
 * genişse o kadar manzara); telefonda "slice": dağ ortada kalır, kenarlar kırpılır. Zirve hiç kesilmez.
 * Sürekli hareket yalnızca CSS transform (bulut, bayrak dalgası); azaltılmış harekette hiçbiri yok.
 * Bayraklar yüklenince yoldan tırmanır (bir kez), ilerleme değişince yeni yerine yürür.
 */

export type Peak = { id: string; n: number; title: string; percent: number };

/** Dağ yolu: eteğinden zirveye kıvrılan patika */
const TRAIL: [number, number][] = [
  [236, 247],
  [362, 236],
  [300, 216],
  [402, 200],
  [350, 180],
  [432, 164],
  [388, 142],
  [448, 124],
  [408, 104],
  [442, 84],
  [430, 63],
];
const SEG = TRAIL.slice(1).map((p, i) => Math.hypot(p[0] - TRAIL[i][0], p[1] - TRAIL[i][1]));
const LEN = SEG.reduce((a, b) => a + b, 0);

/** Yuvarlanmış koordinat: tarayıcı motorları (V8 / SpiderMonkey) Math.hypot'u son hanede farklı hesaplar; sunucu ve tarayıcı aynı yazsın */
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Yolun yüzde t'sindeki nokta */
function at(t: number): [number, number] {
  let d = (Math.min(100, Math.max(0, t)) / 100) * LEN;
  for (let i = 0; i < SEG.length; i++) {
    if (d <= SEG[i] || i === SEG.length - 1) {
      const k = SEG[i] ? Math.min(1, d / SEG[i]) : 0;
      return [
        r2(TRAIL[i][0] + (TRAIL[i + 1][0] - TRAIL[i][0]) * k),
        r2(TRAIL[i][1] + (TRAIL[i + 1][1] - TRAIL[i][1]) * k),
      ];
    }
    d -= SEG[i];
  }
  return TRAIL[TRAIL.length - 1];
}

/** a'dan b'ye yol boyunca ara noktalar (köşelerden geçsin) */
function walk(a: number, b: number): [number, number][] {
  const steps = Math.max(2, Math.ceil(Math.abs(b - a) / 4));
  return Array.from({ length: steps + 1 }, (_, i) => at(a + ((b - a) * i) / steps));
}

const MOUNTAIN =
  "M60 260 L130 236 L190 206 L238 186 L272 160 L306 140 L340 112 L372 92 L398 72 L418 60 L430 54 L444 62 L466 78 L494 100 L526 118 L560 144 L600 164 L650 182 L710 200 L760 216 L820 224 L1000 232 L1600 238 L1600 260Z";
const SHADE =
  "M430 54 L444 62 L466 78 L494 100 L526 118 L560 144 L600 164 L650 182 L710 200 L760 216 L820 224 L820 260 L500 260 L470 170 L452 110Z";
const SNOW = "M398 72 L418 60 L430 54 L444 62 L466 78 L454 75 L443 84 L431 73 L418 81 L407 75Z";
const FAR =
  "M-800 260 L-800 170 L-700 150 L-600 176 L-480 140 L-380 168 L-260 150 L-160 178 L-80 156 L-20 176 L40 160 L96 180 L150 146 L206 172 L262 150 L330 184 L520 178 L580 142 L632 162 L690 128 L744 152 L820 136 L880 158 L960 172 L1060 132 L1160 166 L1260 150 L1380 176 L1480 146 L1600 170 L1600 260Z";
const NEAR = "M-800 260 L-800 240 Q-400 226 -20 238 Q120 224 240 236 T480 234 T820 238 Q1200 226 1600 240 L1600 260Z";
const PINES = [-260, -230, -96, -70, 44, 70, 92, 676, 706, 732, 760, 900, 926, 1050];

/** Zirve noktası (bayrak direğinin dibi) */
const PEAK_Y = 55;
/** Zirvedeki bayraklar yan yana dizilir */
const SUMMIT_OFFSETS = [0, -20, 20, -38, 38, -54, 54];

function placeFlags(peaks: Peak[]) {
  const climbing = peaks.filter((p) => p.percent < 100).sort((a, b) => a.percent - b.percent);
  const out = new Map<string, { t: number; dx: number; dy: number }>();
  // Yolda birbirine çok yakın bayraklar hafifçe yana kayar
  let last = -99;
  let stack = 0;
  for (const p of climbing) {
    stack = p.percent - last < 5 ? stack + 1 : 0;
    out.set(p.id, { t: p.percent, dx: stack ? (stack % 2 ? 17 : -17) * Math.ceil(stack / 2) : 0, dy: 0 });
    last = p.percent;
  }
  peaks
    .filter((p) => p.percent >= 100)
    .forEach((p, i) => {
      // Zirvedekiler sırt boyunca dikilir: tepeden uzaklaştıkça yamaçtan aşağı
      const dx = SUMMIT_OFFSETS[i % SUMMIT_OFFSETS.length];
      out.set(p.id, { t: 100, dx, dy: PEAK_Y + Math.abs(dx) * 0.62 - TRAIL[TRAIL.length - 1][1] });
    });
  return out;
}

function Flag({
  peak,
  dx,
  dy,
  summit,
  reduced,
  active,
  onEnter,
  onLeave,
  onPick,
  delay,
}: {
  peak: Peak;
  dx: number;
  dy: number;
  summit: boolean;
  reduced: boolean;
  active: boolean;
  onEnter: () => void;
  onLeave: () => void;
  onPick: () => void;
  delay: number;
}) {
  const target = summit ? 100 : peak.percent;
  // İlk açılışta etekten tırmanır; sonra yalnızca değişince eski yerinden yeni yerine yürür
  const [from, setFrom] = useState(0);
  const pts = reduced || from === target ? [at(target)] : walk(from, target);
  const [fx, fy] = at(target);
  const anim = { x: pts.map((p) => p[0] + dx), y: pts.map((p) => p[1] + dy) };

  return (
    <motion.g
      initial={reduced ? false : { x: pts[0][0] + dx, y: pts[0][1], opacity: 0 }}
      animate={reduced ? { x: fx + dx, y: fy + dy, opacity: 1 } : { ...anim, opacity: 1 }}
      transition={{
        duration: reduced ? 0 : 0.5 + Math.abs(target - from) / 70,
        delay,
        ease: "easeInOut",
        opacity: { duration: 0.3, delay },
      }}
      role="button"
      tabIndex={0}
      aria-label={`${peak.n}. ${peak.title}, yüzde ${peak.percent}`}
      onPointerEnter={onEnter}
      onPointerLeave={onLeave}
      onFocus={onEnter}
      onBlur={onLeave}
      onClick={onPick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onPick();
        }
      }}
      onAnimationComplete={() => setFrom(target)}
      className="cursor-pointer outline-none"
      style={{ pointerEvents: "auto" }}
    >
      {/* Geniş dokunma alanı */}
      <rect x={-12} y={-30} width={30} height={34} fill="transparent" />
      <g
        style={{
          transition: "transform 200ms",
          transform: active ? "scale(1.75)" : "scale(1.45)",
          transformOrigin: "0px 0px",
        }}
      >
        <line
          x1={0}
          y1={0}
          x2={0}
          y2={-22}
          stroke="var(--brand-foreground)"
          strokeOpacity={0.85}
          strokeWidth={1.3}
          strokeLinecap="round"
        />
        <g
          className={cn(summit && !reduced && "goal-wave")}
          style={{ transformBox: "fill-box", transformOrigin: "left center" }}
        >
          <path d="M0.6 -22 L17 -17.5 L0.6 -13Z" fill={summit ? "var(--sunset-3)" : "var(--brand-foreground)"} />
        </g>
        <text
          x={6.2}
          y={-15.6}
          fontSize={6.4}
          fontWeight={700}
          textAnchor="middle"
          fill="var(--sunset-2)"
          style={{ fontFamily: "var(--font-sans)" }}
        >
          {peak.n}
        </text>
        <circle cx={0} cy={0} r={1.5} fill="var(--brand-foreground)" />
      </g>
    </motion.g>
  );
}

export function GoalMountain({
  peaks,
  expected,
  onPick,
  className,
}: {
  peaks: Peak[];
  /** Dönemin geçen kısmı (0–1); dönem sürmüyorsa null — çadır gösterilmez */
  expected: number | null;
  onPick: (id: string) => void;
  className?: string;
}) {
  const reduced = useReducedMotion();
  // Geniş kartta sahne sığdırılır, kenarlar taşan sıradağlarla dolar; telefonda dağ ortada kalacak şekilde kırpılır
  const wide = useMedia("(min-width: 640px)", true);
  const uid = useId().replace(/:/g, "");
  const [hover, setHover] = useState<string | null>(null);
  const places = placeFlags(peaks);
  const tip = peaks.find((p) => p.id === hover);
  const tipPlace = tip ? places.get(tip.id) : undefined;
  const camp = expected !== null && expected > 0.02 && expected < 0.99 ? at(expected * 100) : null;
  const [campHover, setCampHover] = useState(false);

  // İpucu: bayrağın üstünde, sahnenin görünen orta bandından taşmasın
  const tipText = tip ? `${tip.n}. ${tip.title.length > 34 ? `${tip.title.slice(0, 33)}…` : tip.title}` : "";
  const tipW = tip ? Math.max(90, tipText.length * 5.3 + 44) : 0;
  const [tx, ty] = tip && tipPlace ? at(tipPlace.t) : [0, 0];
  const tipX = tip ? Math.min(600 - tipW, Math.max(200, tx + (tipPlace?.dx ?? 0) - tipW / 2)) : 0;
  const tipY = tip ? ty + (tipPlace?.dy ?? 0) - 54 : 0;

  return (
    <svg
      viewBox="0 0 800 260"
      preserveAspectRatio={wide ? "xMidYMax meet" : "xMidYMax slice"}
      overflow="visible"
      className={cn("block h-full w-full", className)}
      role="group"
      aria-label="Hedef dağı: her bayrak bir hedef, yükseldikçe ilerliyor"
    >
      <style>{`
        @keyframes goal-wave-${uid} { 0%,100% { transform: skewY(0deg) scaleX(1) } 50% { transform: skewY(-9deg) scaleX(0.86) } }
        @keyframes goal-cloud-${uid} { 0%,100% { transform: translateX(0) } 50% { transform: translateX(22px) } }
        .goal-wave { animation: goal-wave-${uid} 1.6s ease-in-out infinite; }
        .goal-cloud { animation: goal-cloud-${uid} 38s ease-in-out infinite; }
      `}</style>
      <defs>
        <radialGradient id={`sun-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="var(--sunset-3)" stopOpacity="0.9" />
          <stop offset="0.45" stopColor="var(--sunset-3)" stopOpacity="0.4" />
          <stop offset="1" stopColor="var(--sunset-3)" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Güneş */}
      <circle cx="600" cy="132" r="96" fill={`url(#sun-${uid})`} />
      <circle cx="600" cy="132" r="26" fill="var(--sunset-3)" opacity="0.9" />

      {/* Bulutlar */}
      {[
        [230, 96, 1],
        [628, 70, 0.8],
      ].map(([x, y, s], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
          <g className={cn(!reduced && "goal-cloud")} style={{ animationDelay: `${-i * 13}s` }} opacity="0.5">
            <ellipse cx="0" cy="0" rx="30" ry="7" fill="var(--brand-foreground)" />
            <ellipse cx="-10" cy="-5" rx="14" ry="7" fill="var(--brand-foreground)" />
            <ellipse cx="9" cy="-6" rx="11" ry="6" fill="var(--brand-foreground)" />
          </g>
        </g>
      ))}

      {/* Uzak sıradağlar */}
      <motion.path
        d={FAR}
        fill="var(--sunset-4)"
        opacity="0.34"
        initial={reduced ? false : { y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 0.34 }}
        transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
      />

      {/* Ana dağ */}
      <motion.g
        initial={reduced ? false : { y: 30, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 1.3, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
      >
        <path d={MOUNTAIN} fill="var(--sunset-4)" opacity="0.86" />
        <path d={SHADE} fill="black" opacity="0.12" />
        <path d={SNOW} fill="var(--brand-foreground)" opacity="0.92" />
        {/* Patika */}
        <polyline
          points={TRAIL.map((p) => p.join(",")).join(" ")}
          fill="none"
          stroke="var(--brand-foreground)"
          strokeOpacity="0.55"
          strokeWidth="1.6"
          strokeDasharray="1 5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </motion.g>

      {/* Ön tepeler + çamlar */}
      <path d={NEAR} fill="var(--sunset-4)" />
      {PINES.map((x, i) => {
        const h = 16 + ((i * 7) % 9);
        return (
          <path
            key={x}
            d={`M${x} ${244 - h} L${x + 7} ${242 - h / 2} L${x + 3.5} ${242 - h / 2} L${x + 9} 242 L${x - 9} 242 L${x - 3.5} ${242 - h / 2} L${x - 7} ${242 - h / 2}Z`}
            fill="var(--sunset-4)"
            stroke="black"
            strokeOpacity="0.15"
            strokeWidth="0.6"
          />
        );
      })}

      {/* Çadır: dönemin bu anında varılmış olması beklenen yer */}
      {camp && (
        <g
          transform={`translate(${camp[0] - 14} ${camp[1]})`}
          onPointerEnter={() => setCampHover(true)}
          onPointerLeave={() => setCampHover(false)}
          style={{ pointerEvents: "auto" }}
        >
          <rect x={-8} y={-14} width={16} height={16} fill="transparent" />
          <path d="M-6.5 0 L0 -9 L6.5 0Z" fill="var(--sunset-3)" />
          <path d="M-1.4 0 L0 -3.6 L1.4 0Z" fill="var(--sunset-4)" />
          {campHover && (
            <g transform="translate(0 -16)">
              <rect x={-74} y={-16} width={148} height={16} rx={8} fill="var(--card)" opacity="0.95" />
              <text x={0} y={-5} fontSize={7.6} textAnchor="middle" fill="var(--foreground)">
                {`Dönemin %${Math.round((expected ?? 0) * 100)}'i geçti · bu civarda olmalıydık`}
              </text>
            </g>
          )}
        </g>
      )}

      {/* Bayraklar */}
      {peaks.map((p, i) => {
        const pl = places.get(p.id)!;
        return (
          <Flag
            key={p.id}
            peak={p}
            dx={pl.dx}
            dy={pl.dy}
            summit={pl.t >= 100}
            reduced={reduced}
            active={hover === p.id}
            onEnter={() => setHover(p.id)}
            onLeave={() => setHover((h) => (h === p.id ? null : h))}
            onPick={() => onPick(p.id)}
            delay={0.9 + i * 0.12}
          />
        );
      })}

      {/* İpucu */}
      {tip && (
        <g transform={`translate(${tipX} ${tipY})`} style={{ pointerEvents: "none" }}>
          <rect width={tipW} height={22} rx={11} fill="var(--card)" opacity="0.96" />
          <text x={12} y={14.6} fontSize={8.6} fontWeight={600} fill="var(--foreground)">
            {tipText}
          </text>
          <text x={tipW - 12} y={14.6} fontSize={8.6} fontWeight={700} textAnchor="end" fill="var(--primary)">
            {`%${tip.percent}`}
          </text>
        </g>
      )}
    </svg>
  );
}
