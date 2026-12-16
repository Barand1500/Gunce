"use client";

import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { CalendarRange, Eye, MessageCircle, Pause, Play, Sparkles } from "lucide-react";
import Link from "next/link";
import { memo, useMemo } from "react";
import { NAV, SCREENS } from "@/components/shell/nav";
import { useModule, useModules } from "@/components/shell/shell-context";
import { Avatar } from "@/components/ui/avatar";
import { Card, CardHeader } from "@/components/ui/card";
import { Timeline } from "@/features/schedule/components/timeline";
import { DAY_END, DAY_START, KINDS } from "@/features/schedule/kinds";
import { FocusBadge, FocusTag } from "@/features/focus/components";
import { useNow } from "@/hooks/use-now";
import { clockHours, firstName, formatDuration, relativeTime } from "@/lib/format";
import { pathOn } from "@/lib/modules";
import { cn } from "@/lib/utils";
import type { LiveData } from "@/server/repo";
import type { Presence, ScreenKey } from "@/server/types";
import { AT, useLivePresence } from "../use-live";

/**
 * Ofis haritasının odaları menüden gelir: yeni bir sayfa menüye eklenince haritada da kendiliğinden bir oda olur.
 * Ayarlar / Hesabım (sistem) ve menüde gizli sayfalar oda değildir; modülü kapalı sayfanın odası gösterilmez.
 */
const ROOMS: { screen: ScreenKey; href: string }[] = NAV.filter((n) => n.group !== "system" && !n.hidden).map((n) => ({
  screen: n.screen,
  href: n.href,
}));

// Her tikte tüm sayfa yeniden çizilir; çizelge ağır olduğu için yalnızca props değişince çizilsin
const StillTimeline = memo(Timeline);

const STATUS = {
  ONLINE: { label: "Çevrimiçi", dot: "bg-success", ring: "ring-success" },
  IDLE: { label: "Boşta", dot: "bg-warning", ring: "ring-warning" },
  OFFLINE: { label: "Çevrimdışı", dot: "bg-muted-foreground/50", ring: "ring-muted-foreground/30" },
} as const;

function LiveBadge() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-destructive/12 px-2.5 py-1 font-mono text-[10px] font-bold tracking-[0.2em] text-destructive">
      <span className="relative flex size-2">
        <span className="absolute inset-0 animate-ping rounded-full bg-destructive/70" />
        <span className="relative size-2 rounded-full bg-destructive" />
      </span>
      CANLI
    </span>
  );
}

/** Bir odadaki kişi — odalar arasında uçarak geçer (layoutId). */
function RoomAvatar({ name, p }: { name: string; p: Presence }) {
  return (
    <motion.div
      layoutId={`room-${p.userId}`}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
      className="group relative"
      title={`${name} · ${p.detail}`}
    >
      {/* Hafifçe süzülür: CSS ile (ekran kartında oynar, işlemciyi yormaz) */}
      <div
        className="[--bob-scale:1] [--bob:-3px]"
        style={{ animation: `bob 2.4s ease-in-out ${(name.length % 5) * 0.3}s infinite backwards` }}
      >
        <Avatar
          name={name}
          size="md"
          className={cn(
            "ring-2 ring-offset-2 ring-offset-card",
            STATUS[p.status].ring,
            p.status === "IDLE" && "opacity-70",
          )}
        />
      </div>
      <FocusBadge userId={p.userId} className="-top-1.5 -right-1.5 bottom-auto" />
      <span className="pointer-events-none absolute -bottom-5 left-1/2 -translate-x-1/2 text-[10px] font-medium whitespace-nowrap text-muted-foreground">
        {firstName(name)}
      </span>
    </motion.div>
  );
}

/** Kişinin bugünkü planı — ince renkli şerit + şimdi işareti */
function DayStrip({ userId, data, now }: { userId: string; data: LiveData; now: string }) {
  const span = DAY_END - DAY_START;
  const nowPct = ((clockHours(now) - DAY_START) / span) * 100;
  return (
    <div className="relative h-2 overflow-hidden rounded-full bg-muted">
      {data.schedule
        .filter((b) => b.userId === userId)
        .map((b) => (
          <span
            key={b.id}
            className={cn(
              "absolute inset-y-0 rounded-full",
              KINDS[b.kind].dot,
              Date.parse(b.end) < Date.parse(now) && "opacity-45",
            )}
            style={{
              left: `${((clockHours(b.start) - DAY_START) / span) * 100}%`,
              width: `${((clockHours(b.end) - clockHours(b.start)) / span) * 100}%`,
            }}
          />
        ))}
      {nowPct > 0 && nowPct < 100 && (
        <span className="absolute inset-y-0 w-0.5 bg-foreground" style={{ left: `${nowPct}%` }} />
      )}
    </div>
  );
}

export function LiveView({ data }: { data: LiveData }) {
  const now = useNow(data.now, 10_000);
  // Çizelge kapalıysa (Ayarlar › Modüller) oraya giden bağlantılar yok
  const scheduleOn = useModule("cizelge");
  const modules = useModules();
  const rooms = ROOMS.filter((r) => !modules || pathOn(modules, r.href)).map((r) => r.screen);
  const { presence, events, paused, setPaused } = useLivePresence(data.presence, data.activity, data.viewer.id);
  const userOf = (id: string) => data.users.find((u) => u.id === id)!;
  const counts = {
    ONLINE: presence.filter((p) => p.status === "ONLINE").length,
    IDLE: presence.filter((p) => p.status === "IDLE").length,
    OFFLINE: presence.filter((p) => p.status === "OFFLINE").length,
  };
  const team = useMemo(() => data.users.filter((u) => data.team.includes(u.id)), [data.users, data.team]);
  // Sıra sabit: kartlar her durum değişiminde yer değiştirmesin (takılmanın ana nedenlerinden biriydi)
  const people = presence.filter((p) => p.userId !== data.viewer.id);
  const highlight = events[0];

  return (
    <div className="space-y-5 lg:space-y-6">
      {/* Araç satırı: canlı şerit · durum sayıları · duraklat */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="shadow-soft flex h-10 min-w-0 items-center gap-3 rounded-full border border-border bg-card pr-4 pl-1.5 lg:max-w-xl lg:flex-1">
          <LiveBadge />
          <div className="relative h-5 min-w-0 flex-1 overflow-hidden text-sm text-muted-foreground">
            <AnimatePresence mode="wait" initial={false}>
              {highlight && (
                <motion.p
                  key={highlight.id}
                  initial={{ y: 14, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -14, opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  className="absolute inset-0 truncate leading-5"
                >
                  <span className="font-medium text-foreground">{firstName(userOf(highlight.userId).name)}</span> şu an{" "}
                  {AT[highlight.screen]} · {highlight.detail}
                </motion.p>
              )}
            </AnimatePresence>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(Object.keys(counts) as (keyof typeof counts)[]).map((k) => (
            <span
              key={k}
              className="flex h-9 items-center gap-2 rounded-full border border-border bg-card px-3.5 text-sm"
            >
              <span className={cn("size-2 rounded-full", STATUS[k].dot)} />
              <motion.span
                key={counts[k]}
                initial={{ scale: 1.4 }}
                animate={{ scale: 1 }}
                className="font-mono font-semibold"
              >
                {counts[k]}
              </motion.span>
              <span className="text-muted-foreground">{STATUS[k].label}</span>
            </span>
          ))}
          <button
            onClick={() => setPaused(!paused)}
            className="flex h-9 items-center gap-2 rounded-full border border-border bg-card px-3.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            {paused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
            {paused ? "Devam" : "Duraklat"}
          </button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Ofis haritası */}
        <Card className="overflow-hidden lg:col-span-8">
          <CardHeader
            title="Ofis haritası"
            icon={Sparkles}
            action={<span className="text-xs text-muted-foreground">Herkes hangi ekranda?</span>}
          />
          <LayoutGroup>
            <div className="grid grid-cols-2 gap-2.5 p-4 pt-1 sm:grid-cols-3 lg:gap-3 lg:p-5 lg:pt-1 2xl:grid-cols-4">
              {rooms.map((r) => {
                const S = SCREENS[r];
                const here = presence.filter((p) => p.screen === r && p.status !== "OFFLINE");
                const fun = r === "mola";
                return (
                  <div
                    key={r}
                    className={cn(
                      "relative min-h-[8.5rem] overflow-hidden rounded-2xl border p-3 transition-colors duration-500",
                      here.length ? "border-border bg-muted/40" : "border-dashed border-border/80 bg-transparent",
                      fun && here.length && "border-primary/30",
                    )}
                    style={
                      fun && here.length
                        ? {
                            background:
                              "linear-gradient(140deg, color-mix(in srgb, var(--sunset-3) 22%, transparent), color-mix(in srgb, var(--sunset-1) 14%, transparent))",
                          }
                        : undefined
                    }
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          "grid size-7 place-items-center rounded-lg",
                          here.length ? "shadow-soft bg-card text-primary" : "text-muted-foreground",
                        )}
                      >
                        <S.icon className="size-3.5" />
                      </span>
                      <span className={cn("text-xs font-semibold", !here.length && "text-muted-foreground")}>
                        {S.label}
                      </span>
                      <span className="flex-1" />
                      {here.length > 0 && (
                        <span className="font-mono text-[11px] text-muted-foreground">{here.length}</span>
                      )}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-x-3 gap-y-6 pb-4">
                      {here.map((p) => (
                        <RoomAvatar key={p.userId} name={userOf(p.userId).name} p={p} />
                      ))}
                      {!here.length && <span className="text-xs text-muted-foreground/60">Boş</span>}
                    </div>
                    {fun && here.length > 0 && <span className="absolute right-2 bottom-1.5 text-lg">🎈</span>}
                    {r === "canli" && here.length > 0 && (
                      <Eye className="absolute right-2.5 bottom-2.5 size-4 text-muted-foreground/50" />
                    )}
                  </div>
                );
              })}
            </div>
          </LayoutGroup>
          {counts.OFFLINE > 0 && (
            <div className="flex flex-wrap items-center gap-3 border-t border-border px-5 py-3 text-xs text-muted-foreground">
              <span>Çevrimdışı</span>
              {presence
                .filter((p) => p.status === "OFFLINE")
                .map((p) => (
                  <span key={p.userId} className="flex items-center gap-1.5">
                    <Avatar name={userOf(p.userId).name} size="xs" className="opacity-60 grayscale" />
                    {firstName(userOf(p.userId).name)} ·{" "}
                    <span suppressHydrationWarning>{relativeTime(p.since, now)}</span>
                  </span>
                ))}
            </div>
          )}
        </Card>

        {/* Son hareketler */}
        <Card className="flex flex-col lg:col-span-4">
          <CardHeader title="Son hareketler" icon={Sparkles} />
          <ul className="relative h-[24rem] overflow-y-auto px-5 pb-4 lg:h-auto lg:min-h-0 lg:flex-1 lg:basis-0">
            <span className="absolute top-2 bottom-4 left-[2.15rem] w-px bg-border" />
            <AnimatePresence initial={false}>
              {events.slice(0, 14).map((e) => {
                const S = SCREENS[e.screen];
                return (
                  <motion.li
                    key={e.id}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, transition: { duration: 0 } }}
                    transition={{ duration: 0.3, ease: "easeOut" }}
                    className="relative flex gap-3 py-2.5"
                  >
                    <Avatar name={userOf(e.userId).name} size="sm" className="relative ring-4 ring-card" />
                    <div className="min-w-0 flex-1 text-sm leading-snug">
                      <p>
                        <span className="font-medium">{firstName(userOf(e.userId).name)}</span>{" "}
                        <span className="text-muted-foreground">{e.detail}</span>
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                        <S.icon className="size-3" />
                        {S.label} · <span suppressHydrationWarning>{relativeTime(e.at, now)}</span>
                      </p>
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        </Card>
      </div>

      {/* Kişiler */}
      <section>
        <h2 className="mb-3 font-display text-xl font-semibold tracking-tight">Ekip</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {people.map((p, i) => {
            const u = userOf(p.userId);
            const S = SCREENS[p.screen];
            const off = p.status === "OFFLINE";
            return (
              <motion.div
                key={p.userId}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
              >
                <Card className={cn("h-full p-4", off && "opacity-70")}>
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <Avatar name={u.name} size="lg" className={cn(off && "grayscale")} />
                      <span
                        className={cn(
                          "absolute right-0 bottom-0 size-3.5 rounded-full ring-[3px] ring-card",
                          STATUS[p.status].dot,
                        )}
                      />
                      <FocusBadge userId={u.id} size="md" className="-top-1 -right-1 bottom-auto" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <Link href={`/ekip/${u.id}`} className="block truncate font-medium hover:text-primary">
                        {u.name}
                      </Link>
                      <p className="truncate text-xs text-muted-foreground">{u.title}</p>
                    </div>
                    <FocusTag userId={u.id} className="shrink-0" />
                  </div>
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={p.screen + p.detail + p.status}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      className="mt-3.5 rounded-xl bg-muted/60 p-3"
                    >
                      {off ? (
                        <p className="text-sm text-muted-foreground">
                          Son görülme <span suppressHydrationWarning>{relativeTime(p.since, now)}</span>
                        </p>
                      ) : (
                        <>
                          <p className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                            <S.icon className="size-3.5" />
                            {AT[p.screen]}
                            <span
                              className="ml-auto font-mono font-normal text-muted-foreground"
                              suppressHydrationWarning
                            >
                              {formatDuration(Math.max(0, Date.parse(now) - Date.parse(p.since)))}
                            </span>
                          </p>
                          <p className="mt-1 truncate text-sm">{p.detail}</p>
                        </>
                      )}
                    </motion.div>
                  </AnimatePresence>
                  {team.some((t) => t.id === u.id) && (
                    <div className="mt-3.5">
                      <DayStrip userId={u.id} data={data} now={now} />
                    </div>
                  )}
                  <div className="mt-3.5 flex gap-2">
                    <Link
                      href={`/sohbet?k=dm-${u.id}`}
                      className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary/10 text-sm font-medium text-primary transition-colors hover:bg-primary/15"
                    >
                      <MessageCircle className="size-4" /> Mesaj
                    </Link>
                    {scheduleOn && (
                      <Link
                        href="/cizelge"
                        aria-label="Çizelge"
                        className="grid size-9 place-items-center rounded-xl border border-border text-muted-foreground transition-colors hover:text-foreground"
                      >
                        <CalendarRange className="size-4" />
                      </Link>
                    )}
                  </div>
                </Card>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Bugünün çizelgesi */}
      <section className="hidden lg:block">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold tracking-tight">Bugünün çizelgesi</h2>
          {scheduleOn && (
            <Link href="/cizelge" className="text-sm font-medium text-primary hover:underline">
              Çizelgeye git
            </Link>
          )}
        </div>
        <StillTimeline
          users={team}
          blocks={data.schedule}
          projects={data.projects}
          now={now}
          hourWidth={96}
          compact
          animateIn={false}
        />
      </section>
    </div>
  );
}
