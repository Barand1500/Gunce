"use client";

import { motion } from "motion/react";
import { useTheme } from "next-themes";
import { useId, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

const noop = () => () => {};
const spring = { type: "spring", stiffness: 140, damping: 20 } as const;

const STARS = [
  [22, 26, 1.1],
  [34, 64, 0.8],
  [62, 22, 0.9],
  [72, 58, 1.2],
  [48, 80, 0.7],
  [80, 36, 0.7],
] as const;

/**
 * Gece / gündüz düğmesi — küçük bir gökyüzü penceresi.
 * Koyuya geçerken gece soldan kayarak gelir, güneş batar, ay ve yıldızlar doğar.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  const dark = mounted && resolvedTheme === "dark";
  const uid = useId().replace(/:/g, "");
  const maskId = `moon-${uid}`;
  const sunId = `sun-${uid}`;

  return (
    <motion.button
      type="button"
      onClick={() => setTheme(dark ? "light" : "dark")}
      aria-label={dark ? "Açık temaya geç" : "Koyu temaya geç"}
      whileTap={{ scale: 0.9 }}
      className={cn(
        "relative size-10 shrink-0 overflow-hidden rounded-full shadow-[inset_0_0_0_1px_rgb(255_255_255/0.18),0_4px_14px_-6px_rgb(var(--shadow-color)/0.45)]",
        className,
      )}
      style={{ background: "linear-gradient(160deg, var(--sky-day-1), var(--sky-day-2))" }}
    >
      {/* Güneş — dolu, parlak bir disk; sabit ışınlar, arkada yavaşça nefes alan hale.
          Sürekli hareketler (hale, bulut) CSS opacity/transform: ekran kartında oynar, yalnız gündüz çalışır. */}
      <motion.span
        aria-hidden
        className="absolute inset-0"
        initial={false}
        animate={{ y: dark ? "70%" : "0%", opacity: dark ? 0 : 1 }}
        transition={spring}
      >
        <span
          className={cn(
            "absolute top-[17.5%] left-[22.5%] size-[55%] rounded-full bg-white opacity-[0.14]",
            !dark && "animate-[breathe_4s_ease-in-out_infinite]",
          )}
        />
        <svg viewBox="0 0 40 40" className="absolute inset-0 size-full">
          <defs>
            <radialGradient id={sunId} cx="40%" cy="38%" r="65%">
              <stop offset="0" stopColor="#fff8e1" />
              <stop offset="0.45" stopColor="var(--moon)" />
              <stop offset="1" stopColor="var(--sun)" />
            </radialGradient>
          </defs>
          <g>
            {Array.from({ length: 8 }, (_, i) => (
              <rect
                key={i}
                x="19.3"
                y="4.6"
                width="1.4"
                height="3.2"
                rx="0.7"
                fill="white"
                opacity="0.85"
                transform={`rotate(${i * 45} 20 18)`}
              />
            ))}
          </g>
          <circle cx="20" cy="18" r="6.6" fill={`url(#${sunId})`} />
        </svg>
        {/* Küçük bulut: 40 birimlik kutuda 2,5 birim süzülür (= %6,25) */}
        <svg
          viewBox="0 0 40 40"
          className={cn(
            "absolute inset-0 size-full [--drift:6.25%]",
            !dark && "animate-[drift-x_6s_ease-in-out_infinite]",
          )}
          fill="white"
        >
          <ellipse cx="25.5" cy="28.5" rx="7" ry="3" opacity="0.95" />
          <circle cx="23.5" cy="26.4" r="3" opacity="0.95" />
          <circle cx="27.6" cy="26.8" r="2.4" opacity="0.95" />
        </svg>
      </motion.span>

      {/* Gece perdesi */}
      <motion.span
        className="absolute inset-0"
        initial={false}
        animate={{ x: dark ? "0%" : "-105%" }}
        transition={spring}
        style={{ background: "linear-gradient(160deg, var(--sky-night-1), var(--sky-night-2))" }}
      >
        {/* Yıldız, sabit 6px'lik kutunun içine çizilmiş yuvarlak nokta: kutu piksele oturunca
            yıldızın biçimi bozulmaz (yarım piksellik kutular ekranda çizgiye dönüyordu) */}
        {STARS.map(([x, y, r], i) => (
          <span
            key={i}
            aria-hidden
            className={cn("absolute size-1.5", dark ? "animate-[twinkle_ease-in-out_infinite]" : "opacity-0")}
            style={{
              left: `calc(${x}% - 3px)`,
              top: `calc(${y}% - 3px)`,
              background: `radial-gradient(circle, white ${r * 0.9}px, transparent ${r * 0.9 + 0.6}px)`,
              animationDuration: `${2.2 + i * 0.4}s`,
              animationDelay: `${i * 0.3}s`,
            }}
          />
        ))}
        {/* Hilal ay */}
        <motion.svg
          viewBox="0 0 40 40"
          className="absolute inset-0 size-full"
          initial={false}
          animate={{ y: dark ? "0%" : "60%", rotate: dark ? 0 : -40 }}
          transition={{ ...spring, delay: dark ? 0.12 : 0 }}
        >
          <defs>
            <mask id={maskId}>
              <rect width="40" height="40" fill="white" />
              <circle cx="24.5" cy="16.5" r="7" fill="black" />
            </mask>
          </defs>
          <circle cx="20" cy="20" r="8" fill="var(--moon)" mask={`url(#${maskId})`} />
          <circle cx="16" cy="23" r="1.2" fill="black" opacity="0.12" />
        </motion.svg>
      </motion.span>
    </motion.button>
  );
}
