"use client";

import { AnimatePresence, motion } from "motion/react";
import { Headphones, Maximize2, Mic, MicOff, PhoneOff, Video } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useShell } from "@/components/shell/shell-context";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { useFocused } from "@/features/focus/components";
import { useWorkspace } from "@/stores/workspace";
import { getEngine } from "../engine";
import { resolveIdentity, sessionSid } from "../identity";
import { useLevels, useMeetStore, useStickyRoom } from "../store";
import { Elapsed, StreamVideo, Tile, useParticipantMedia } from "./parts";

/**
 * Kabuk seviyesinde toplantı: bağlantıyı açar, gelen çağrıyı gösterir ve
 * toplantı sürerken başka sayfadaysan köşede küçük pencereyi tutar.
 */
/** Toplantı dışında en son açılan sayfa (Küçült buraya döner) */
export const lastPage = { href: "/panel" };

export function MeetProvider() {
  const { viewer, users } = useShell();
  // Kimlik sıfırlanırsa (ör. geliştirmede modül yeniden yüklenince) bağlantı kendiliğinden yeniden kurulur
  const hasMe = useMeetStore((s) => !!s.me);

  useEffect(() => {
    const list = users.map((u) => ({ id: u.id, name: u.name }));
    const me = resolveIdentity({ id: viewer.id, name: viewer.name }, list);
    getEngine().connect({ userId: me.id, name: me.name }, sessionSid(), list);
  }, [viewer.id, viewer.name, users, hasMe]);

  // Küçült düğmesi en son bakılan sayfaya dönsün
  const pathname = usePathname();
  useEffect(() => {
    if (pathname !== "/toplanti") lastPage.href = pathname;
  }, [pathname]);

  return (
    <>
      <IncomingCall />
      <MiniWindow />
    </>
  );
}

/* ───────── Gelen çağrı ───────── */

function IncomingCall() {
  const incoming = useMeetStore((s) => s.incoming);
  const router = useRouter();
  // Odak modunda zil çalmaz; kart sessizce belirir
  const focused = useFocused();
  const quiet = useRef(focused);
  useEffect(() => {
    quiet.current = focused;
  }, [focused]);

  // Zil sesi (Web Audio, dosya yok) + 30 sn sonra cevapsız
  useEffect(() => {
    if (!incoming) return;
    let ctx: AudioContext | null = null;
    try {
      ctx = new AudioContext();
    } catch {}
    const ring = () => {
      if (!ctx || ctx.state === "closed") return;
      const t = ctx.currentTime;
      [0, 0.18].forEach((d, i) => {
        const o = ctx!.createOscillator();
        const g = ctx!.createGain();
        o.type = "sine";
        o.frequency.value = i ? 660 : 880;
        g.gain.setValueAtTime(0, t + d);
        g.gain.linearRampToValueAtTime(0.07, t + d + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.32);
        o.connect(g).connect(ctx!.destination);
        o.start(t + d);
        o.stop(t + d + 0.35);
      });
    };
    const tryRing = () => !quiet.current && ring();
    tryRing();
    const id = setInterval(tryRing, 2200);
    const roomId = incoming.roomId;
    const timeout = setTimeout(() => {
      getEngine().decline(roomId, true);
    }, 30_000);
    return () => {
      clearInterval(id);
      clearTimeout(timeout);
      void ctx?.close().catch(() => {});
    };
  }, [incoming]);

  const accept = async () => {
    if (!incoming) return;
    const id = incoming.roomId;
    useMeetStore.setState({ incoming: null });
    router.push(`/toplanti?oda=${id}`);
    await getEngine().join(id);
  };

  return (
    <AnimatePresence>
      {incoming && (
        <motion.div
          role="alertdialog"
          aria-label="Gelen toplantı çağrısı"
          initial={{ opacity: 0, y: -24, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -16, scale: 0.97 }}
          transition={{ type: "spring", stiffness: 380, damping: 28 }}
          className="fixed inset-x-3 top-[max(env(safe-area-inset-top),0.75rem)] z-[85] overflow-hidden rounded-[1.75rem] p-4 text-[var(--meet-ink)] shadow-[0_30px_80px_-20px_rgb(0_0_0/0.6)] ring-1 ring-white/10 sm:inset-x-auto sm:right-5 sm:w-[23rem]"
          style={{ background: "radial-gradient(90% 120% at 0% 0%, color-mix(in srgb, var(--meet-glow-1) 45%, transparent), transparent 60%), linear-gradient(140deg, var(--meet-bg-2), var(--meet-bg-1))" }}
        >
          <div className="flex items-center gap-3.5">
            <div className="relative shrink-0">
              {!focused && [0, 1].map((i) => (
                <motion.span
                  key={i}
                  className="absolute inset-0 rounded-full bg-[var(--meet-speak)]"
                  animate={{ scale: [1, 1.7], opacity: [0.45, 0] }}
                  transition={{ duration: 1.6, repeat: Infinity, delay: i * 0.8, ease: "easeOut" }}
                />
              ))}
              <Avatar name={incoming.from.name} size="lg" className="relative ring-2 ring-white/20" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 text-xs font-medium tracking-wide text-[var(--meet-muted)] uppercase">
                {incoming.huddle ? "Sesli arama" : "Toplantı çağrısı"}
                {focused && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-1.5 py-0.5 text-[10px] normal-case">
                    <Headphones className="size-3" /> sessiz · odaktasın
                  </span>
                )}
              </p>
              <p className="mt-0.5 text-sm leading-snug">
                <span className="font-semibold">{incoming.from.name.split(" ")[0]}</span> seni <span className="font-semibold">“{incoming.title}”</span> {incoming.huddle ? "görüşmesine" : "toplantısına"} çağırıyor
              </p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              onClick={() => getEngine().decline(incoming.roomId)}
              className="flex h-11 items-center justify-center gap-2 rounded-2xl bg-white/10 text-sm font-semibold transition-colors hover:bg-[var(--meet-danger)]"
            >
              <PhoneOff className="size-4" /> Reddet
            </button>
            <button
              onClick={() => void accept()}
              className="relative flex h-11 items-center justify-center gap-2 rounded-2xl bg-success text-sm font-semibold text-white shadow-[0_10px_24px_-8px_var(--success)]"
            >
              {/* Düğme sabit kalır (tıklaması kolay), yalnız çevresindeki hale nabız gibi atar */}
              <motion.span
                aria-hidden
                className="pointer-events-none absolute -inset-0.5 rounded-[1.1rem] ring-2 ring-success"
                animate={{ opacity: [0.7, 0], scale: [1, 1.08] }}
                transition={{ duration: 1.2, repeat: Infinity, ease: "easeOut" }}
              />
              {incoming.huddle ? <Headphones className="size-4" /> : <Video className="size-4" />} Katıl
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ───────── Küçük pencere (toplantı sürerken başka sayfada) ───────── */

function MiniWindow() {
  const room = useMeetStore((s) => s.room);
  const pathname = usePathname();
  const show = !!room && pathname !== "/toplanti";
  const constraints = useRef<HTMLDivElement>(null);

  return (
    <>
      <div ref={constraints} className="pointer-events-none fixed inset-3 z-[44] lg:inset-5" />
      <AnimatePresence>{show && <MiniCard constraints={constraints} />}</AnimatePresence>
    </>
  );
}

function MiniCard({ constraints }: { constraints: React.RefObject<HTMLDivElement | null> }) {
  const room = useStickyRoom();
  const joinedAt = useMeetStore((s) => s.joinedAt);
  const micOn = useMeetStore((s) => s.micOn);
  const sid = useMeetStore((s) => s.sid);
  // En çok konuşan (ya da paylaşan) kişi
  const loudest = useLevels((s) => {
    let best: string | null = null;
    let max = 0.12;
    for (const [k, v] of Object.entries(s.levels)) {
      if (v > max && k !== sid) {
        max = v;
        best = k;
      }
    }
    return best;
  });
  const sharer = room.participants.find((p) => p.sharing);
  const focus = sharer ?? room.participants.find((p) => p.sid === loudest) ?? room.participants.find((p) => p.sid !== sid) ?? room.participants[0];
  const { screen } = useParticipantMedia(focus);
  const e = getEngine();

  return (
    <motion.div
      drag
      dragConstraints={constraints}
      dragMomentum={false}
      dragElastic={0.1}
      initial={{ opacity: 0, scale: 0.85, y: 20 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.85, y: 20 }}
      transition={{ type: "spring", stiffness: 380, damping: 30 }}
      className="fixed right-4 bottom-[calc(max(env(safe-area-inset-bottom),0.75rem)+6rem)] z-[45] w-64 cursor-grab touch-none overflow-hidden rounded-[1.4rem] bg-[var(--meet-bg-1)] text-[var(--meet-ink)] shadow-[0_24px_60px_-16px_rgb(0_0_0/0.65)] ring-1 ring-white/10 active:cursor-grabbing sm:w-72 lg:right-6 lg:bottom-6"
      data-meet-mini
    >
      <div className="relative aspect-video">
        {sharer && screen ? (
          <div className="size-full bg-black">
            <StreamVideo stream={screen} fit="contain" />
          </div>
        ) : (
          <Tile p={focus} hostSid={room.hostSid} compact className="size-full rounded-none ring-0" />
        )}
        {room.recording && (
          <span className="absolute top-2 right-2 flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold text-[#ff9b9b]">
            <span className="size-1.5 animate-pulse rounded-full bg-[var(--meet-danger)]" /> Kayıt
          </span>
        )}
      </div>
      <div className="flex items-center gap-1.5 p-2">
        <div className="min-w-0 flex-1 pl-1">
          <p className="truncate text-xs font-semibold">{room.title}</p>
          <p className="text-[11px] text-[var(--meet-muted)]">
            <Elapsed since={joinedAt} /> · {room.participants.length} kişi
          </p>
        </div>
        <button
          onPointerDown={(ev) => ev.stopPropagation()}
          onClick={() => e.setMic(!micOn)}
          aria-label={micOn ? "Sessize al" : "Sesi aç"}
          className={cn("grid size-9 place-items-center rounded-xl", micOn ? "bg-white/10 hover:bg-white/20" : "bg-[var(--meet-danger)]")}
        >
          {micOn ? <Mic className="size-4" /> : <MicOff className="size-4" />}
        </button>
        <Link
          href="/toplanti"
          onPointerDown={(ev) => ev.stopPropagation()}
          aria-label="Odaya dön"
          title="Odaya dön"
          className="grid size-9 place-items-center rounded-xl bg-white/10 hover:bg-white/20"
        >
          <Maximize2 className="size-4" />
        </Link>
        <button
          onPointerDown={(ev) => ev.stopPropagation()}
          onClick={() => {
            void e.leave();
            useWorkspace.getState().toast("Toplantıdan ayrıldın · özeti Toplantı sayfasında", "info");
          }}
          aria-label="Ayrıl"
          className="grid size-9 place-items-center rounded-xl bg-[var(--meet-danger)] text-white hover:brightness-110"
        >
          <PhoneOff className="size-4" />
        </button>
      </div>
    </motion.div>
  );
}
