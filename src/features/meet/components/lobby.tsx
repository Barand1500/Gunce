"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronDown, Clock, FlaskConical, Headphones, Loader2, Lock, Mic, MicOff, RotateCw, Settings2, Video, VideoOff, Wand2, X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useShell } from "@/components/shell/shell-context";
import { Avatar, AvatarStack } from "@/components/ui/avatar";
import { formatDuration } from "@/lib/format";
import { cn } from "@/lib/utils";
import { getEngine } from "../engine";
import { switchIdentity } from "../identity";
import { useMeetStore, type Summary } from "../store";
import { DeviceMenu } from "./controls";
import { Elapsed, MicMeter, StreamVideo, useLevel } from "./parts";

const STAGE_BG =
  "radial-gradient(70% 80% at 15% 115%, color-mix(in srgb, var(--meet-glow-1) 45%, transparent), transparent 60%), radial-gradient(55% 60% at 100% -10%, color-mix(in srgb, var(--meet-glow-2) 50%, transparent), transparent 60%), linear-gradient(180deg, var(--meet-bg-2), var(--meet-bg-1))";

export function Lobby() {
  const { users } = useShell();
  const me = useMeetStore((s) => s.me);
  const rooms = useMeetStore((s) => s.rooms);
  const summary = useMeetStore((s) => s.summary);
  const joining = useMeetStore((s) => s.joining);
  const error = useMeetStore((s) => s.error);
  const connected = useMeetStore((s) => s.connected);
  const target = useSearchParams().get("oda");
  const [title, setTitle] = useState("");
  const [invite, setInvite] = useState<string[]>([]);
  const [slow, setSlow] = useState(false);
  const e = getEngine();

  // Lobiden çıkınca (odaya girmediysek) mikrofon/kamerayı bırak
  useEffect(() => () => getEngine().stopPreview(), []);

  // Bağlantı 5 sn'de kurulmazsa yardım göster
  useEffect(() => {
    if (connected) return;
    const t = setTimeout(() => setSlow(true), 5000);
    return () => clearTimeout(t);
  }, [connected]);
  const showSlow = slow && !connected;

  const targetRoom = target ? rooms.find((r) => r.id === target) : undefined;
  const others = users.filter((u) => u.id !== me?.userId);
  const busy = joining || !connected;

  const start = () => {
    if (busy) return;
    void e.create(title.trim() || "Hızlı toplantı", invite);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <AnimatePresence>{summary && <SummaryCard summary={summary} />}</AnimatePresence>

      {target && !targetRoom && (
        <p className="rounded-2xl border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
          Bu toplantı bitmiş ya da henüz başlamamış. Aşağıdan yeni bir toplantı başlatabilirsin.
        </p>
      )}

      {/* Şu an süren toplantılar — yalnızca varsa */}
      <AnimatePresence initial={false}>
        {rooms.length > 0 && (
          <motion.section
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {rooms.map((r) => {
                const locked = r.locked && !r.invitedUserIds.includes(me?.userId ?? "");
                const invited = r.id === target;
                return (
                  <motion.div
                    layout
                    key={r.id}
                    className={cn(
                      "relative overflow-hidden rounded-3xl p-4 text-[var(--meet-ink)] shadow-soft",
                      invited && "ring-2 ring-[var(--meet-speak)] ring-offset-2 ring-offset-background",
                    )}
                    style={{ background: STAGE_BG }}
                  >
                    <div className="flex items-center gap-2 text-[11px] font-medium tracking-wide text-[var(--meet-muted)] uppercase">
                      <span className="relative flex size-2">
                        <span className="absolute inset-0 animate-ping rounded-full bg-[var(--meet-danger)]/70" />
                        <span className="relative size-2 rounded-full bg-[var(--meet-danger)]" />
                      </span>
                      {invited ? "Davetlisin · şu an sürüyor" : "Şu an sürüyor"}
                      {r.locked && <Lock className="ml-auto size-3.5" />}
                    </div>
                    <p className="mt-2 flex items-center gap-2 truncate font-display text-lg font-semibold tracking-tight">
                      {r.huddle && <Headphones className="size-4 shrink-0 text-[var(--meet-speak)]" />}
                      <span className="truncate">{r.title}</span>
                    </p>
                    <div className="mt-3 flex items-center gap-3">
                      <AvatarStack names={r.people.map((p) => p.name)} max={4} size="sm" />
                      <span className="flex items-center gap-1 text-xs text-[var(--meet-muted)]">
                        <Clock className="size-3" /> <Elapsed since={r.createdAt} />
                      </span>
                      <button
                        onClick={() => void e.join(r.id)}
                        disabled={joining || locked}
                        title={locked ? "Oda kilitli — davet gerekiyor" : undefined}
                        className="ml-auto flex h-10 items-center gap-1.5 rounded-full bg-[var(--meet-ink)] px-5 text-sm font-semibold text-[var(--meet-bg-1)] transition-transform hover:scale-[1.03] disabled:opacity-40"
                      >
                        {locked ? <Lock className="size-3.5" /> : <Video className="size-4" />}
                        {locked ? "Kilitli" : "Katıl"}
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      <section className="grid overflow-hidden rounded-[2rem] border border-border bg-card shadow-soft lg:grid-cols-[1.45fr_1fr]">
        <Stage users={users} />

        {/* Toplantı başlat */}
        <div className="flex flex-col gap-5 p-5 sm:p-6 lg:p-7">
          <div>
            <h2 className="font-display text-2xl font-semibold tracking-tight">Yeni toplantı</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">Başlatınca çağırdıklarının ekranına çağrı düşer.</p>
          </div>

          <input
            aria-label="Toplantı adı"
            value={title}
            onChange={(ev) => setTitle(ev.target.value)}
            onKeyDown={(ev) => ev.key === "Enter" && start()}
            placeholder="Toplantıya bir ad ver…"
            maxLength={80}
            className="h-12 w-full rounded-2xl border border-border bg-background px-4 text-[15px] outline-none placeholder:text-muted-foreground/70 focus:border-primary/60 focus:ring-4 focus:ring-primary/10"
          />

          <div>
            <div className="mb-2 flex items-baseline justify-between">
              <p className="text-sm font-medium">Kimi çağıralım?</p>
              {invite.length > 0 && (
                <button onClick={() => setInvite([])} className="text-xs text-muted-foreground hover:text-foreground">
                  {invite.length} seçili · temizle
                </button>
              )}
            </div>
            <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5 lg:grid-cols-4">
              {others.map((u) => {
                const on = invite.includes(u.id);
                return (
                  <button
                    key={u.id}
                    onClick={() => setInvite((v) => (on ? v.filter((x) => x !== u.id) : [...v, u.id]))}
                    aria-pressed={on}
                    className={cn(
                      "flex flex-col items-center gap-1.5 rounded-2xl px-1 py-2 text-[11px] transition-colors",
                      on ? "bg-primary/10 font-medium text-foreground" : "text-muted-foreground hover:bg-muted",
                    )}
                  >
                    <span className="relative">
                      <Avatar
                        name={u.name}
                        size="md"
                        className={cn("transition-shadow", on && "ring-2 ring-primary ring-offset-2 ring-offset-card")}
                      />
                      <AnimatePresence>
                        {on && (
                          <motion.span
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            exit={{ scale: 0 }}
                            className="absolute -top-1 -right-1 grid size-4.5 place-items-center rounded-full bg-primary text-primary-foreground ring-2 ring-card"
                          >
                            <Check className="size-3" strokeWidth={3} />
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </span>
                    <span className="w-full truncate text-center">{u.name.split(" ")[0]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-auto space-y-3">
            {error && <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
            {showSlow && (
              <div className="flex items-center gap-3 rounded-xl bg-warning/10 px-3 py-2 text-sm">
                <span className="flex-1 text-foreground/80">Bağlantı kurulamadı, sayfayı yenile.</span>
                <button
                  onClick={() => window.location.reload()}
                  className="flex h-8 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-medium hover:bg-muted"
                >
                  <RotateCw className="size-3.5" /> Yenile
                </button>
              </div>
            )}
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={start}
              disabled={busy}
              className="flex h-13 w-full items-center justify-center gap-2 rounded-2xl text-[15px] font-semibold text-brand-foreground shadow-[0_14px_30px_-12px_var(--primary)] disabled:opacity-70"
              style={{ background: "linear-gradient(135deg, var(--sunset-1), var(--sunset-2))" }}
            >
              {busy ? <Loader2 className="size-5 animate-spin" /> : <Video className="size-5" />}
              {!connected ? "Bağlanıyor…" : joining ? "Oda hazırlanıyor…" : invite.length ? `Başlat ve ${invite.length} kişiyi çağır` : "Toplantıyı başlat"}
            </motion.button>
            <button
              onClick={() => void e.startDemo(title.trim() || "Tasarım incelemesi")}
              disabled={joining}
              className="mx-auto flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
              title="Tek başına dene: ekipten birkaç kişi sahte olarak katılır"
            >
              <Wand2 className="size-4 text-primary" /> Tek başına dene: Gösterim modu
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

/** Kamera akışı gerçekten görüntü veriyor mu (izin yok/meşgul/kapalıysa avatar göster) */
function useTrackLive(stream: MediaStream | null) {
  const [, force] = useState(0);
  useEffect(() => {
    const t = stream?.getVideoTracks()[0];
    if (!t) return;
    const bump = () => force((n) => n + 1);
    t.addEventListener("mute", bump);
    t.addEventListener("unmute", bump);
    t.addEventListener("ended", bump);
    return () => {
      t.removeEventListener("mute", bump);
      t.removeEventListener("unmute", bump);
      t.removeEventListener("ended", bump);
    };
  }, [stream]);
  const t = stream?.getVideoTracks()[0];
  return !!t && t.readyState === "live" && !t.muted && t.enabled;
}

/** Hazırlık sahnesi: kamera önizlemesi ya da sesle dalgalanan büyük avatar */
function Stage({ users }: { users: { id: string; name: string; title?: string }[] }) {
  const me = useMeetStore((s) => s.me);
  const sid = useMeetStore((s) => s.sid);
  const micOn = useMeetStore((s) => s.micOn);
  const camOn = useMeetStore((s) => s.camOn);
  const localCam = useMeetStore((s) => s.localCam);
  const localMic = useMeetStore((s) => s.localMic);
  const connected = useMeetStore((s) => s.connected);
  const level = useLevel(sid);
  const camLive = useTrackLive(localCam);
  const e = getEngine();
  const speaking = micOn && level > 0.08;
  const showCam = camOn && localCam && camLive;

  return (
    <div className="relative flex min-h-[24rem] flex-col overflow-hidden text-[var(--meet-ink)] sm:min-h-[26rem] lg:min-h-[32rem]" style={{ background: STAGE_BG }}>
      {/* Uzak peribacası silueti */}
      <svg viewBox="0 0 400 80" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-0 h-24 w-full opacity-[0.18]" aria-hidden>
        <path d="M0 80V58l30-6 18-30 10 4 14 28 40 4 22-36 8 2 16 34h44l18-22 10 22 50 2 20-40 8 2 18 38 34 4 40-10v34z" fill="black" />
      </svg>

      {showCam && (
        <div className="absolute inset-0">
          <StreamVideo stream={localCam} mirror />
        </div>
      )}

      {/* Üst satır: selam + test kimliği */}
      <div className="relative z-10 flex items-start justify-between gap-3 p-4 sm:p-5">
        <div className="min-w-0">
          <p className="font-display text-lg leading-tight font-semibold tracking-tight drop-shadow sm:text-2xl">
            {me ? `${me.name.split(" ")[0]}, hazır mısın?` : "Bağlanıyor…"}
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--meet-muted)]">
            <span className={cn("size-1.5 shrink-0 rounded-full", connected ? "bg-success" : "animate-pulse bg-warning")} />
            <span className="truncate">{!connected ? "Sunucuya bağlanıyor" : showCam ? "Kameran açık" : camOn ? "Kamera görüntüsü alınamıyor · avatarınla görünürsün" : "Kamera kapalı · avatarınla görünürsün"}</span>
          </p>
        </div>
        {me && <IdentityPill users={users} />}
      </div>

      {!showCam ? (
        <div className="relative grid flex-1 place-items-center py-4">
          <div className="relative">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="absolute inset-0 rounded-full transition-transform duration-100"
                style={{
                  transform: `scale(${1 + (speaking ? level * (0.35 + i * 0.3) : 0.04 * (i + 1))})`,
                  background: `color-mix(in srgb, var(--meet-speak) ${16 - i * 4}%, transparent)`,
                }}
              />
            ))}
            {me ? (
              <Avatar name={me.name} size="2xl" className="relative size-28 ring-4 ring-white/10 sm:size-36" />
            ) : (
              <span className="relative grid size-28 place-items-center rounded-full bg-white/5 sm:size-36">
                <Loader2 className="size-7 animate-spin text-[var(--meet-muted)]" />
              </span>
            )}
          </div>
        </div>
      ) : (
        <div className="flex-1" />
      )}

      {/* Alt kontrol satırı */}
      <div className="relative z-10 flex items-center gap-2 bg-gradient-to-t from-black/55 to-transparent p-4 pt-8 sm:p-5 sm:pt-10">
        <StageButton on={micOn} onClick={() => e.setMic(!micOn)} label={micOn ? "Mikrofonu kapat" : "Mikrofonu aç"}>
          {micOn ? <Mic className="size-5" /> : <MicOff className="size-5" />}
        </StageButton>
        <StageButton on={camOn} onClick={() => void e.setCam(!camOn)} label={camOn ? "Kamerayı kapat" : "Kamerayı aç"}>
          {camOn ? <Video className="size-5" /> : <VideoOff className="size-5" />}
        </StageButton>
        <DevicesButton />
        <div className="ml-2 min-w-0 flex-1">
          {localMic ? (
            <div className="flex items-center gap-2 text-xs">
              <MicMeter sid={sid} />
              <span className="hidden truncate text-[var(--meet-muted)] sm:inline">{micOn ? "Konuş, çubuk dolsun" : "Mikrofon kapalı"}</span>
            </div>
          ) : (
            <button onClick={() => void e.preview()} className="rounded-full bg-white/15 px-3.5 py-2 text-xs font-medium backdrop-blur transition-colors hover:bg-white/25">
              Ses ve görüntüyü dene
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function StageButton({ on, onClick, label, children }: { on: boolean; onClick: () => void; label: string; children: React.ReactNode }) {
  return (
    <motion.button
      whileTap={{ scale: 0.92 }}
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        "grid size-12 place-items-center rounded-2xl backdrop-blur transition-colors",
        on ? "bg-white/15 hover:bg-white/25" : "bg-[var(--meet-danger)] hover:brightness-110",
      )}
    >
      {children}
    </motion.button>
  );
}

/** Aygıt seçimi — küçük açılır menü (sahne üstünde, karanlık) */
function DevicesButton() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (ev: PointerEvent) => !ref.current?.contains(ev.target as Node) && setOpen(false);
    const onKey = (ev: KeyboardEvent) => ev.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <motion.button
        whileTap={{ scale: 0.92 }}
        onClick={() => setOpen((v) => !v)}
        aria-label="Aygıt ayarları"
        aria-expanded={open}
        title="Mikrofon, kamera, hoparlör"
        className={cn("grid size-12 place-items-center rounded-2xl backdrop-blur transition-colors", open ? "bg-white/30" : "bg-white/15 hover:bg-white/25")}
      >
        <Settings2 className="size-5" />
      </motion.button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 460, damping: 34 }}
            className="absolute bottom-[calc(100%+0.6rem)] left-0 z-20 origin-bottom-left overflow-hidden rounded-2xl border border-[var(--meet-line)] bg-[var(--meet-tile)]/95 text-[var(--meet-ink)] shadow-2xl backdrop-blur-xl"
          >
            <DeviceMenu />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Geçici test kimliği — küçük kapsül (giriş sistemi gelene kadar) */
function IdentityPill({ users }: { users: { id: string; name: string; title?: string }[] }) {
  const me = useMeetStore((s) => s.me);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (ev: PointerEvent) => !ref.current?.contains(ev.target as Node) && setOpen(false);
    const onKey = (ev: KeyboardEvent) => ev.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  if (!me) return null;
  return (
    <div ref={ref} className="relative shrink-0">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="listbox"
        title="Geçici: giriş sistemi gelene kadar test için. Başka bir sekmede başka biri seçerek iki kişilik görüşmeyi deneyebilirsin."
        className="flex h-8 items-center gap-1.5 rounded-full border border-white/10 bg-black/30 pr-2.5 pl-1 text-xs backdrop-blur transition-colors hover:bg-black/45"
      >
        <Avatar name={me.name} size="xs" />
        <FlaskConical className="size-3 text-[var(--meet-speak)]" />
        <span className="text-[var(--meet-muted)]">Test:</span>
        <span className="max-w-24 truncate font-medium">{me.name.split(" ")[0]}</span>
        <ChevronDown className={cn("size-3.5 text-[var(--meet-muted)] transition-transform", open && "rotate-180")} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="listbox"
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ type: "spring", stiffness: 460, damping: 34 }}
            className="absolute top-[calc(100%+0.4rem)] right-0 z-20 w-64 origin-top-right overflow-hidden rounded-2xl border border-[var(--meet-line)] bg-[var(--meet-tile)]/95 p-1 shadow-2xl backdrop-blur-xl"
          >
            <p className="px-2.5 pt-2 pb-1.5 text-[11px] leading-snug text-[var(--meet-muted)]">
              Geçici test kimliği — giriş sistemi gelince kalkacak. Başka sekmede başka biri seç, görüşmeyi dene.
            </p>
            <div className="max-h-72 overflow-y-auto">
              {users.map((u) => {
                const on = u.id === me.userId;
                return (
                  <button
                    key={u.id}
                    role="option"
                    aria-selected={on}
                    onClick={() => {
                      setOpen(false);
                      if (!on) switchIdentity({ id: u.id, name: u.name }, users);
                    }}
                    className={cn("flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-sm transition-colors hover:bg-white/8", on && "text-[var(--meet-speak)]")}
                  >
                    <Avatar name={u.name} size="xs" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{u.name}</span>
                      {u.title && <span className="block truncate text-[11px] text-[var(--meet-muted)]">{u.title}</span>}
                    </span>
                    {on && <Check className="size-4 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function SummaryCard({ summary }: { summary: Summary }) {
  const minutes = summary.endedAt - summary.startedAt;
  return (
    <motion.section
      initial={{ opacity: 0, y: -10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -8 }}
      className="relative overflow-hidden rounded-[2rem] p-5 text-[var(--meet-ink)] shadow-soft lg:p-6"
      style={{ background: "radial-gradient(80% 100% at 0% 100%, color-mix(in srgb, var(--meet-glow-1) 40%, transparent), transparent 60%), linear-gradient(135deg, var(--meet-bg-2), var(--meet-bg-1))" }}
    >
      <button onClick={() => useMeetStore.setState({ summary: null })} aria-label="Kapat" className="absolute top-4 right-4 grid size-9 place-items-center rounded-full bg-white/10 hover:bg-white/20">
        <X className="size-4" />
      </button>
      <p className="text-xs font-medium tracking-wide text-[var(--meet-muted)] uppercase">
        {summary.reason === "ended" ? "Toplantı bitti" : summary.reason === "kicked" ? "Odadan çıkarıldın" : "Toplantıdan ayrıldın"}
      </p>
      <h3 className="mt-1 font-display text-2xl font-semibold tracking-tight">{summary.title}</h3>
      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
        <span>
          <span className="block font-display text-2xl font-semibold">{minutes < 60_000 ? "1 dk'dan az" : formatDuration(minutes)}</span>
          <span className="text-xs text-[var(--meet-muted)]">süre</span>
        </span>
        <span>
          <span className="block font-display text-2xl font-semibold">{summary.people.length}</span>
          <span className="text-xs text-[var(--meet-muted)]">katılımcı</span>
        </span>
        <span>
          <span className="block font-display text-2xl font-semibold">{summary.messages}</span>
          <span className="text-xs text-[var(--meet-muted)]">mesaj</span>
        </span>
        <span>
          <span className="block font-display text-2xl font-semibold">{summary.reactions}</span>
          <span className="text-xs text-[var(--meet-muted)]">tepki</span>
        </span>
        <span className="ml-auto">
          <AvatarStack names={summary.people.map((p) => p.name)} max={6} size="sm" />
        </span>
      </div>
    </motion.section>
  );
}
