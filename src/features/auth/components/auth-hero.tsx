"use client";

import { motion } from "motion/react";
import { useRef } from "react";
import { GunceLogo } from "@/components/brand/gunce-logo";
import { useIntroReady, useMounted } from "@/components/brand/intro";
import { Aurora } from "@/components/motion/aurora";
import { Cappadocia } from "@/components/motion/cappadocia";
import { RollingNumber } from "@/components/motion/rolling-number";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { cn, todayParts } from "@/lib/utils";
import { ease } from "@/theme/motion";

const sunsetBg = {
  background: "linear-gradient(155deg, var(--sunset-4) 0%, var(--sunset-2) 52%, var(--sunset-1) 100%)",
};

/** Bugünün tarihi — dönen rakamlar + zarif italik ay adı. */
function TodayStamp({ compact = false, delay = 0 }: { compact?: boolean; delay?: number }) {
  const mounted = useMounted();
  const ready = useIntroReady();
  if (!mounted || !ready) return <div className={compact ? "h-16" : "h-[11rem]"} />;
  const t = todayParts();

  return (
    <div>
      <motion.p
        className={cn("font-mono tracking-[0.3em] uppercase opacity-75", compact ? "text-[10px]" : "text-xs")}
        initial={{ opacity: 0, x: -8 }}
        animate={{ opacity: 0.75, x: 0 }}
        transition={{ duration: 0.6, delay, ease: ease.out }}
      >
        {t.weekday} · {t.year}
      </motion.p>
      <div className={cn("flex items-end", compact ? "mt-1 gap-2" : "mt-3 gap-4")}>
        <RollingNumber
          value={t.day}
          pad={2}
          delay={delay + 0.1}
          className={cn("font-display font-semibold tracking-tighter", compact ? "text-6xl" : "text-[8.5rem]")}
        />
        <motion.span
          className={cn("font-serif italic", compact ? "pb-[0.7rem] text-3xl" : "pb-[1.85rem] text-6xl")}
          initial={{ opacity: 0, y: 12, filter: "blur(8px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{ duration: 0.9, delay: delay + 0.5, ease: ease.out }}
        >
          {t.month}
        </motion.span>
      </div>
    </div>
  );
}

/** Masaüstü: sol taraftaki büyük marka paneli. İmleci takip eden yumuşak bir ışık içerir. */
export function DesktopHero() {
  const ref = useRef<HTMLDivElement>(null);
  const ready = useIntroReady();

  return (
    <div
      ref={ref}
      onPointerMove={(e) => {
        const r = ref.current!.getBoundingClientRect();
        ref.current!.style.setProperty("--mx", `${e.clientX - r.left}px`);
        ref.current!.style.setProperty("--my", `${e.clientY - r.top}px`);
      }}
      className="grain relative hidden overflow-hidden rounded-[1.75rem] text-brand-foreground lg:flex lg:flex-col lg:justify-between lg:p-12"
      style={sunsetBg}
    >
      <Aurora intensity={0.9} />
      {/* İmleç ışığı */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 transition-opacity duration-500"
        style={{
          background: "radial-gradient(520px circle at var(--mx, 70%) var(--my, 30%), rgb(255 255 255 / 0.13), transparent 45%)",
        }}
      />

      <div className="relative">
        {ready && <GunceLogo size={34} animated tone="light" />}
      </div>

      {ready && <Cappadocia className="absolute inset-x-0 bottom-0 h-[52%] w-full" delay={0.5} />}

      <div className="relative -mt-16">
        <TodayStamp delay={0.3} />
      </div>

      <motion.p
        className="relative font-serif text-3xl italic drop-shadow-[0_2px_12px_rgb(0_0_0/0.25)]"
        initial={{ opacity: 0, y: 10 }}
        animate={ready ? { opacity: 0.92, y: 0 } : {}}
        transition={{ duration: 0.9, delay: 1.2, ease: ease.out }}
      >
        Her gün, bir iz.
      </motion.p>
    </div>
  );
}

/** Mobil: üstte kompakt marka alanı; form alttan bir kart olarak yükselir. */
export function MobileHero() {
  const ready = useIntroReady();

  return (
    <div
      className="grain relative flex h-[46dvh] min-h-[320px] flex-col justify-start gap-5 overflow-hidden px-6 pt-[max(env(safe-area-inset-top),1.25rem)] pb-14 text-brand-foreground lg:hidden"
      style={sunsetBg}
    >
      <Aurora intensity={0.8} />
      <div className="relative flex items-center justify-between">
        {ready ? <GunceLogo size={28} animated tone="light" /> : <div className="h-7" />}
        <ThemeToggle className="border-white/20 bg-white/10 text-brand-foreground hover:bg-white/20" />
      </div>
      {ready && <Cappadocia compact className="absolute inset-x-0 bottom-0 h-[58%] w-full" delay={0.3} />}
      <div className="relative">
        <TodayStamp compact delay={0.2} />
      </div>
    </div>
  );
}
