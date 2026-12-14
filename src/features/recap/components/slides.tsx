"use client";

import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { Copy, RotateCcw } from "lucide-react";
import { useEffect } from "react";
import { Confetti } from "@/components/motion/confetti";
import { Avatar } from "@/components/ui/avatar";
import { firstName } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ease } from "@/theme/motion";
import type { Recap } from "../data";

export type SlideProps = { recap: Recap; paused: boolean; onReplay: () => void; onShare: () => void };

const deep = (c: string, pct = 55) => `color-mix(in oklab, ${c} ${pct}%, black)`;

/** Sayı sayarak büyüyen rakam */
function CountUp({ to, delay = 0.3, duration = 1.6, className }: { to: number; delay?: number; duration?: number; className?: string }) {
  const v = useMotionValue(0);
  const text = useTransform(v, (x) => Math.round(x).toLocaleString("tr-TR"));
  useEffect(() => {
    const c = animate(v, to, { delay, duration, ease: [0.22, 1, 0.36, 1] });
    return () => c.stop();
  }, [to, delay, duration, v]);
  return <motion.span className={cn("tabular-nums", className)}>{text}</motion.span>;
}

const up = (delay: number) => ({
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0 },
  transition: { delay, duration: 0.7, ease: ease.out },
});

function Frame({
  bg,
  className,
  children,
}: {
  bg: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "relative flex h-full flex-col overflow-hidden px-7 pt-24 pb-[max(2.5rem,env(safe-area-inset-bottom))] text-brand-foreground",
        className,
      )}
      style={{ background: bg }}
    >
      {children}
    </div>
  );
}

function Kicker({ children, delay = 0.1 }: { children: React.ReactNode; delay?: number }) {
  return (
    <motion.p {...up(delay)} className="font-mono text-[11px] tracking-[0.28em] uppercase opacity-80">
      {children}
    </motion.p>
  );
}

/* 1 — Giriş */
function Intro({ recap }: SlideProps) {
  return (
    <Frame bg="linear-gradient(170deg, var(--sunset-4), var(--sunset-2) 45%, var(--sunset-1) 80%, var(--sunset-3))">
      {/* Güneş */}
      <motion.div
        aria-hidden
        className="absolute -bottom-24 left-1/2 size-80 -translate-x-1/2 rounded-full"
        style={{ background: "radial-gradient(circle, var(--sunset-3), transparent 70%)" }}
        initial={{ y: 120, opacity: 0 }}
        animate={{ y: 0, opacity: 0.9 }}
        transition={{ duration: 1.6, ease: ease.out }}
      />
      {/* Balonlar */}
      {[
        { l: "14%", s: 44, d: 0.2, c: "var(--sunset-3)" },
        { l: "68%", s: 60, d: 0.5, c: "var(--chart-3)" },
        { l: "42%", s: 34, d: 0.9, c: "var(--brand-foreground)" },
      ].map((b, i) => (
        <motion.span
          key={i}
          aria-hidden
          className="absolute rounded-full rounded-b-[45%] opacity-90"
          style={{ left: b.l, width: b.s, height: b.s * 1.15, background: b.c, top: "62%" }}
          initial={{ y: 260 }}
          animate={{ y: [-10, -330], x: [0, i % 2 ? -14 : 14, 0] }}
          transition={{ delay: b.d, duration: 7, ease: "easeOut" }}
        />
      ))}
      <Kicker>Günce · Özet</Kicker>
      <motion.h2
        {...up(0.3)}
        className="mt-4 font-display text-[3.2rem] leading-[0.95] font-semibold tracking-tight"
      >
        Ekibin
        <br />
        <span className="font-serif font-normal italic">{recap.noun}</span>
        <br />
        hikâyesi.
      </motion.h2>
      <motion.p {...up(0.8)} className="mt-5 max-w-[16rem] text-base opacity-90">
        {recap.teamSize} kişi, iki şehir, bir sürü iz. Hazırsan başlayalım.
      </motion.p>
      <motion.p
        className="mt-auto text-center text-xs opacity-75"
        animate={{ opacity: [0.4, 0.9, 0.4] }}
        transition={{ duration: 2, repeat: Infinity }}
      >
        Geçmek için sağa dokun →
      </motion.p>
    </Frame>
  );
}

/* 2 — Biten görevler */
function Tasks({ recap }: SlideProps) {
  const diff = Math.round(((recap.tasksDone - recap.tasksPrev) / Math.max(recap.tasksPrev, 1)) * 100);
  return (
    <Frame bg={`linear-gradient(165deg, ${deep("var(--chart-3)", 45)}, var(--chart-3))`}>
      <Kicker>Biten işler</Kicker>
      <motion.p {...up(0.25)} className="mt-4 text-2xl font-medium">
        Ekip {recap.noun}
      </motion.p>
      <motion.div
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 0.35, type: "spring", stiffness: 180, damping: 14 }}
        className="my-2 font-display text-[7.5rem] leading-none font-bold tracking-tighter"
      >
        <CountUp to={recap.tasksDone} delay={0.4} />
      </motion.div>
      <motion.p {...up(0.6)} className="text-2xl font-medium">
        görevi <span className="font-serif italic">bitirdi.</span>
      </motion.p>
      {/* Küçük kutucuklar: her biri bir görev */}
      <div className="mt-8 flex flex-wrap gap-2">
        {Array.from({ length: Math.min(recap.tasksDone, 48) }, (_, i) => (
          <motion.span
            key={i}
            className={cn("rounded-[5px] bg-brand-foreground/85", recap.tasksDone <= 20 ? "size-7" : recap.tasksDone <= 36 ? "size-5" : "size-3.5")}
            initial={{ scale: 0, rotate: -45 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ delay: 0.6 + i * 0.03, type: "spring", stiffness: 400, damping: 18 }}
          />
        ))}
      </div>
      <motion.div
        {...up(2)}
        className="mt-auto rounded-2xl bg-white/15 p-4 text-sm backdrop-blur-sm"
      >
        Önceki döneme göre{" "}
        <b className="font-display text-lg">
          {diff >= 0 ? "+" : ""}%{Math.abs(diff)}
        </b>{" "}
        {diff >= 0 ? "daha fazla 🚀" : "daha az, nefes alma dönemi 🌿"}
      </motion.div>
    </Frame>
  );
}

/* 3 — En yoğun gün */
function Busiest({ recap }: SlideProps) {
  const max = Math.max(...recap.busiest.bars.map((b) => b.value), 1);
  return (
    <Frame
      bg="linear-gradient(170deg, var(--sunset-3), color-mix(in oklab, var(--sunset-3) 70%, var(--sunset-1)))"
      className="text-[var(--sunset-4)]"
    >
      <Kicker>En yoğun {recap.period === "week" ? "gün" : "hafta"}</Kicker>
      <motion.h2 {...up(0.3)} className="mt-4 font-display text-[3.4rem] leading-[0.95] font-bold tracking-tight">
        {recap.busiest.label}
      </motion.h2>
      <motion.p {...up(0.5)} className="mt-3 text-lg">
        ekibin <b>en hareketli</b> {recap.period === "week" ? "günüydü" : "haftasıydı"}:{" "}
        <b>{recap.busiest.value}</b> iş kapandı.
      </motion.p>
      <div className="mt-auto flex h-56 items-end gap-3">
        {recap.busiest.bars.map((b, i) => {
          const top = b.value === max;
          return (
            <div key={b.label} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
              <motion.span {...up(1 + i * 0.1)} className="font-mono text-xs font-bold">
                {b.value}
              </motion.span>
              <motion.div
                className={cn("w-full rounded-t-xl", top ? "bg-[var(--sunset-4)]" : "bg-[var(--sunset-4)]/30")}
                initial={{ height: 0 }}
                animate={{ height: `${(b.value / max) * 100}%` }}
                transition={{ delay: 0.7 + i * 0.12, type: "spring", stiffness: 120, damping: 16 }}
              />
              <span className={cn("text-xs", top && "font-bold")}>{b.label}</span>
            </div>
          );
        })}
      </div>
    </Frame>
  );
}

/* 4 — Dönemin yıldızı */
function Mvp({ recap }: SlideProps) {
  const { user, thanks, quote } = recap.mvp;
  return (
    <Frame bg={`radial-gradient(circle at 50% 38%, var(--chart-5), ${deep("var(--chart-5)", 50)} 75%)`} className="items-center text-center">
      <Kicker>Dönemin yıldızı</Kicker>
      <div className="relative mt-10 grid place-items-center">
        {/* Dönen ışınlar */}
        <motion.div
          aria-hidden
          className="absolute size-72 rounded-full opacity-40"
          style={{
            background:
              "repeating-conic-gradient(from 0deg, var(--sunset-3) 0deg 8deg, transparent 8deg 24deg)",
            maskImage: "radial-gradient(circle, black 30%, transparent 70%)",
          }}
          animate={{ rotate: 360 }}
          transition={{ duration: 24, repeat: Infinity, ease: "linear" }}
        />
        <motion.div
          initial={{ scale: 0, rotate: -20 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ delay: 0.4, type: "spring", stiffness: 200, damping: 12 }}
          className="relative rounded-full p-1.5 ring-4 ring-[var(--sunset-3)]"
        >
          <Avatar name={user.name} size="2xl" className="size-32 text-4xl" />
          <motion.span
            className="absolute -top-5 left-1/2 -translate-x-1/2 text-4xl"
            initial={{ y: -30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 1, type: "spring", stiffness: 300, damping: 10 }}
          >
            👑
          </motion.span>
        </motion.div>
      </div>
      <motion.h2 {...up(0.9)} className="mt-8 font-display text-4xl font-bold tracking-tight">
        {user.name}
      </motion.h2>
      <motion.p {...up(1.05)} className="text-sm opacity-80">
        {user.title}
      </motion.p>
      <motion.p {...up(1.3)} className="mt-5 text-lg">
        <b className="font-display text-3xl">
          <CountUp to={thanks} delay={1.3} duration={1} />
        </b>{" "}
        teşekkür aldı 🙏
      </motion.p>
      <motion.blockquote
        {...up(1.8)}
        className="mt-auto rounded-2xl bg-white/12 px-4 py-3 font-serif text-base italic backdrop-blur-sm"
      >
        “{quote}”
      </motion.blockquote>
    </Frame>
  );
}

/* 5 — En çok ilerleyen proje */
function Project({ recap }: SlideProps) {
  const { name, color, from, to } = recap.project;
  const size = 220;
  const r = 92;
  const c = 2 * Math.PI * r;
  return (
    <Frame bg={`linear-gradient(170deg, ${deep("var(--chart-4)", 50)}, var(--chart-4))`}>
      <Kicker>Roket gibi</Kicker>
      <motion.h2 {...up(0.3)} className="mt-4 font-display text-4xl leading-tight font-bold tracking-tight">
        {name}
      </motion.h2>
      <motion.p {...up(0.45)} className="mt-1 text-lg opacity-90">
        {recap.noun} en çok ilerleyen proje oldu.
      </motion.p>
      <div className="relative mx-auto mt-10 grid place-items-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeOpacity={0.2} strokeWidth={18} />
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={18}
            strokeLinecap="round"
            strokeDasharray={c}
            initial={{ strokeDashoffset: c * (1 - from / 100) }}
            animate={{ strokeDashoffset: c * (1 - to / 100) }}
            transition={{ delay: 0.8, duration: 2, ease: ease.out }}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="var(--brand-foreground)"
            strokeWidth={18}
            strokeLinecap="round"
            strokeDasharray={`${(c * from) / 100} ${c}`}
            strokeOpacity={0.55}
          />
        </svg>
        <div className="absolute text-center">
          <div className="font-display text-6xl font-bold">
            %<CountUp to={to} delay={0.8} duration={2} />
          </div>
          <div className="text-sm opacity-80">%{from} idi</div>
        </div>
      </div>
      <motion.div {...up(2.4)} className="mt-auto flex items-center justify-center gap-2 text-center text-lg">
        <span className="rounded-full bg-white/15 px-3 py-1 font-display font-bold">+{to - from} puan</span>
        <span>🚀</span>
      </motion.div>
    </Frame>
  );
}

/* 6 — Nevşehir ↔ Antalya */
function Cities({ recap }: SlideProps) {
  const { nev, ant } = recap.cities;
  return (
    <div className="relative flex h-full flex-col text-brand-foreground">
      <motion.div
        className="relative flex flex-1 flex-col justify-end px-7 pt-24 pb-8"
        style={{ background: `linear-gradient(170deg, var(--sunset-4), var(--sunset-2))` }}
        initial={{ x: "-100%" }}
        animate={{ x: 0 }}
        transition={{ type: "spring", stiffness: 140, damping: 20 }}
      >
        <span aria-hidden className="absolute top-20 right-6 text-6xl opacity-90">🎈</span>
        <p className="font-mono text-[11px] tracking-[0.28em] uppercase opacity-80">Nevşehir · Yazılım</p>
        <p className="mt-2 font-display text-5xl font-bold">
          <CountUp to={nev.tasks} delay={0.6} /> <span className="text-xl font-medium">görev</span>
        </p>
        <p className="mt-1 text-sm opacity-90">
          {nev.people} kişi · yaklaşık {nev.hours.toLocaleString("tr-TR")} saat odak
        </p>
      </motion.div>
      <motion.div
        aria-hidden
        className="absolute top-1/2 right-7 z-10 grid size-14 -translate-y-1/2 place-items-center rounded-full bg-background font-display text-lg font-bold text-primary shadow-xl"
        initial={{ scale: 0, rotate: -180 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ delay: 0.7, type: "spring", stiffness: 260, damping: 14 }}
      >
        ⇅
      </motion.div>
      <motion.div
        className="relative flex flex-1 flex-col justify-start px-7 pt-8 pb-[max(2.5rem,env(safe-area-inset-bottom))]"
        style={{ background: `linear-gradient(170deg, var(--chart-3), ${deep("var(--chart-3)", 55)})` }}
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        transition={{ delay: 0.15, type: "spring", stiffness: 140, damping: 20 }}
      >
        <span aria-hidden className="absolute right-6 bottom-8 text-6xl opacity-90">🌊</span>
        <p className="font-mono text-[11px] tracking-[0.28em] uppercase opacity-80">Antalya · Satış</p>
        <p className="mt-2 font-display text-5xl font-bold">
          <CountUp to={ant.deals} delay={0.8} /> <span className="text-xl font-medium">yeni anlaşma</span>
        </p>
        <p className="mt-1 text-sm opacity-90">
          {ant.requests} müşteri isteği Nevşehir’e yollandı
        </p>
      </motion.div>
    </div>
  );
}

/* 7 — En uzun seri */
function Streak({ recap }: SlideProps) {
  const { user, days } = recap.streak;
  const shown = Math.min(days, 21);
  return (
    <Frame bg={`linear-gradient(170deg, ${deep("var(--sunset-4)", 60)}, var(--sunset-4) 55%, var(--sunset-2))`}>
      <Kicker>Hiç aksatmadı</Kicker>
      <div className="mt-6 flex items-center gap-4">
        <motion.span
          className="text-[5.5rem] leading-none"
          animate={{ scale: [1, 1.12, 1], rotate: [-3, 3, -3] }}
          transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
        >
          🔥
        </motion.span>
        <div>
          <div className="font-display text-[5rem] leading-none font-bold">
            <CountUp to={days} delay={0.4} duration={1.2} />
          </div>
          <div className="text-lg">gün üst üste</div>
        </div>
      </div>
      <motion.p {...up(0.8)} className="mt-6 text-2xl leading-snug">
        <b>{firstName(user.name)}</b> her gün raporunu yazdı, <span className="font-serif italic">tek gün bile kaçırmadan.</span>
      </motion.p>
      <div className="mt-auto grid grid-cols-7 gap-2">
        {Array.from({ length: shown }, (_, i) => (
          <motion.span
            key={i}
            className="grid aspect-square place-items-center rounded-lg bg-[var(--sunset-1)] text-xs"
            initial={{ opacity: 0, scale: 0 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 1 + i * 0.06, type: "spring", stiffness: 380, damping: 16 }}
          >
            ✓
          </motion.span>
        ))}
      </div>
    </Frame>
  );
}

/* 8 — Eğlenceli bilgi */
function Emoji({ recap }: SlideProps) {
  const { char, count, runnerUp } = recap.emoji;
  return (
    <Frame bg="radial-gradient(circle at 50% 42%, var(--sunset-3), var(--sunset-1) 55%, var(--sunset-2))" className="items-center text-center">
      <Kicker>Eğlenceli bilgi</Kicker>
      <motion.p {...up(0.3)} className="mt-4 text-xl">
        Sohbette en çok kullanılan emoji
      </motion.p>
      <div className="relative my-auto grid place-items-center">
        {Array.from({ length: 10 }, (_, i) => {
          const a = (i / 10) * Math.PI * 2;
          return (
            <motion.span
              key={i}
              aria-hidden
              className="absolute text-2xl"
              initial={{ x: 0, y: 0, opacity: 0 }}
              animate={{ x: Math.cos(a) * 130, y: Math.sin(a) * 130, opacity: [0, 1, 0.6] }}
              transition={{ delay: 0.9 + i * 0.04, duration: 1.2, ease: ease.out }}
            >
              {char}
            </motion.span>
          );
        })}
        <motion.span
          className="text-[9rem] leading-none drop-shadow-xl"
          initial={{ scale: 0, rotate: -40 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ delay: 0.5, type: "spring", stiffness: 220, damping: 9 }}
        >
          {char}
        </motion.span>
      </div>
      <motion.p {...up(1.2)} className="font-display text-4xl font-bold">
        <CountUp to={count} delay={1.2} duration={1.2} /> kez
      </motion.p>
      <motion.div {...up(1.6)} className="mt-4 flex gap-3">
        {runnerUp.map((e, i) => (
          <span key={i} className="rounded-full bg-white/20 px-3 py-1.5 text-sm backdrop-blur-sm">
            {e.char} {e.count}
          </span>
        ))}
      </motion.div>
    </Frame>
  );
}

/* 9 — Kapanış */
function Outro({ recap, onReplay, onShare }: SlideProps) {
  const rows = [
    ["✅", "Biten görev", recap.tasksDone],
    ["📝", "Rapor", recap.reports],
    ["⏰", "Zamanında", `%${recap.onTimePct}`],
    ["🔥", "En uzun seri", `${recap.streak.days} gün`],
  ] as const;
  return (
    <Frame bg="linear-gradient(170deg, var(--sunset-4), var(--sunset-2) 50%, var(--sunset-1))">
      <Confetti seed={7} count={36} />
      <Kicker>{recap.title} · Özet</Kicker>
      <motion.h2 {...up(0.3)} className="mt-4 font-display text-[2.8rem] leading-[0.98] font-bold tracking-tight">
        Harika bir
        <br />
        <span className="font-serif font-normal italic">dönemdi.</span>
      </motion.h2>
      <div className="mt-7 grid grid-cols-2 gap-2.5">
        {rows.map(([icon, label, value], i) => (
          <motion.div
            key={label}
            {...up(0.6 + i * 0.1)}
            className="rounded-2xl bg-white/14 p-3.5 backdrop-blur-sm"
          >
            <div className="text-xl">{icon}</div>
            <div className="mt-1 font-display text-2xl font-bold">{value}</div>
            <div className="text-xs opacity-80">{label}</div>
          </motion.div>
        ))}
      </div>
      <motion.div {...up(1.1)} className="mt-3 flex items-center gap-3 rounded-2xl bg-white/14 p-3 backdrop-blur-sm">
        <Avatar name={recap.mvp.user.name} size="md" />
        <div className="min-w-0 text-sm">
          <div className="opacity-80">Dönemin yıldızı</div>
          <div className="truncate font-semibold">{recap.mvp.user.name}</div>
        </div>
        <span className="ml-auto text-2xl">👑</span>
      </motion.div>
      <div className="mt-auto flex gap-2.5 pt-4" data-no-nav>
        <motion.button
          {...up(1.4)}
          onClick={onShare}
          className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-background font-semibold text-primary shadow-lg active:scale-95"
        >
          <Copy className="size-4" />
          Paylaş
        </motion.button>
        <motion.button
          {...up(1.5)}
          onClick={onReplay}
          className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-white/18 font-semibold backdrop-blur-sm active:scale-95"
        >
          <RotateCcw className="size-4" />
          Tekrar izle
        </motion.button>
      </div>
    </Frame>
  );
}

export const SLIDES: React.ComponentType<SlideProps>[] = [Intro, Tasks, Busiest, Mvp, Project, Cities, Streak, Emoji, Outro];
