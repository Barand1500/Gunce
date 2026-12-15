"use client";

import { motion } from "motion/react";
import { useMemo, useSyncExternalStore } from "react";

const COLORS = ["var(--sunset-1)", "var(--sunset-3)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)", "var(--primary)"];

/* Kişisel tercih (Hesabım › Tercihler): kutlamalar kapalıysa konfeti hiç patlamaz. Yalnızca bu tarayıcıda. */
const CELEBRATE_KEY = "gunce-celebrate";
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  const onStorage = (e: StorageEvent) => e.key === CELEBRATE_KEY && fn();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", onStorage);
  };
};

/** Konfeti ve kutlamalar açık mı (varsayılan açık) */
export function useCelebrations() {
  return useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(CELEBRATE_KEY) !== "0",
    () => true,
  );
}

export function setCelebrations(on: boolean) {
  localStorage.setItem(CELEBRATE_KEY, on ? "1" : "0");
  listeners.forEach((fn) => fn());
}

/** Durumsuz sözde-rastgele sayı (0–1) */
const hash = (n: number) => {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

/**
 * Basit konfeti patlaması. `burst` değiştikçe yeniden oynar (key olarak verin).
 * Parçaların yönü `seed`den türetilir; render sırasında Math.random kullanılmaz.
 */
export function Confetti({ seed, count = 28 }: { seed: number; count?: number }) {
  const pieces = useMemo(() => {
    return Array.from({ length: count }, (_, i) => {
      let k = 0;
      const rnd = () => hash(seed * 131 + i * 17 + k++);
      const angle = rnd() * Math.PI * 2;
      const dist = 90 + rnd() * 140;
      return {
        id: i,
        x: Math.cos(angle) * dist,
        y: Math.sin(angle) * dist - 60,
        r: rnd() * 540 - 270,
        w: 6 + rnd() * 6,
        round: rnd() < 0.35,
        color: COLORS[i % COLORS.length],
        delay: rnd() * 0.08,
      };
    });
  }, [seed, count]);
  const on = useCelebrations();
  if (!on) return null;

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center overflow-visible">
      {pieces.map((p) => (
        <motion.span
          key={p.id}
          className="absolute block"
          style={{ width: p.w, height: p.round ? p.w : p.w * 0.45, background: p.color, borderRadius: p.round ? 999 : 2 }}
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0, scale: 0.6 }}
          animate={{ x: p.x, y: [0, p.y, p.y + 120], opacity: [1, 1, 0], rotate: p.r, scale: 1 }}
          transition={{ duration: 1.3, delay: p.delay, ease: [0.16, 1, 0.3, 1], times: [0, 0.55, 1] }}
        />
      ))}
    </div>
  );
}
