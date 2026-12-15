"use client";

import { AnimatePresence, motion } from "motion/react";
import { HandHeart, Heart, SendHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useModule, useShell } from "@/components/shell/shell-context";
import { Avatar } from "@/components/ui/avatar";
import { Floating } from "@/components/ui/floating";
import { relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { User } from "@/server/types";
import { useWorkspace } from "@/stores/workspace";
import { ease } from "@/theme/motion";
import { DEFAULT_NOTE, SUGGESTIONS, toName } from "./data";
import { useThanks, useThanksStore } from "./store";

type Person = Pick<User, "id" | "name">;

/** Kalp hedefe vardığında yayılan olay (detail = alıcı kimliği) */
const LAND = "gunce-thanks-land";

/** "Ahmet'e", "Ahmet ve Elif'e", "Ahmet, Can ve Elif'e" */
function toNames(people: Person[]) {
  const firsts = people.map((p) => p.name.split(" ")[0]);
  if (firsts.length === 1) return toName(people[0].name);
  return `${firsts.slice(0, -1).join(", ")} ve ${toName(people[people.length - 1].name)}`;
}

/** Gönderim anı (yalnızca tıklamada çağrılır) */
const stamp = () => Date.now();

type Flight = { key: number; x: number; y: number; dx: number; dy: number; toId: string; landed: boolean };

/** Kalbin konduğu yer: içindeki avatar kalp gelince hafifçe zıplar */
export function ThanksTarget({
  userId,
  children,
  className,
}: {
  userId: string;
  children: React.ReactNode;
  className?: string;
}) {
  const [pops, setPops] = useState(0);
  useEffect(() => {
    const on = (e: Event) => {
      if ((e as CustomEvent<string>).detail === userId) setPops((p) => p + 1);
    };
    window.addEventListener(LAND, on);
    return () => window.removeEventListener(LAND, on);
  }, [userId]);

  return (
    <span data-thanks-target={userId} className={cn("relative inline-flex", className)}>
      <motion.span
        className="inline-flex"
        animate={pops ? { scale: [1, 1.14, 0.96, 1] } : undefined}
        transition={{ duration: 0.55, ease: ease.out }}
        key={pops}
      >
        {children}
      </motion.span>
      <AnimatePresence>
        {pops > 0 && (
          <motion.span
            key={pops}
            aria-hidden
            initial={{ opacity: 0, y: 0, scale: 0.5 }}
            animate={{ opacity: [0, 1, 1, 0], y: -34, scale: 1 }}
            transition={{ duration: 1.2, ease: ease.out }}
            className="pointer-events-none absolute top-0 left-1/2 -ml-2.5 flex items-center gap-0.5 text-xs font-semibold text-primary"
          >
            <Heart className="size-4 fill-current" />
            +1
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}

/** Butondan avatara uçan küçük kalpler */
function Flights({ flights, onDone }: { flights: Flight[]; onDone: (key: number) => void }) {
  if (typeof document === "undefined" || !flights.length) return null;
  return createPortal(
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[90]">
      {flights.map((f) =>
        [0, 1, 2].map((i) => {
          const lift = Math.min(140, 60 + Math.abs(f.dx) * 0.15 + Math.max(0, f.dy) * 0.1);
          const drift = (i - 1) * 14;
          return (
            <motion.span
              key={`${f.key}-${i}`}
              className="absolute text-primary"
              style={{ left: f.x - 10, top: f.y - 10 }}
              initial={{ x: 0, y: 0, scale: 0.4, opacity: 0, rotate: -10 }}
              animate={{
                x: [0, f.dx * 0.5 + drift, f.dx],
                y: [0, Math.min(f.dy, 0) * 0.5 - lift, f.dy],
                scale: [0.4, i === 0 ? 1.25 : 0.85, 0.55],
                opacity: [0, 1, i === 0 ? 1 : 0],
                rotate: [-10, 8, 0],
              }}
              transition={{ duration: 0.95, delay: i * 0.08, ease: ease.inOut, times: [0, 0.45, 1] }}
              onAnimationComplete={() => {
                if (i !== 0) return;
                if (f.landed) window.dispatchEvent(new CustomEvent(LAND, { detail: f.toId }));
                onDone(f.key);
              }}
            >
              <Heart className={cn("fill-current drop-shadow-sm", i === 0 ? "size-5" : "size-3.5 opacity-70")} />
            </motion.span>
          );
        }),
      )}
    </div>,
    document.body,
  );
}

/** Teşekkür modülü kapalıysa (Ayarlar › Modüller) düğme hiç görünmez */
export function ThanksButton(props: React.ComponentProps<typeof ThanksButtonBase>) {
  return useModule("tesekkur") ? <ThanksButtonBase {...props} /> : null;
}

/**
 * "Eline sağlık" — tek dokunuşla teşekkür.
 * Hazır notlardan birine dokunmak doğrudan gönderir; istersen kendi cümleni yazarsın.
 */
function ThanksButtonBase({
  to,
  taskId,
  taskTitle,
  variant = "pill",
  label,
  className,
}: {
  to: Person | Person[];
  taskId?: string;
  taskTitle?: string;
  /** icon: yalnızca simge, yuvarlak (kişi sayfasının üst düğmeleri) */
  variant?: "pill" | "soft" | "icon";
  label?: string;
  className?: string;
}) {
  const { viewer } = useShell();
  const send = useThanksStore((s) => s.send);
  const toast = useWorkspace((s) => s.toast);
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [flights, setFlights] = useState<Flight[]>([]);
  const people = (Array.isArray(to) ? to : [to]).filter((p) => p.id !== viewer.id);
  if (!people.length) return null;

  const fire = (text: string) => {
    const body = text.trim().slice(0, 120) || DEFAULT_NOTE;
    const at = stamp();
    const start = anchor.current?.getBoundingClientRect();
    const next: Flight[] = [];
    people.forEach((p, i) => {
      send({
        id: `ts-${at}-${i}`,
        fromId: viewer.id,
        toId: p.id,
        text: body,
        createdAt: new Date(at).toISOString(),
        taskId,
        taskTitle,
      });
      if (!start) return;
      const x = start.left + start.width / 2;
      const y = start.top + start.height / 2;
      // Ekranda görünen ilk hedef avatar; yoksa kalp yukarı süzülüp kaybolur
      const target = [...document.querySelectorAll<HTMLElement>(`[data-thanks-target="${p.id}"]`)]
        .map((el) => el.getBoundingClientRect())
        .find((r) => r.width > 0 && r.bottom > 0 && r.top < window.innerHeight);
      next.push({
        key: at + i,
        x,
        y,
        dx: target ? target.left + target.width / 2 - x : (i - (people.length - 1) / 2) * 30,
        dy: target ? target.top + target.height / 2 - y : -160,
        toId: p.id,
        landed: !!target,
      });
    });
    setFlights((f) => [...f, ...next]);
    setOpen(false);
    setNote("");
    toast(`Teşekkürün ${toNames(people)} iletildi`, "success");
  };

  return (
    <>
      <button
        ref={anchor}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={variant === "icon" ? "Teşekkür et" : undefined}
        title={variant === "icon" ? "Teşekkür et" : undefined}
        className={cn(
          "group/thx flex shrink-0 items-center gap-2 font-medium transition-colors",
          variant === "icon"
            ? "size-10 justify-center rounded-full border border-border bg-card/80 backdrop-blur hover:border-primary/40 hover:bg-muted"
            : variant === "pill"
              ? "h-10 rounded-xl border border-border bg-card/80 px-3.5 text-sm backdrop-blur hover:bg-muted"
              : "h-8 rounded-full bg-primary/10 px-3 text-xs text-primary hover:bg-primary/15",
          className,
        )}
      >
        <HandHeart
          className={cn(
            "transition-transform duration-300 group-hover/thx:-rotate-12 group-hover/thx:scale-110",
            variant === "soft" ? "size-3.5" : "size-4 text-primary",
          )}
        />
        {variant !== "icon" && (label ?? (variant === "pill" ? "Teşekkür et" : "Eline sağlık"))}
      </button>

      <Floating anchor={anchor} open={open} onClose={() => setOpen(false)} width={300} label="Teşekkür notu">
        <div className="px-1 pb-1">
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Heart className="size-3 fill-primary text-primary" /> Teşekkür notu
          </p>
          <p className="mt-1 font-display text-lg leading-tight font-semibold tracking-tight">
            {toNames(people)} bir teşekkür
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {SUGGESTIONS.map((s, i) => (
              <motion.button
                key={s}
                type="button"
                onClick={() => fire(s)}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.04 * i, ease: ease.out }}
                whileTap={{ scale: 0.94 }}
                className="h-8 rounded-full border border-border px-3 text-[13px] transition-colors hover:border-primary/40 hover:bg-primary/8"
              >
                {s}
              </motion.button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              fire(note);
            }}
            className="mt-3 flex items-center gap-2 border-t border-border pt-3"
          >
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={120}
              placeholder="Ya da kendi cümlen…"
              aria-label="Kendi teşekkür notun"
              className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
            <button
              type="submit"
              aria-label="Gönder"
              className={cn(
                "grid size-9 shrink-0 place-items-center rounded-full transition-colors",
                note.trim() ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
              )}
            >
              <SendHorizontal className="size-4" />
            </button>
          </form>
          {taskTitle && <p className="mt-2 truncate text-[11px] text-muted-foreground">“{taskTitle}” için</p>}
        </div>
      </Floating>

      <Flights flights={flights} onDone={(key) => setFlights((f) => f.filter((x) => x.key !== key))} />
    </>
  );
}

/** Biten görevde: emeği geçenlere teşekkür daveti (modül kapalıysa yok) */
export function ThanksNudge(props: React.ComponentProps<typeof ThanksNudgeBase>) {
  return useModule("tesekkur") ? <ThanksNudgeBase {...props} /> : null;
}

function ThanksNudgeBase({ to, taskId, taskTitle }: { to: Person[]; taskId: string; taskTitle: string }) {
  const { viewer } = useShell();
  const all = useThanks();
  const people = to.filter((p) => p.id !== viewer.id);
  if (!people.length) return null;
  const done = all.some((t) => t.taskId === taskId && t.fromId === viewer.id);

  return (
    <div className="flex items-center gap-3 border-y border-dashed border-border py-3">
      <span className="grid size-7 shrink-0 place-items-center text-xl" aria-hidden>
        {done ? <Heart className="size-5 fill-primary text-primary" /> : "🎉"}
      </span>
      <p className="min-w-0 flex-1 text-sm leading-snug">
        {done ? (
          <>
            Teşekkürün iletildi. <span className="text-muted-foreground">Küçük şey, büyük etki.</span>
          </>
        ) : (
          <>
            Bu iş bitti. <span className="text-muted-foreground">Emeği geçenlere bir teşekkür?</span>
          </>
        )}
      </p>
      <ThanksButton to={people} taskId={taskId} taskTitle={taskTitle} variant="soft" label={done ? "Bir daha" : undefined} />
    </div>
  );
}

/** Profilde: kişiye gelen son teşekkürler */
export function ThanksList({ user, limit = 4 }: { user: Person; limit?: number }) {
  const { users, viewer, now } = useShell();
  const all = useThanks();
  const [more, setMore] = useState(false);
  const mine = all.filter((t) => t.toId === user.id);
  const month = mine.filter((t) => Date.parse(t.createdAt) > Date.parse(now) - 30 * 86_400_000).length;
  const shown = more ? mine : mine.slice(0, limit);
  const nameOf = (id: string) => users.find((u) => u.id === id)?.name ?? "Bir arkadaş";

  return (
    <div id="tesekkurler" className="scroll-mt-24 px-5 pb-5">
      <p className="text-sm text-muted-foreground">
        {mine.length ? (
          <>
            Toplam <b className="font-semibold text-foreground">{mine.length}</b> teşekkür
            {month > 0 && (
              <>
                {" "}
                · son 30 günde <b className="font-semibold text-primary">{month}</b>
              </>
            )}
          </>
        ) : user.id === viewer.id ? (
          "Henüz teşekkür gelmedi. Yakında gelir, eminiz."
        ) : (
          "Henüz teşekkür yok. İlk sen ol."
        )}
      </p>
      {mine.length > 0 && (
        <ul className="mt-3 divide-y divide-border">
          <AnimatePresence initial={false}>
            {shown.map((t) => (
              <motion.li
                key={t.id}
                layout
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ ease: ease.out }}
                className="flex items-start gap-3 py-3"
              >
                <Avatar name={nameOf(t.fromId)} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="font-display text-[15px] leading-snug italic">“{t.text}”</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {nameOf(t.fromId)}
                    {t.taskTitle && <> · {t.taskTitle}</>} ·{" "}
                    <span suppressHydrationWarning>{relativeTime(t.createdAt, now)}</span>
                  </p>
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
      {mine.length > limit && (
        <button
          type="button"
          onClick={() => setMore((m) => !m)}
          className="mt-1 text-xs font-medium text-primary hover:underline"
        >
          {more ? "Daha az göster" : `${mine.length - limit} teşekkür daha`}
        </button>
      )}
    </div>
  );
}
