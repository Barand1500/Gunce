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
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const dark = mounted && resolvedTheme === "dark";
  const maskId = `moon-${useId().replace(/:/g, "")}`;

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
      {/* Güneş */}
      <motion.svg
        viewBox="0 0 40 40"
        className="absolute inset-0 size-full"
        initial={false}
        animate={{ y: dark ? "70%" : "0%", opacity: dark ? 0 : 1 }}
        transition={spring}
      >
        <motion.g
          style={{ transformOrigin: "20px 20px" }}
          animate={{ rotate: 360 }}
          transition={{ duration: 24, repeat: Infinity, ease: "linear" }}
        >
          {Array.from({ length: 8 }, (_, i) => (
            <rect key={i} x="19" y="5.5" width="2" height="4.2" rx="1" fill="var(--sun)" transform={`rotate(${i * 45} 20 20)`} />
          ))}
        </motion.g>
        <circle cx="20" cy="20" r="6.4" fill="none" stroke="var(--sun)" strokeWidth="2.4" />
      </motion.svg>

      {/* Gece perdesi */}
      <motion.span
        className="absolute inset-0"
        initial={false}
        animate={{ x: dark ? "0%" : "-105%" }}
        transition={spring}
        style={{ background: "linear-gradient(160deg, var(--sky-night-1), var(--sky-night-2))" }}
      >
        {STARS.map(([x, y, r], i) => (
          <motion.span
            key={i}
            className="absolute rounded-full bg-white"
            style={{ left: `${x}%`, top: `${y}%`, width: r * 2, height: r * 2 }}
            animate={dark ? { opacity: [0.25, 1, 0.25] } : { opacity: 0 }}
            transition={{ duration: 2.2 + i * 0.4, repeat: Infinity, delay: i * 0.3 }}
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
