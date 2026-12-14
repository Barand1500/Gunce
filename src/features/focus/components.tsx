"use client";

import { AnimatePresence, motion } from "motion/react";
import { Headphones, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useShell } from "@/components/shell/shell-context";
import { firstName } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/stores/workspace";
import { clock, FOCUS_OPTIONS, focusMinutes, MOCK_FOCUS, useFocus, useFocusOf, type FocusSession } from "./store";

/** Tarayıcı saati (ms). Sunucuda ve ilk çizimde `null` — hidrasyon güvenli. */
export function useTick(everyMs = 1000) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, everyMs);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [everyMs]);
  return now;
}

/** Benim odağım açık mı? (bildirimleri susturmak için) */
export function useFocused() {
  return useFocus((s) => !!s.mine);
}

/** Odak modunu başlat/bitir + "Odak bitti" tostu */
export function useFocusActions() {
  const start = useFocus((s) => s.start);
  const stopRaw = useFocus((s) => s.stop);
  const toast = useWorkspace((s) => s.toast);
  return useMemo(
    () => ({
      start: (minutes: number | null) => {
        start(minutes);
        toast(minutes == null ? "Odak modu açık 🎧 · ben kapatana kadar" : `Odak modu açık 🎧 · ${minutes} dk`, "info");
      },
      stop: () => {
        const prev = stopRaw();
        if (prev) toast(`Odak bitti, harika iş 👏 · ${focusMinutes(Date.now() - prev.startedAt)}`);
      },
    }),
    [start, stopRaw, toast],
  );
}

/**
 * Kabukta bir kez: saklanan odağı okur, ekipten odakta olanları (gösterim) doldurur,
 * süre dolunca odağı kapatıp nazik bir tost gösterir.
 */
export function FocusProvider() {
  const { viewer } = useShell();
  const toast = useWorkspace((s) => s.toast);

  useEffect(() => {
    void useFocus.persist.rehydrate();
    const now = Date.now();
    const others: Record<string, FocusSession> = {};
    for (const m of MOCK_FOCUS) {
      if (m.userId === viewer.id) continue;
      others[m.userId] = {
        startedAt: now - m.sinceMin * 60_000,
        until: m.leftMin == null ? null : now + m.leftMin * 60_000,
      };
    }
    useFocus.getState().setOthers(others);
  }, [viewer.id]);

  useEffect(() => {
    const id = setInterval(() => {
      const now = Date.now();
      const { mine, others, setOthers } = useFocus.getState();
      if (mine?.until != null && mine.until <= now) {
        useFocus.setState({ mine: null });
        toast(`Odak bitti, harika iş 👏 · ${focusMinutes(mine.until - mine.startedAt)}`);
      }
      const alive = Object.entries(others).filter(([, f]) => f.until == null || f.until > now);
      if (alive.length !== Object.keys(others).length) setOthers(Object.fromEntries(alive));
    }, 1000);
    return () => clearInterval(id);
  }, [toast]);

  return null;
}

/* ───────── Geri sayım halkası ───────── */

function Ring({ f, now, size = 26 }: { f: FocusSession; now: number | null; size?: number }) {
  const r = size / 2 - 2.5;
  const c = 2 * Math.PI * r;
  const total = f.until == null ? 0 : f.until - f.startedAt;
  const left = f.until == null || now == null ? 1 : Math.max(0, (f.until - now) / total);
  return (
    <span className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="absolute inset-0 -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={2.5} className="stroke-focus/20" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={2.5}
          strokeLinecap="round"
          className={cn(
            "stroke-focus transition-[stroke-dashoffset] duration-1000 ease-linear",
            f.until == null && "opacity-60",
          )}
          strokeDasharray={c}
          strokeDashoffset={c * (1 - left)}
        />
      </svg>
      <Headphones className="relative size-3 text-focus" />
    </span>
  );
}

function timeText(f: FocusSession, now: number | null) {
  if (now == null) return "··:··";
  return f.until == null ? clock(now - f.startedAt) : clock(f.until - now);
}

/** Masaüstü üst bar: sakin odak kapsülü — halka, süre, "Bitir". */
export function FocusPill({ className }: { className?: string }) {
  const mine = useFocus((s) => s.mine);
  const now = useTick(1000);
  const { stop } = useFocusActions();
  return (
    <AnimatePresence>
      {mine && (
        <motion.div
          initial={{ opacity: 0, scale: 0.9, x: 10 }}
          animate={{ opacity: 1, scale: 1, x: 0 }}
          exit={{ opacity: 0, scale: 0.9, x: 10 }}
          transition={{ type: "spring", stiffness: 420, damping: 32 }}
          className={cn(
            "flex h-10 items-center gap-2 rounded-full border border-focus/25 bg-focus/10 pr-1 pl-1.5 backdrop-blur-md",
            className,
          )}
          title={mine.until == null ? "Odaktasın · ben kapatana kadar" : "Odaktasın · bildirimler sessizde"}
        >
          <Ring f={mine} now={now} />
          <span className="leading-none">
            <span className="block text-[10px] font-medium tracking-wide text-focus uppercase">
              {mine.until == null ? "Odakta" : "Odak"}
            </span>
            <span className="block font-mono text-[13px] font-semibold tabular-nums">{timeText(mine, now)}</span>
          </span>
          <button
            onClick={stop}
            className="shadow-soft ml-1 h-8 rounded-full bg-card px-3 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
          >
            Bitir
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Mobil üst bar: yalnız halka + süre; dokununca bitir. */
export function FocusPillCompact() {
  const mine = useFocus((s) => s.mine);
  const now = useTick(1000);
  const { stop } = useFocusActions();
  return (
    <AnimatePresence>
      {mine && (
        <motion.button
          initial={{ opacity: 0, scale: 0.85 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.85 }}
          onClick={stop}
          aria-label="Odağı bitir"
          className="flex h-10 items-center gap-1.5 rounded-full border border-focus/25 bg-focus/10 pr-2 pl-1"
        >
          <Ring f={mine} now={now} size={28} />
          <span className="font-mono text-xs font-semibold tabular-nums">{timeText(mine, now)}</span>
          <X className="size-3.5 text-muted-foreground" />
        </motion.button>
      )}
    </AnimatePresence>
  );
}

/* ───────── Profil menüsü: odak seçici ───────── */

/** Seçenek kutucuğundaki minik görsel: 25/50/90 → yay, ∞ → sonsuzluk döngüsü */
function OptionGlyph({ minutes, hot }: { minutes: number | null; hot: boolean }) {
  const size = 30;
  const r = 11;
  const c = 2 * Math.PI * r;
  if (minutes == null) {
    return (
      <svg width={size} height={size} viewBox="0 0 30 30" className="overflow-visible">
        <path
          d="M15 15c-2.2-3-4-4.4-6.2-4.4a4.4 4.4 0 0 0 0 8.8c2.2 0 4-1.4 6.2-4.4s4-4.4 6.2-4.4a4.4 4.4 0 0 1 0 8.8c-2.2 0-4-1.4-6.2-4.4Z"
          fill="none"
          strokeWidth={2.4}
          className="stroke-focus/20"
        />
        <motion.path
          d="M15 15c-2.2-3-4-4.4-6.2-4.4a4.4 4.4 0 0 0 0 8.8c2.2 0 4-1.4 6.2-4.4s4-4.4 6.2-4.4a4.4 4.4 0 0 1 0 8.8c-2.2 0-4-1.4-6.2-4.4Z"
          fill="none"
          strokeWidth={2.4}
          strokeLinecap="round"
          className="stroke-focus"
          initial={false}
          animate={hot ? { pathLength: [0.25, 1, 0.25], pathOffset: [0, 0.5, 1] } : { pathLength: 0.35, pathOffset: 0 }}
          transition={hot ? { duration: 2.4, repeat: Infinity, ease: "easeInOut" } : { duration: 0.4 }}
        />
      </svg>
    );
  }
  const frac = Math.min(minutes / 100, 1);
  return (
    <svg width={size} height={size} viewBox="0 0 30 30" className="-rotate-90">
      <circle cx={15} cy={15} r={r} fill="none" strokeWidth={3} className="stroke-focus/15" />
      <motion.circle
        cx={15}
        cy={15}
        r={r}
        fill="none"
        strokeWidth={3}
        strokeLinecap="round"
        className="stroke-focus"
        strokeDasharray={c}
        initial={false}
        animate={{ strokeDashoffset: c * (1 - (hot ? Math.min(frac + 0.08, 1) : frac)) }}
        transition={{ type: "spring", stiffness: 200, damping: 20 }}
      />
    </svg>
  );
}

/** Profil menüsünde: başlık + süre kutucukları ya da açık odağın durumu. */
export function FocusPicker({ onDone }: { onDone?: () => void }) {
  const mine = useFocus((s) => s.mine);
  const now = useTick(1000);
  const { start, stop } = useFocusActions();
  const [hover, setHover] = useState<number | null>(null);

  return (
    <div className="mx-2 mt-3">
      <AnimatePresence mode="wait" initial={false}>
        {mine ? (
          <motion.div
            key="on"
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.2 }}
          >
            <ActiveFocus
              f={mine}
              now={now}
              onStop={() => {
                stop();
                onDone?.();
              }}
            />
          </motion.div>
        ) : (
          <motion.div
            key="off"
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.2 }}
            className="rounded-2xl border border-focus/15 bg-gradient-to-br from-focus/10 via-focus/5 to-transparent p-2"
          >
            <div className="flex items-center gap-2.5 px-1.5 pt-0.5 pb-2">
              <span className="grid size-7 place-items-center rounded-full bg-focus/15 text-focus">
                <Headphones className="size-3.5" />
              </span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block text-[13px] font-semibold">Odak modu</span>
                <span className="block truncate text-[11px] text-muted-foreground">
                  Bildirimler susar, ekip seni 🎧 görür
                </span>
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {FOCUS_OPTIONS.map((o, i) => (
                <motion.button
                  key={o.label}
                  title={o.hint}
                  onHoverStart={() => setHover(i)}
                  onHoverEnd={() => setHover((h) => (h === i ? null : h))}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover((h) => (h === i ? null : h))}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.95 }}
                  transition={{ type: "spring", stiffness: 500, damping: 28 }}
                  onClick={() => {
                    start(o.minutes);
                    onDone?.();
                  }}
                  className={cn(
                    "flex flex-col items-center gap-1 rounded-xl border border-transparent bg-card/70 px-1 pt-2 pb-1.5 transition-[border-color,box-shadow,background-color]",
                    "hover:border-focus/30 hover:bg-card hover:shadow-[0_8px_20px_-10px_var(--focus)] focus-visible:border-focus/40",
                  )}
                >
                  <OptionGlyph minutes={o.minutes} hot={hover === i} />
                  <span className="text-[13px] leading-none font-semibold tabular-nums">
                    {o.minutes == null ? "Sınırsız" : o.label}
                  </span>
                  <span className="text-[10px] leading-none whitespace-nowrap text-muted-foreground">
                    {o.minutes == null ? "kapatana dek" : o.hint}
                  </span>
                </motion.button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Açık odak: nefes alan halka, kalan süre, ilerleme, +10 dk ve Bitir. */
function ActiveFocus({ f, now, onStop }: { f: FocusSession; now: number | null; onStop: () => void }) {
  const size = 52;
  const r = 21;
  const c = 2 * Math.PI * r;
  const total = f.until == null ? 0 : f.until - f.startedAt;
  const left = f.until == null || now == null ? 1 : Math.max(0, (f.until - now) / total);
  const elapsed = now == null ? 0 : now - f.startedAt;
  const extend = () => {
    const m = useFocus.getState().mine;
    if (m?.until != null) useFocus.setState({ mine: { ...m, until: m.until + 10 * 60_000 } });
  };

  return (
    <div className="relative overflow-hidden rounded-2xl border border-focus/20 bg-gradient-to-br from-focus/15 via-focus/8 to-transparent p-3">
      {/* yumuşak ışık */}
      <motion.span
        aria-hidden
        className="pointer-events-none absolute -top-10 -left-8 size-32 rounded-full bg-focus/20 blur-2xl"
        animate={{ opacity: [0.5, 0.9, 0.5] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
      />
      <div className="relative flex items-center gap-3">
        <span className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
          <motion.span
            aria-hidden
            className="absolute inset-0 rounded-full bg-focus/25"
            animate={{ scale: [1, 1.18, 1], opacity: [0.55, 0, 0.55] }}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
          />
          <svg width={size} height={size} className="absolute inset-0 -rotate-90">
            <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={3.5} className="stroke-focus/15" />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              strokeWidth={3.5}
              strokeLinecap="round"
              className={cn(
                "stroke-focus transition-[stroke-dashoffset] duration-1000 ease-linear",
                f.until == null && "opacity-70",
              )}
              strokeDasharray={c}
              strokeDashoffset={f.until == null ? 0 : c * (1 - left)}
            />
          </svg>
          <motion.span
            className="shadow-soft relative grid size-8 place-items-center rounded-full bg-card text-focus"
            animate={{ scale: [1, 1.06, 1] }}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
          >
            <Headphones className="size-4" />
          </motion.span>
        </span>

        <span className="min-w-0 flex-1 leading-tight">
          <span className="block text-[11px] font-medium tracking-wide text-focus uppercase">
            {f.until == null ? "Odaktasın · sınırsız" : "Odaktasın"}
          </span>
          <span className="block font-mono text-2xl leading-7 font-semibold tabular-nums">{timeText(f, now)}</span>
          <span className="block truncate text-[11px] text-muted-foreground">
            {f.until == null ? "geçen süre · bildirimler sessizde" : `kaldı · ${focusMinutes(elapsed)} geride`}
          </span>
        </span>

        <span className="flex shrink-0 flex-col gap-1.5">
          <button
            onClick={onStop}
            className="shadow-soft h-8 rounded-full bg-card px-3.5 text-xs font-semibold transition-colors hover:bg-muted"
          >
            Bitir
          </button>
          {f.until != null && (
            <button
              onClick={extend}
              className="h-7 rounded-full px-2 text-[11px] font-medium text-focus transition-colors hover:bg-focus/10"
            >
              +10 dk
            </button>
          )}
        </span>
      </div>

      {f.until != null && (
        <span className="relative mt-3 block h-1 overflow-hidden rounded-full bg-focus/15">
          <span
            className="block h-full rounded-full bg-focus transition-[width] duration-1000 ease-linear"
            style={{ width: `${(1 - left) * 100}%` }}
          />
        </span>
      )}
    </div>
  );
}

const BADGE = { xs: "size-3.5 [&>svg]:size-2", sm: "size-4 [&>svg]:size-2.5", md: "size-5 [&>svg]:size-3" };

/** Avatarın köşesindeki küçük 🎧 rozeti. Ebeveyn `relative` olmalı. */
export function FocusBadge({
  userId,
  size = "sm",
  className,
}: {
  userId: string;
  size?: keyof typeof BADGE;
  className?: string;
}) {
  const { viewer } = useShell();
  const f = useFocusOf(userId, viewer.id);
  const now = useTick(30_000);
  if (!f) return null;
  const label = f.until == null || now == null ? "Odakta" : `Odakta · ${focusMinutes(f.until - now)} sonra dönüyor`;
  return (
    <span
      title={label}
      aria-label={label}
      className={cn(
        "absolute -right-0.5 -bottom-0.5 z-[1] grid place-items-center rounded-full bg-focus text-focus-foreground ring-2 ring-card",
        BADGE[size],
        className,
      )}
    >
      <Headphones />
    </span>
  );
}

/** "Odakta · 32 dk" küçük etiket (isim yanında) */
export function FocusTag({ userId, className }: { userId: string; className?: string }) {
  const { viewer } = useShell();
  const f = useFocusOf(userId, viewer.id);
  const now = useTick(30_000);
  if (!f) return null;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full bg-focus/12 px-1.5 py-0.5 text-[11px] font-medium text-focus",
        className,
      )}
    >
      <Headphones className="size-3" />
      {f.until == null || now == null ? "Odakta" : `Odakta · ${focusMinutes(f.until - now)}`}
    </span>
  );
}

/** Sohbette: karşıdaki kişi odaktaysa nazik bir not. */
export function FocusHint({ userId, name, className }: { userId: string; name: string; className?: string }) {
  const { viewer } = useShell();
  const f = useFocusOf(userId, viewer.id);
  const now = useTick(30_000);
  return (
    <AnimatePresence initial={false}>
      {f && userId !== viewer.id && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          className={cn("overflow-hidden", className)}
        >
          <div className="flex items-center gap-2.5 rounded-2xl border border-focus/20 bg-focus/8 px-3.5 py-2.5 text-[13px]">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-focus/15 text-focus">
              <Headphones className="size-3.5" />
            </span>
            <p className="min-w-0 flex-1 text-muted-foreground">
              <span className="font-medium text-foreground">{firstName(name)} odakta</span>
              {f.until != null && now != null
                ? ` · ${focusMinutes(f.until - now)} sonra dönüyor.`
                : " · kendisi kapatana kadar."}{" "}
              Mesajın sessizce iletilecek.
            </p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
