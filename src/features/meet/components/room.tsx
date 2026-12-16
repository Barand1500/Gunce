"use client";

import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, Lock, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AvatarStack } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { getEngine } from "../engine";
import { useMeetStore, useStickyRoom } from "../store";
import { useIsDesktop } from "@/hooks/use-media";
import { AnnotateTools, ScreenStage, shareLabel } from "./annotate";
import { Controls } from "./controls";
import { InviteDialog } from "./invite-dialog";
import { Elapsed, QualityBars, Tile, useParticipantMedia } from "./parts";
import { lastPage } from "./meet-provider";
import { ReactionsLayer } from "./reactions";
import { SidePanel } from "./side-panel";

/** Toplantı odası — tema ne olursa olsun karanlık sinema sahnesi. */
export function Room() {
  const room = useStickyRoom();
  const joinedAt = useMeetStore((s) => s.joinedAt);
  const quality = useMeetStore((s) => s.quality);
  const demo = useMeetStore((s) => s.demo);
  const router = useRouter();
  const [invite, setInvite] = useState(false);

  // Klavye kısayolları: M mikrofon, V kamera, S paylaş, H el, Esc kapat
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, [contenteditable=true]") || e.metaKey || e.ctrlKey || e.altKey) return;
      const s = useMeetStore.getState();
      const eng = getEngine();
      const k = e.key.toLowerCase();
      if (k === "m") eng.setMic(!s.micOn);
      else if (k === "v") void eng.setCam(!s.camOn);
      else if (k === "s" && "getDisplayMedia" in (navigator.mediaDevices ?? {})) void (s.sharing ? eng.stopShare() : eng.startShare());
      else if (k === "h") eng.setHand(!s.hand);
      else if (k === "escape") useMeetStore.setState({ panel: null });
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Sayfa kapanırken odadan düzgünce çık
  useEffect(() => {
    const onUnload = () => {
      const s = useMeetStore.getState();
      if (!s.room || s.demo || !s.me) return;
      navigator.sendBeacon?.("/api/meet", new Blob([JSON.stringify({ sid: s.sid, me: s.me.userId, name: s.me.name, msg: { type: "leave" } })], { type: "application/json" }));
    };
    window.addEventListener("pagehide", onUnload);
    return () => window.removeEventListener("pagehide", onUnload);
  }, []);

  const minimize = () => router.push(lastPage.href);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex flex-col overflow-hidden text-[var(--meet-ink)]"
      style={{ background: "radial-gradient(90% 60% at 15% 110%, color-mix(in srgb, var(--meet-glow-1) 30%, transparent), transparent 60%), radial-gradient(70% 50% at 95% -10%, color-mix(in srgb, var(--meet-glow-2) 35%, transparent), transparent 60%), linear-gradient(180deg, var(--meet-bg-2), var(--meet-bg-1))" }}
      data-meet-room={room.id}
    >
      {/* Ufukta peribacası silüeti */}
      <svg viewBox="0 0 1440 120" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-0 h-24 w-full opacity-[0.22]" aria-hidden>
        <path d="M0 120V92c60-4 90-30 120-30s40 24 70 24 50-46 80-46 40 40 70 40 60-12 90-12 40-30 66-30 46 34 80 34 70-20 110-20 30-40 60-40 50 44 90 44 80-8 120-8 40-28 70-28 50 30 90 30 70-16 100-16 40-24 70-24 60 34 94 34 46-10 90-10V120z" fill="#000" />
      </svg>

      {/* Üst çubuk */}
      <header className="relative z-20 flex shrink-0 items-center gap-2 px-3 pt-[max(env(safe-area-inset-top),0.75rem)] pb-2 sm:gap-3 sm:px-5">
        <button onClick={minimize} title="Küçült — toplantı köşede sürer" aria-label="Küçült" className="grid size-10 shrink-0 place-items-center rounded-full bg-white/8 transition-colors hover:bg-white/15">
          <ChevronDown className="size-5" />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h2 className="truncate font-display text-base font-semibold tracking-tight sm:text-lg">{room.title}</h2>
            {room.locked && <Lock className="size-3.5 shrink-0 text-[var(--meet-muted)]" aria-label="Kilitli" />}
            {demo && <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-[var(--meet-muted)] uppercase">Gösterim</span>}
          </div>
          <div className="flex items-center gap-2 text-xs text-[var(--meet-muted)]">
            <Elapsed since={joinedAt} />
            <span>·</span>
            <span>{room.participants.length} kişi</span>
            {!demo && (
              <>
                <span>·</span>
                <QualityBars q={quality} />
              </>
            )}
          </div>
        </div>
        <AnimatePresence>
          {room.recording && (
            <motion.span
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              className="flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-[var(--meet-danger)]/20 px-3 text-xs font-semibold text-[#ff9b9b] ring-1 ring-[var(--meet-danger)]/40"
            >
              <span className="size-2 animate-pulse rounded-full bg-[var(--meet-danger)]" /> Kayıt
            </motion.span>
          )}
        </AnimatePresence>
        <div className="hidden sm:block">
          <AvatarStack names={room.participants.map((p) => p.name)} max={4} size="sm" />
        </div>
        <button
          onClick={() => setInvite(true)}
          className="flex h-10 shrink-0 items-center gap-2 rounded-full bg-[var(--meet-ink)] px-3.5 text-sm font-semibold text-[#1b1310] transition-transform hover:scale-[1.03] active:scale-95 sm:px-4"
        >
          <UserPlus className="size-4" />
          <span className="hidden sm:inline">Davet et</span>
        </button>
      </header>

      {/* Sahne + yan panel */}
      <div className="relative z-10 flex min-h-0 flex-1 gap-3 px-2 pb-[calc(max(env(safe-area-inset-bottom),0.75rem)+5rem)] sm:px-4 lg:px-5">
        <main className="relative min-w-0 flex-1">
          <Stage />
        </main>
        <SidePanel />
      </div>

      <ReactionsLayer />
      <Controls />
      <InviteDialog open={invite} onClose={() => setInvite(false)} />
    </motion.div>
  );
}

function Stage() {
  const room = useStickyRoom();
  const mySid = useMeetStore((s) => s.sid);
  const sharer = room.participants.find((p) => p.sharing);
  const { screen } = useParticipantMedia(sharer ?? room.participants[0]);
  const desktop = useIsDesktop();
  const n = room.participants.length;

  if (sharer && screen && !desktop) {
    // Telefon: etiket ve çizim araçları karenin üstünde bir satırda, ekran genişliği doldurur,
    // kalan yerde kişiler iki sütun (paylaşılan ekranın başlığı örtülmez, boşluk kalmaz)
    const first = sharer.name.split(" ")[0];
    return (
      <div className="flex size-full flex-col gap-2">
        <div className="flex shrink-0 items-center justify-between gap-2">
          <span className="truncate rounded-full bg-black/45 px-3 py-1.5 text-xs font-medium backdrop-blur">
            {shareLabel(first, sharer.sid === mySid)}
          </span>
          <AnnotateTools />
        </div>
        <div className="shrink-0">
          <ScreenStage stream={screen} sharerName={first} self={sharer.sid === mySid} fill="width" label={false} />
        </div>
        <div className="grid min-h-0 flex-1 auto-rows-[minmax(7.5rem,1fr)] grid-cols-2 gap-2 overflow-y-auto [scrollbar-width:none]">
          <AnimatePresence>
            {room.participants.map((p) => (
              <Tile key={p.sid} p={p} hostSid={room.hostSid} compact />
            ))}
          </AnimatePresence>
        </div>
      </div>
    );
  }

  if (sharer && screen) {
    return (
      <div className="flex size-full flex-col gap-3">
        <div className="relative min-h-0 flex-1">
          <ScreenStage stream={screen} sharerName={sharer.name.split(" ")[0]} self={sharer.sid === mySid} />
          <div className="absolute top-3 right-3 z-20">
            <AnnotateTools />
          </div>
        </div>
        <div className="flex h-24 shrink-0 gap-2 overflow-x-auto [scrollbar-width:none] sm:h-28">
          <AnimatePresence>
            {room.participants.map((p) => (
              <Tile key={p.sid} p={p} hostSid={room.hostSid} compact className="aspect-video h-full shrink-0" />
            ))}
          </AnimatePresence>
        </div>
      </div>
    );
  }

  // Izgara: kişi sayısına göre sütun
  const colsDesktop = n <= 1 ? 1 : n <= 4 ? 2 : n <= 9 ? 3 : 4;
  const colsMobile = n <= 2 ? 1 : 2;
  const rowsMobile = Math.ceil(n / colsMobile);
  return (
    <>
      <div
        className={cn("hidden size-full gap-3 lg:grid", n === 1 && "mx-auto max-w-4xl")}
        style={{ gridTemplateColumns: `repeat(${colsDesktop}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${Math.ceil(n / colsDesktop)}, minmax(0, 1fr))` }}
      >
        <AnimatePresence>
          {room.participants.map((p) => (
            <Tile key={p.sid} p={p} hostSid={room.hostSid} />
          ))}
        </AnimatePresence>
      </div>
      <div
        className="grid size-full gap-2 overflow-y-auto lg:hidden"
        style={{
          gridTemplateColumns: `repeat(${colsMobile}, minmax(0, 1fr))`,
          ...(n <= 6 ? { gridTemplateRows: `repeat(${rowsMobile}, minmax(0, 1fr))` } : { gridAutoRows: "minmax(150px, auto)" }),
        }}
      >
        <AnimatePresence>
          {room.participants.map((p) => (
            <Tile key={p.sid} p={p} hostSid={room.hostSid} compact={n > 2} />
          ))}
        </AnimatePresence>
      </div>
    </>
  );
}
