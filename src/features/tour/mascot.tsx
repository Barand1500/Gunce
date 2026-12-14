"use client";

import { motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useState } from "react";
import { cn } from "@/lib/utils";

export type Mood = "wave" | "happy" | "point" | "wink" | "cheer";

/**
 * Güni — Günce'nin rehberi. Gövdesi logodaki "G" yayıdır, yayın ucundaki güneş
 * başının üstünde zıplar. Gözler kırpışır; ruh hâline göre yüz ifadesi değişir.
 * Renkler token'lardan (--sunset-*, --mascot-face, --mascot-ink, --av-blush).
 */
export function Mascot({
  mood = "happy",
  size = 72,
  pointAngle = 0,
  className,
}: {
  mood?: Mood;
  size?: number;
  /** "point" ifadesinde kolun açısı (derece; 0 = sağ, 90 = aşağı) */
  pointAngle?: number;
  className?: string;
}) {
  const id = useId().replace(/:/g, "");
  const reduce = useReducedMotion();
  const blink = useBlink(!reduce);

  const happyEyes = mood === "happy" || mood === "cheer";
  const wink = mood === "wink";

  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden
      className={cn("shrink-0 overflow-visible", className)}
      animate={reduce ? undefined : mood === "cheer" ? { y: [0, -9, 0, -5, 0] } : { y: [0, -2.5, 0] }}
      transition={
        mood === "cheer"
          ? { duration: 1.1, repeat: Infinity, repeatDelay: 0.6, ease: "easeOut" }
          : { duration: 2.6, repeat: Infinity, ease: "easeInOut" }
      }
    >
      <defs>
        <linearGradient id={`m-${id}`} x1="12" y1="54" x2="52" y2="12" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="var(--sunset-4)" />
          <stop offset="0.55" stopColor="var(--sunset-2)" />
          <stop offset="1" stopColor="var(--sunset-1)" />
        </linearGradient>
        <radialGradient id={`s-${id}`}>
          <stop offset="0" stopColor="var(--sunset-3)" />
          <stop offset="1" stopColor="var(--sunset-1)" />
        </radialGradient>
      </defs>

      {/* Gölge */}
      <ellipse cx="32" cy="60" rx="13" ry="2.2" className="fill-foreground/10" />

      {/* Yüz (kart rengi) */}
      <circle cx="32" cy="34" r="19" style={{ fill: "var(--mascot-face)" }} />

      {/* G yayı = gövde çerçevesi */}
      <path d="M46.6 21.8 A19 19 0 1 0 51 34" stroke={`url(#m-${id})`} strokeWidth="6" strokeLinecap="round" />
      {/* G'nin kolu: içeri doğru küçük ufuk çizgisi */}
      <path d="M51 34 H45" stroke={`url(#m-${id})`} strokeWidth="6" strokeLinecap="round" />

      {/* Güneş: başın üstündeki ponpon */}
      <motion.circle
        cx="46.6"
        cy="21.8"
        r="5"
        fill={`url(#s-${id})`}
        animate={reduce ? undefined : { cy: [21.8, 19.6, 21.8], r: [5, 5.4, 5] }}
        transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
      />

      {/* Yanaklar */}
      <circle cx="21.5" cy="39" r="3" style={{ fill: "var(--av-blush)" }} opacity="0.45" />
      <circle cx="40" cy="39" r="3" style={{ fill: "var(--av-blush)" }} opacity="0.45" />

      {/* Gözler */}
      <g style={{ fill: "var(--mascot-ink)", stroke: "var(--mascot-ink)" }}>
        {happyEyes ? (
          <>
            <path d="M22.5 33 q2.5 -3.2 5 0" strokeWidth="2.2" strokeLinecap="round" fill="none" />
            <path d="M34 33 q2.5 -3.2 5 0" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          </>
        ) : (
          <>
            <ellipse cx="25" cy="32" rx="2.3" ry={blink ? 0.35 : 3} stroke="none" />
            {wink ? (
              <path d="M34 32.5 q2.5 2 5 0" strokeWidth="2.2" strokeLinecap="round" fill="none" />
            ) : (
              <ellipse cx="36.5" cy="32" rx="2.3" ry={blink ? 0.35 : 3} stroke="none" />
            )}
            {/* göz parıltısı */}
            {!blink && <circle cx="25.8" cy="30.8" r="0.8" style={{ fill: "var(--mascot-face)" }} stroke="none" />}
            {!blink && !wink && (
              <circle cx="37.3" cy="30.8" r="0.8" style={{ fill: "var(--mascot-face)" }} stroke="none" />
            )}
          </>
        )}
      </g>

      {/* Ağız */}
      {mood === "cheer" || mood === "wave" ? (
        <path d="M26.5 40 q4.2 5.5 8.4 0 z" style={{ fill: "var(--mascot-ink)" }} />
      ) : (
        <path
          d="M27 40.5 q3.8 3.4 7.6 0"
          style={{ stroke: "var(--mascot-ink)" }}
          strokeWidth="2"
          strokeLinecap="round"
        />
      )}

      {/* Kollar */}
      {mood === "wave" && (
        <motion.g
          style={{ transformBox: "view-box", transformOrigin: "14px 40px" }}
          animate={reduce ? undefined : { rotate: [0, -22, 8, -22, 0] }}
          transition={{ duration: 1.4, repeat: Infinity, repeatDelay: 0.8 }}
        >
          <path d="M14 40 L6 28" stroke={`url(#m-${id})`} strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="5.5" cy="27" r="3" fill={`url(#s-${id})`} />
        </motion.g>
      )}
      {mood === "point" && (
        // Kol yüzün merkezi (32,34) etrafında hedefe döner; içte hafif ileri-geri
        <g transform={`rotate(${pointAngle} 32 34)`}>
          <motion.g
            animate={reduce ? undefined : { x: [0, 2, 0] }}
            transition={{ duration: 1, repeat: Infinity, ease: "easeInOut" }}
          >
            <path d="M50.5 34 L59 34" stroke={`url(#m-${id})`} strokeWidth="4.5" strokeLinecap="round" />
            <circle cx="60" cy="34" r="2.8" fill={`url(#s-${id})`} />
          </motion.g>
        </g>
      )}
      {mood === "cheer" && (
        <>
          <path d="M14 38 L6 27" stroke={`url(#m-${id})`} strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="5.5" cy="26" r="3" fill={`url(#s-${id})`} />
        </>
      )}
    </motion.svg>
  );
}

/** Ara sıra göz kırpma */
function useBlink(on: boolean) {
  const [closed, setClosed] = useState(false);
  useEffect(() => {
    if (!on) return;
    let t: ReturnType<typeof setTimeout>;
    let n = 0;
    const loop = () => {
      // 2.6–4.4 sn arası, kararlı bir ritim
      const wait = 2600 + ((n++ * 733) % 1800);
      t = setTimeout(() => {
        setClosed(true);
        t = setTimeout(() => {
          setClosed(false);
          loop();
        }, 140);
      }, wait);
    };
    loop();
    return () => clearTimeout(t);
  }, [on]);
  return closed;
}
