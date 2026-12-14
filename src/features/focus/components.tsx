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

/** Profil menüsünde: Tema seçicisiyle aynı sade düzen. Açıkken tek satır durum. */
export function FocusPicker({ onDone }: { onDone?: () => void }) {
  const mine = useFocus((s) => s.mine);
  const now = useTick(1000);
  const { start, stop } = useFocusActions();

  return (
    <>
      <p className="flex items-center gap-1.5 px-4 pt-4 pb-1.5 text-xs text-muted-foreground">
        <Headphones className="size-3" />
        Odak modu
        {!mine && <span className="ml-auto text-[11px] opacity-70">bildirimler susar</span>}
      </p>
      {mine ? (
        <ActiveFocus
          f={mine}
          now={now}
          onStop={() => {
            stop();
            onDone?.();
          }}
        />
      ) : (
        <div className="mx-2 grid grid-cols-4 gap-1 rounded-xl bg-muted/60 p-1">
          {FOCUS_OPTIONS.map((o) => (
            <button
              key={o.label}
              title={o.minutes == null ? "Ben kapatana kadar" : o.hint}
              onClick={() => {
                start(o.minutes);
                onDone?.();
              }}
              className="hover:shadow-soft flex h-9 items-center justify-center rounded-lg text-sm text-muted-foreground tabular-nums transition-colors hover:bg-card hover:text-foreground"
            >
              {o.minutes == null ? "∞" : o.label}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

/** Açık odak: tek satır — kalan süre, ince ilerleme, Bitir. */
function ActiveFocus({ f, now, onStop }: { f: FocusSession; now: number | null; onStop: () => void }) {
  const total = f.until == null ? 0 : f.until - f.startedAt;
  const left = f.until == null || now == null ? 1 : Math.max(0, (f.until - now) / total);

  return (
    <div className="mx-2 rounded-xl bg-muted/60 p-1">
      <div className="flex h-9 items-center gap-2.5 pr-1 pl-2.5">
        <span className="relative flex size-2">
          <span className="absolute inset-0 animate-ping rounded-full bg-focus opacity-50" />
          <span className="relative size-2 rounded-full bg-focus" />
        </span>
        <span className="flex-1 text-sm">
          <span className="font-mono font-semibold tabular-nums">{timeText(f, now)}</span>
          <span className="text-muted-foreground"> {f.until == null ? "geçti" : "kaldı"}</span>
        </span>
        <button
          onClick={onStop}
          className="h-7 rounded-lg px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-card hover:text-foreground"
        >
          Bitir
        </button>
      </div>
      {f.until != null && (
        <span className="mx-2.5 mb-1 block h-0.5 overflow-hidden rounded-full bg-border">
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
