"use client";

import { motion } from "motion/react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { useEffect, useId, useState } from "react";
import { cn } from "@/lib/utils";

export type Mood =
  "wave" | "happy" | "point" | "wink" | "cheer" | "sleep" | "search" | "lost" | "relax" | "think" | "talk";

/**
 * Güni — Günce'nin rehberi ve asistanı. Gövdesi logodaki "G" yayıdır, yayın ucundaki
 * güneş başının üstünde zıplar. Gözler kırpışır; ruh hâline göre yüz ifadesi ve
 * küçük aksesuarlar (büyüteç, çay, z'ler, soru işareti…) değişir.
 * Renkler token'lardan (--sunset-*, --mascot-face, --mascot-ink, --av-blush).
 */
export function Mascot({
  mood = "happy",
  size = 72,
  pointAngle = 0,
  still = false,
  className,
}: {
  mood?: Mood;
  size?: number;
  /** "point" ifadesinde kolun açısı (derece; 0 = sağ, 90 = aşağı) */
  pointAngle?: number;
  /** Zıplamasın (küçük düğmelerde) */
  still?: boolean;
  className?: string;
}) {
  const id = useId().replace(/:/g, "");
  const reduce = useReducedMotion();
  const sleepy = mood === "sleep";
  const blink = useBlink(!reduce && !sleepy);

  const happyEyes = mood === "happy" || mood === "cheer" || mood === "relax";
  const wink = mood === "wink";
  // Göz bebeklerinin baktığı yön
  const look = mood === "search" ? { x: 1.6, y: 0.6 } : mood === "think" ? { x: -1.4, y: -1.6 } : { x: 0, y: 0 };
  const grad = `url(#m-${id})`;
  const sun = `url(#s-${id})`;

  // Gövdenin sürekli hareketi CSS ile (globals.css › guni-*): her karede JS çalışmaz
  const bounce =
    reduce || still
      ? undefined
      : mood === "cheer"
        ? "animate-[guni-cheer_1.7s_ease-out_infinite]"
        : sleepy
          ? "animate-[guni-doze_3.6s_ease-in-out_infinite]"
          : mood === "lost"
            ? "animate-[guni-lost_3s_ease-in-out_infinite]"
            : "animate-[guni-hop_2.6s_ease-in-out_infinite]";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden
      className={cn("shrink-0 overflow-visible", bounce, className)}
      style={{ transformOrigin: "50% 90%" }}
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
      <path d="M46.6 21.8 A19 19 0 1 0 51 34" stroke={grad} strokeWidth="6" strokeLinecap="round" />
      {/* G'nin kolu: içeri doğru küçük ufuk çizgisi */}
      <path d="M51 34 H45" stroke={grad} strokeWidth="6" strokeLinecap="round" />

      {/* Güneş: başın üstündeki ponpon (uykuda kımıldamaz) */}
      {/* CSS transform ile zıplar (2,2 birim yukarı, %8 büyür): her karede SVG yeniden hesaplanmaz */}
      <circle
        cx="46.6"
        cy="21.8"
        r="5"
        fill={sun}
        className={cn(
          "[transform-origin:center] [--bob-scale:1.08] [--bob:-22%] [transform-box:fill-box]",
          !(reduce || sleepy) && "animate-[bob_1.6s_ease-in-out_infinite]",
        )}
      />

      {/* Yanaklar */}
      <circle cx="21.5" cy="39" r="3" style={{ fill: "var(--av-blush)" }} opacity={sleepy ? 0.6 : 0.45} />
      <circle cx="40" cy="39" r="3" style={{ fill: "var(--av-blush)" }} opacity={sleepy ? 0.6 : 0.45} />

      {/* Gözler */}
      <g style={{ fill: "var(--mascot-ink)", stroke: "var(--mascot-ink)" }}>
        {sleepy ? (
          <>
            <path d="M22.5 32 q2.5 2.6 5 0" strokeWidth="2.2" strokeLinecap="round" fill="none" />
            <path d="M34 32 q2.5 2.6 5 0" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          </>
        ) : happyEyes ? (
          <>
            <path d="M22.5 33 q2.5 -3.2 5 0" strokeWidth="2.2" strokeLinecap="round" fill="none" />
            <path d="M34 33 q2.5 -3.2 5 0" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          </>
        ) : (
          <>
            <ellipse
              cx={25 + look.x}
              cy={32 + look.y}
              rx="2.3"
              ry={blink ? 0.35 : mood === "lost" ? 2.2 : 3}
              stroke="none"
            />
            {wink ? (
              <path d="M34 32.5 q2.5 2 5 0" strokeWidth="2.2" strokeLinecap="round" fill="none" />
            ) : (
              <ellipse cx={36.5 + look.x} cy={32 + look.y} rx="2.3" ry={blink ? 0.35 : 3} stroke="none" />
            )}
            {/* göz parıltısı */}
            {!blink && (
              <circle
                cx={25.8 + look.x}
                cy={30.8 + look.y}
                r="0.8"
                style={{ fill: "var(--mascot-face)" }}
                stroke="none"
              />
            )}
            {!blink && !wink && (
              <circle
                cx={37.3 + look.x}
                cy={30.8 + look.y}
                r="0.8"
                style={{ fill: "var(--mascot-face)" }}
                stroke="none"
              />
            )}
            {/* kafası karışık: tek kaş kalkık */}
            {mood === "lost" && (
              <path d="M34 26.5 q2.6 -2.2 5.4 -0.4" strokeWidth="1.8" strokeLinecap="round" fill="none" />
            )}
          </>
        )}
      </g>

      {/* Ağız */}
      {mood === "cheer" || mood === "wave" ? (
        <path d="M26.5 40 q4.2 5.5 8.4 0 z" style={{ fill: "var(--mascot-ink)" }} />
      ) : mood === "talk" ? (
        <motion.ellipse
          cx="30.8"
          cy="41.2"
          rx="2.8"
          ry="1.6"
          style={{ fill: "var(--mascot-ink)" }}
          animate={reduce ? undefined : { ry: [0.6, 2.4, 1, 2, 0.6] }}
          transition={{ duration: 0.7, repeat: Infinity, ease: "easeInOut" }}
        />
      ) : sleepy ? (
        <ellipse cx="30.8" cy="41.4" rx="1.6" ry="1.2" style={{ fill: "var(--mascot-ink)" }} opacity="0.85" />
      ) : mood === "lost" ? (
        <path
          d="M26.6 41.6 q1.4 -1.6 2.8 0 t2.8 0 t2.8 0"
          style={{ stroke: "var(--mascot-ink)" }}
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      ) : mood === "think" || mood === "search" ? (
        <path d="M28.2 41.2 h5.2" style={{ stroke: "var(--mascot-ink)" }} strokeWidth="2" strokeLinecap="round" />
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
        <g
          style={{ transformBox: "view-box", transformOrigin: "14px 40px" }}
          className={reduce ? undefined : "animate-[guni-wave_2.2s_ease-in-out_infinite]"}
        >
          <path d="M14 40 L6 28" stroke={grad} strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="5.5" cy="27" r="3" fill={sun} />
        </g>
      )}
      {mood === "point" && (
        // Kol yüzün merkezi (32,34) etrafında hedefe döner; içte hafif ileri-geri
        <g transform={`rotate(${pointAngle} 32 34)`}>
          <g className={reduce ? undefined : "animate-[guni-nudge_1s_ease-in-out_infinite]"}>
            <path d="M50.5 34 L59 34" stroke={grad} strokeWidth="4.5" strokeLinecap="round" />
            <circle cx="60" cy="34" r="2.8" fill={sun} />
          </g>
        </g>
      )}
      {mood === "cheer" && (
        <>
          <path d="M14 38 L6 27" stroke={grad} strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="5.5" cy="26" r="3" fill={sun} />
        </>
      )}

      {/* Uyku: süzülen z'ler */}
      {sleepy &&
        [0, 1, 2].map((i) => (
          // Süzülme CSS ile (globals.css › zzz-fade, zzz-rise): her karede JS çalışmaz
          <text
            key={i}
            x={51 + i * 4.5}
            y={17 - i * 5}
            fontSize={6 + i * 1.8}
            fontWeight="800"
            className="fill-muted-foreground"
            style={
              reduce
                ? undefined
                : {
                    animation: `zzz-fade 2.4s ease-out ${i * 0.7}s infinite backwards, zzz-rise 2.4s ease-out ${i * 0.7}s infinite backwards`,
                  }
            }
          >
            z
          </text>
        ))}

      {/* Arama: büyüteç */}
      {mood === "search" && (
        <g
          style={{ transformBox: "view-box", transformOrigin: "50px 46px" }}
          className={reduce ? undefined : "animate-[guni-peer_2.2s_ease-in-out_infinite]"}
        >
          <path d="M51 47 L58 55" stroke={grad} strokeWidth="4" strokeLinecap="round" />
          <circle
            cx="46.5"
            cy="42"
            r="6.5"
            strokeWidth="2.6"
            style={{ stroke: "var(--mascot-ink)", fill: "var(--mascot-face)" }}
            fillOpacity="0.6"
          />
          <path
            d="M43.4 39.8 q1.6 -1.8 3.6 -1.6"
            strokeWidth="1.4"
            strokeLinecap="round"
            style={{ stroke: "var(--mascot-ink)" }}
            opacity="0.45"
          />
        </g>
      )}

      {/* Kayıp: soru işareti */}
      {mood === "lost" && (
        <motion.text
          x="4"
          y="20"
          fontSize="16"
          fontWeight="800"
          style={{ fill: "var(--sunset-1)" }}
          animate={reduce ? undefined : { y: [20, 16, 20], opacity: [0.75, 1, 0.75] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
        >
          ?
        </motion.text>
      )}

      {/* Düşünme: baloncuk noktaları */}
      {mood === "think" &&
        [
          { cx: 12, cy: 20, r: 1.6 },
          { cx: 8, cy: 13, r: 2.3 },
          { cx: 12.5, cy: 5.5, r: 3.2 },
        ].map((d, i) => (
          <motion.circle
            key={i}
            {...d}
            className="fill-muted-foreground/60"
            animate={reduce ? undefined : { opacity: [0.2, 1, 0.2] }}
            transition={{ duration: 1.4, repeat: Infinity, delay: i * 0.25 }}
          />
        ))}

      {/* Keyif: ince belli çay bardağı + buhar */}
      {mood === "relax" && (
        <g>
          {[0, 1].map((i) => (
            <motion.path
              key={i}
              d={`M${53.5 + i * 3} 41 q-1.5 -2.5 0 -5 q1.5 -2.5 0 -5`}
              strokeWidth="1.3"
              strokeLinecap="round"
              className="stroke-muted-foreground/50"
              animate={reduce ? undefined : { opacity: [0, 0.8, 0], y: [2, -3] }}
              transition={{ duration: 2.4, repeat: Infinity, delay: i * 1.1, ease: "easeOut" }}
            />
          ))}
          <path
            d="M50.5 43 C50.5 46 52.5 47 52.5 48.5 C52.5 50 50.5 51 50.5 54 L59.5 54 C59.5 51 57.5 50 57.5 48.5 C57.5 47 59.5 46 59.5 43 Z"
            style={{ fill: "var(--mascot-face)", stroke: "var(--mascot-ink)" }}
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <path
            d="M51.2 46.5 C52 47.4 52.5 47.8 52.5 48.5 C52.5 50 50.9 51 50.9 53.4 L59.1 53.4 C59.1 51 57.5 50 57.5 48.5 C57.5 47.8 58 47.4 58.8 46.5 Z"
            style={{ fill: "var(--sunset-1)" }}
            opacity="0.85"
          />
          <ellipse cx="55" cy="55" rx="6" ry="1.1" style={{ fill: "var(--mascot-ink)" }} opacity="0.25" />
        </g>
      )}
    </svg>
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
