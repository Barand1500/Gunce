"use client";

import { AnimatePresence, motion } from "motion/react";
import {
  Check,
  Circle,
  Crown,
  Ellipsis,
  Hand,
  Lock,
  LockOpen,
  MessageSquare,
  Mic,
  MicOff,
  MonitorOff,
  MonitorUp,
  PhoneOff,
  Settings2,
  Smile,
  Square,
  Users,
  Video,
  VideoOff,
  VolumeX,
  XCircle,
} from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { getEngine } from "../engine";
import { REACTIONS } from "../protocol";
import { useIsHost, useMeetStore } from "../store";
import { MenuItem } from "./side-panel";

const noop = () => () => {};
/** Ekran paylaşımı bu cihazda var mı (mobil tarayıcıların çoğunda yok) */
export function useCanShare() {
  return useSyncExternalStore(
    noop,
    () => !!navigator.mediaDevices?.getDisplayMedia && !/Android|iPhone|iPad/i.test(navigator.userAgent),
    () => false,
  );
}

type Pop = "react" | "host" | "leave" | "devices" | "more" | null;

export function Controls() {
  const micOn = useMeetStore((s) => s.micOn);
  const camOn = useMeetStore((s) => s.camOn);
  const sharing = useMeetStore((s) => s.sharing);
  const hand = useMeetStore((s) => s.hand);
  const panel = useMeetStore((s) => s.panel);
  const unread = useMeetStore((s) => s.chatUnread);
  const count = useMeetStore((s) => s.room?.participants.length ?? 0);
  const someoneElseSharing = useMeetStore((s) => !!s.room?.participants.some((p) => p.sharing && p.sid !== s.sid));
  const isHost = useIsHost();
  const canShare = useCanShare();
  const [pop, setPop] = useState<Pop>(null);
  const ref = useRef<HTMLDivElement>(null);
  const e = getEngine();

  useEffect(() => {
    if (!pop) return;
    const onDown = (ev: PointerEvent) => !ref.current?.contains(ev.target as Node) && setPop(null);
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [pop]);

  const toggle = (p: Pop) => setPop((cur) => (cur === p ? null : p));
  // Yan panel açılırken açık menü (ör. tepki şeridi) kapanır: sohbetin yazma alanını örtmesin
  const togglePanel = (p: "people" | "chat") => {
    setPop(null);
    useMeetStore.setState((s) => ({ panel: s.panel === p ? null : p, ...(p === "chat" && { chatUnread: 0 }) }));
  };

  return (
    <div ref={ref} className="pointer-events-none absolute inset-x-0 bottom-0 z-40 flex justify-center px-2 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
      <motion.div
        initial={{ y: 30, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 300, damping: 28, delay: 0.1 }}
        className="pointer-events-auto relative flex max-w-full items-center gap-1 overflow-x-auto rounded-[1.6rem] bg-black/55 p-1.5 shadow-[0_20px_60px_-15px_rgb(0_0_0/0.8)] ring-1 ring-[var(--meet-line)] backdrop-blur-xl [scrollbar-width:none] sm:gap-1.5 sm:p-2"
      >
        <Btn label={micOn ? "Sessize al" : "Sesi aç"} kbd="M" danger={!micOn} onClick={() => e.setMic(!micOn)}>
          {micOn ? <Mic /> : <MicOff />}
        </Btn>
        <Btn label={camOn ? "Kamerayı kapat" : "Kamerayı aç"} kbd="V" danger={!camOn} onClick={() => void e.setCam(!camOn)}>
          {camOn ? <Video /> : <VideoOff />}
        </Btn>
        {canShare && (
          <Btn
            label={sharing ? "Paylaşımı durdur" : someoneElseSharing ? "Biri paylaşıyor" : "Ekranı paylaş"}
            kbd="S"
            active={sharing}
            onClick={() => (sharing ? void e.stopShare() : void e.startShare())}
          >
            {sharing ? <MonitorOff /> : <MonitorUp />}
          </Btn>
        )}
        <Btn label="Tepki" active={pop === "react"} onClick={() => toggle("react")}>
          <Smile />
        </Btn>
        <Btn label={hand ? "Eli indir" : "El kaldır"} kbd="H" active={hand} onClick={() => e.setHand(!hand)} className="max-sm:hidden">
          <Hand />
        </Btn>
        <span className="mx-0.5 h-8 w-px shrink-0 bg-white/10" />
        <Btn label="Sohbet" light={panel === "chat"} badge={panel !== "chat" ? unread : 0} onClick={() => togglePanel("chat")}>
          <MessageSquare />
        </Btn>
        <Btn label="Katılımcılar" light={panel === "people"} badge={count} soft onClick={() => togglePanel("people")} className="max-sm:hidden">
          <Users />
        </Btn>
        <Btn label="Aygıtlar" active={pop === "devices"} onClick={() => toggle("devices")} className="max-sm:hidden">
          <Settings2 />
        </Btn>
        {/* Dar ekranda: el kaldır, katılımcılar ve aygıtlar tek menüde */}
        <Btn label="Daha fazla" active={pop === "more" || hand} onClick={() => toggle("more")} className="sm:hidden">
          <Ellipsis />
        </Btn>
        {isHost && (
          <Btn label="Yönetim" active={pop === "host"} onClick={() => toggle("host")} className="max-sm:hidden">
            <Crown />
          </Btn>
        )}
        <button
          onClick={() => (isHost ? toggle("leave") : void e.leave())}
          aria-label="Ayrıl"
          className="ml-1 flex h-11 shrink-0 items-center gap-2 rounded-2xl bg-[var(--meet-danger)] px-3.5 sm:h-12 sm:px-4 text-sm font-semibold text-white shadow-[0_8px_24px_-8px_var(--meet-danger)] transition-transform hover:brightness-110 active:scale-95"
        >
          <PhoneOff className="size-5" />
          <span className="hidden sm:inline">Ayrıl</span>
        </button>
      </motion.div>

      {/* Açılır menüler */}
      <AnimatePresence>
        {pop && (
          <motion.div
            key={pop}
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 460, damping: 32 }}
            className="pointer-events-auto absolute bottom-[calc(100%-0.25rem)] z-50 mb-[max(env(safe-area-inset-bottom),0.75rem)] rounded-[1.4rem] bg-[#21170f]/95 p-1.5 text-[var(--meet-ink)] shadow-2xl ring-1 ring-[var(--meet-line)] backdrop-blur-xl"
          >
            {pop === "react" && <ReactionPicker onPick={() => setPop(null)} />}
            {pop === "host" && <HostMenu close={() => setPop(null)} />}
            {pop === "leave" && <LeaveMenu close={() => setPop(null)} />}
            {pop === "devices" && <DeviceMenu />}
            {pop === "more" && (
              <div className="w-60 text-sm">
                <MenuItem icon={Hand} label={hand ? "Eli indir" : "El kaldır"} hint={hand ? "Kalkık" : undefined} onClick={() => (e.setHand(!hand), setPop(null))} />
                <MenuItem icon={Users} label="Katılımcılar" hint={String(count)} onClick={() => (togglePanel("people"), setPop(null))} />
                <MenuItem icon={Settings2} label="Aygıtlar" onClick={() => setPop("devices")} />
                {isHost && <MenuItem icon={Crown} label="Yönetim" hint="Sessize al, kilitle, kayıt" onClick={() => setPop("host")} />}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Btn({
  label,
  kbd,
  children,
  onClick,
  danger,
  active,
  light,
  badge = 0,
  soft,
  className,
}: {
  label: string;
  kbd?: string;
  children: React.ReactNode;
  onClick: () => void;
  danger?: boolean;
  active?: boolean;
  light?: boolean;
  badge?: number;
  soft?: boolean;
  className?: string;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      aria-pressed={active || light || undefined}
      title={kbd ? `${label} (${kbd})` : label}
      className={cn(
        "group relative grid size-11 shrink-0 place-items-center rounded-2xl transition-all active:scale-90 sm:size-12 [&_svg]:size-5",
        danger
          ? "bg-[var(--meet-danger)]/90 text-white hover:bg-[var(--meet-danger)]"
          : active
            ? "bg-[var(--meet-speak)] text-[#2a1408]"
            : light
              ? "bg-[var(--meet-ink)] text-[#1b1310]"
              : "bg-white/8 text-[var(--meet-ink)] hover:bg-white/15",
        className,
      )}
    >
      {children}
      {badge > 0 && (
        <span
          className={cn(
            "absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full px-1 font-mono text-[10px] font-bold ring-2 ring-black/60",
            soft ? "bg-white/90 text-black" : "bg-[var(--meet-danger)] text-white",
          )}
        >
          {badge}
        </span>
      )}
      {/* İpucu */}
      <span className="pointer-events-none absolute -top-9 left-1/2 hidden -translate-x-1/2 rounded-lg bg-black/80 px-2 py-1 text-[11px] font-medium whitespace-nowrap text-white opacity-0 transition-opacity group-hover:opacity-100 lg:block">
        {label}
        {kbd && <kbd className="ml-1.5 rounded bg-white/15 px-1 font-mono text-[10px]">{kbd}</kbd>}
      </span>
    </button>
  );
}

function ReactionPicker({ onPick }: { onPick: () => void }) {
  return (
    <div className="flex gap-0.5">
      {REACTIONS.map((r) => (
        <button
          key={r}
          onClick={() => {
            getEngine().react(r);
            onPick();
          }}
          className="grid size-11 place-items-center rounded-xl text-2xl transition-transform hover:scale-125 hover:bg-white/10 active:scale-95"
          aria-label={`Tepki ${r}`}
        >
          {r}
        </button>
      ))}
    </div>
  );
}

function HostMenu({ close }: { close: () => void }) {
  const room = useMeetStore((s) => s.room);
  const recording = useMeetStore((s) => s.recording);
  const e = getEngine();
  if (!room) return null;
  return (
    <div className="w-64 text-sm">
      <p className="px-3 pt-1.5 pb-1 text-[11px] font-medium tracking-wide text-[var(--meet-muted)] uppercase">Yönetici</p>
      <MenuItem
        icon={VolumeX}
        label="Herkesi sessize al"
        onClick={() => {
          void e.host("muteAll");
          close();
        }}
      />
      <MenuItem icon={room.locked ? LockOpen : Lock} label={room.locked ? "Oda kilidini aç" : "Odayı kilitle"} hint={room.locked ? "Kilitli" : undefined} onClick={() => void e.host(room.locked ? "unlock" : "lock")} />
      <MenuItem
        icon={MonitorUp}
        label={room.allowShare ? "Paylaşımı yalnız bana aç" : "Herkes paylaşabilsin"}
        hint={room.allowShare ? "Herkes" : "Yalnız ben"}
        onClick={() => void e.host(room.allowShare ? "denyShare" : "allowShare")}
      />
      <MenuItem
        icon={recording ? Square : Circle}
        label={recording ? "Kaydı durdur ve indir" : "Kaydı başlat"}
        danger={!recording}
        onClick={() => {
          if (recording) e.stopRecording();
          else void e.startRecording();
          close();
        }}
      />
      <div className="my-1 h-px bg-white/10" />
      <MenuItem
        icon={XCircle}
        label="Herkes için bitir"
        danger
        onClick={() => {
          void e.endForAll();
          close();
        }}
      />
    </div>
  );
}

function LeaveMenu({ close }: { close: () => void }) {
  const e = getEngine();
  return (
    <div className="w-64 space-y-1 p-1 text-sm">
      <p className="px-2 pt-1 pb-1.5 text-xs text-[var(--meet-muted)]">Yöneticisin. Ayrılırsan yönetim en eski katılımcıya geçer.</p>
      <button
        onClick={() => {
          void e.leave();
          close();
        }}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-white/10 font-medium hover:bg-white/15"
      >
        <PhoneOff className="size-4" /> Toplantıdan ayrıl
      </button>
      <button
        onClick={() => {
          void e.endForAll();
          close();
        }}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--meet-danger)] font-semibold text-white hover:brightness-110"
      >
        <XCircle className="size-4" /> Herkes için bitir
      </button>
    </div>
  );
}

export function DeviceMenu({ light }: { light?: boolean }) {
  const devices = useMeetStore((s) => s.devices);
  const ids = useMeetStore((s) => s.deviceIds);
  const localMic = useMeetStore((s) => s.localMic);
  const localCam = useMeetStore((s) => s.localCam);
  const e = getEngine();
  const current = (kind: "mic" | "cam" | "speaker") =>
    ids[kind] ??
    (kind === "mic" ? localMic?.getAudioTracks()[0]?.getSettings().deviceId : kind === "cam" ? localCam?.getVideoTracks()[0]?.getSettings().deviceId : undefined) ??
    "default";
  const rows: { kind: "mic" | "cam" | "speaker"; label: string; list: MediaDeviceInfo[] }[] = [
    { kind: "mic", label: "Mikrofon", list: devices.mics },
    { kind: "cam", label: "Kamera", list: devices.cams },
    { kind: "speaker", label: "Hoparlör", list: devices.speakers },
  ];
  const nameOf = (d: MediaDeviceInfo, i: number, label: string) => d.label || `${label} ${i + 1}`;

  if (light) {
    return (
      <div className="grid gap-3 sm:grid-cols-3">
        {rows.map((r) => (
          <div key={r.kind}>
            <span className="mb-1 block text-[11px] font-medium text-muted-foreground">{r.label}</span>
            {r.list.length ? (
              <Select
                value={current(r.kind)}
                onChange={(v) => void e.selectDevice(r.kind, v)}
                options={r.list.map((d, i) => ({ value: d.deviceId || `d${i}`, label: nameOf(d, i, r.label) }))}
              />
            ) : (
              <p className="flex h-11 items-center rounded-xl border border-dashed border-border px-3 text-xs text-muted-foreground">
                {r.kind === "speaker" ? "Varsayılan" : "Önce aygıtı dene"}
              </p>
            )}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="max-h-[55dvh] w-72 overflow-y-auto p-1 text-sm">
      {rows.map((r) => (
        <div key={r.kind} className="mb-1.5 last:mb-0">
          <p className="px-2.5 pt-1.5 pb-1 text-[11px] font-medium tracking-wide text-[var(--meet-muted)] uppercase">{r.label}</p>
          {!r.list.length && <p className="px-2.5 py-1.5 text-xs text-[var(--meet-muted)]">{r.kind === "speaker" ? "Sistem varsayılanı" : "Aygıt bulunamadı"}</p>}
          {r.list.map((d, i) => {
            const on = current(r.kind) === d.deviceId;
            return (
              <button
                key={d.deviceId || i}
                onClick={() => void e.selectDevice(r.kind, d.deviceId)}
                className={cn("flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-white/8", on && "text-[var(--meet-speak)]")}
              >
                <span className="grid size-4 shrink-0 place-items-center">{on && <Check className="size-4" />}</span>
                <span className="truncate">{nameOf(d, i, r.label)}</span>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
