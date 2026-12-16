"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, Clock, Headphones, Loader2, Lock, Mic, MicOff, RotateCw, Settings2, Stamp, Video, VideoOff, Wand2, X } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useModules, useShell } from "@/components/shell/shell-context";
import { Avatar, AvatarStack } from "@/components/ui/avatar";
import { projectColor } from "@/components/ui/badge";
import { guessProject } from "@/features/decisions/components/mark-sheet";
import { WaxSeal } from "@/features/decisions/components/wax-seal";
import { useDecisionStore } from "@/features/decisions/store";
import { useNow } from "@/hooks/use-now";
import { formatDuration, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { MeetAgenda } from "@/server/repo";
import { useWorkspace } from "@/stores/workspace";
import { getEngine } from "../engine";
import { useMeetStore, type Summary } from "../store";
import { DeviceMenu } from "./controls";
import { Elapsed, MicMeter, StreamVideo, useLevel } from "./parts";

const STAGE_BG =
  "radial-gradient(70% 80% at 15% 115%, color-mix(in srgb, var(--meet-glow-1) 45%, transparent), transparent 60%), radial-gradient(55% 60% at 100% -10%, color-mix(in srgb, var(--meet-glow-2) 50%, transparent), transparent 60%), linear-gradient(180deg, var(--meet-bg-2), var(--meet-bg-1))";

export function Lobby({ agenda }: { agenda: MeetAgenda }) {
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
        <Stage />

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

      <TodayMeetings agenda={agenda} busy={busy} />
    </div>
  );
}

/** "20 dk sonra", "1 sa 15 dk sonra" */
function untilLabel(ms: number) {
  const mins = Math.max(1, Math.round(ms / 60_000));
  if (mins < 60) return `${mins} dk sonra`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h} sa${m ? ` ${m} dk` : ""} sonra`;
}

/**
 * Bugünkü toplantılar: takvimdeki davetler ve çizelgedeki toplantılar. Tek dokunuşla davetlileriyle
 * başlar; aynı adla süren bir oda varsa katılınır.
 */
function TodayMeetings({ agenda, busy }: { agenda: MeetAgenda; busy: boolean }) {
  const { users } = useShell();
  const modules = useModules();
  const me = useMeetStore((s) => s.me);
  const rooms = useMeetStore((s) => s.rooms);
  const now = Date.parse(useNow(agenda.now, 30_000));
  const e = getEngine();
  const nameOf = (id: string) => users.find((u) => u.id === id)?.name ?? "";

  return (
    <section className="rounded-[2rem] border border-border bg-card p-5 shadow-soft sm:p-6 lg:px-7">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-xl font-semibold tracking-tight">Bugünkü toplantılar</h2>
        {modules?.takvim !== false && (
          <Link href="/takvim" className="text-xs font-medium text-muted-foreground transition-colors hover:text-foreground">
            Takvimde aç
          </Link>
        )}
      </div>

      {agenda.meetings.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">Bugün takviminde toplantı yok. Kafa rahat, iş başa 🎧</p>
      ) : (
        <ul className="mt-2 divide-y divide-border">
          {agenda.meetings.map((m) => {
            const start = Date.parse(m.start);
            const end = Date.parse(m.end);
            const live = now >= start && now < end;
            const past = now >= end && end > start;
            const room = rooms.find((r) => r.title.trim().toLocaleLowerCase("tr") === m.title.trim().toLocaleLowerCase("tr"));
            const guests = m.people.filter((id) => id !== me?.userId);
            return (
              <li key={m.id} className={cn("flex items-center gap-3 py-3 sm:gap-4", past && !room && "opacity-55")}>
                <div className="w-14 shrink-0 tabular-nums" suppressHydrationWarning>
                  <p className="font-display text-base font-semibold">{formatTime(m.start)}</p>
                  <p className="text-[11px] text-muted-foreground">{formatTime(m.end)}</p>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{m.title}</p>
                  <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground" suppressHydrationWarning>
                    <AvatarStack names={m.people.map(nameOf)} max={4} size="xs" />
                    <span className="truncate">
                      {room ? "şu an sürüyor" : live ? "şimdi" : past ? "bitti" : untilLabel(start - now)}
                    </span>
                  </div>
                </div>
                {room ? (
                  <button
                    onClick={() => void e.join(room.id)}
                    disabled={busy}
                    className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-foreground px-4 text-xs font-semibold text-background transition-transform hover:scale-[1.03] disabled:opacity-50"
                  >
                    <Video className="size-3.5" /> Katıl
                  </button>
                ) : (
                  !past && (
                    <button
                      onClick={() => void e.create(m.title, guests)}
                      disabled={busy}
                      title={guests.length ? `Başlat ve ${guests.length} kişiyi çağır` : "Başlat"}
                      className={cn(
                        "flex h-9 shrink-0 items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-colors disabled:opacity-50",
                        live
                          ? "text-brand-foreground shadow-[0_8px_20px_-10px_var(--primary)]"
                          : "border border-border hover:border-primary/40 hover:bg-primary/8",
                      )}
                      style={live ? { background: "linear-gradient(135deg, var(--sunset-1), var(--sunset-2))" } : undefined}
                    >
                      <Video className="size-3.5" /> Başlat
                    </button>
                  )
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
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
function Stage() {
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
      <SealDecision summary={summary} />
    </motion.section>
  );
}

/**
 * Toplantıda bir karar çıktıysa unutulmasın: projeye mühürlenir, projenin Kararlar çizelgesine düşer.
 * Toplantı sohbetindeki satırlar tek dokunuşla metne alınabilir.
 */
function SealDecision({ summary }: { summary: Summary }) {
  const { projects, viewer } = useShell();
  const mark = useDecisionStore((s) => s.mark);
  const toast = useWorkspace((s) => s.toast);
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [projectId, setProjectId] = useState(() => guessProject(summary.title, projects) ?? projects[0]?.id);
  const [sealed, setSealed] = useState(0);
  // Saklananın üstüne yazılmasın: önce tarayıcıdaki kararlar okunur
  useEffect(() => {
    void useDecisionStore.persist.rehydrate();
  }, []);
  if (!projects.length || summary.reason === "kicked") return null;
  const ok = text.trim().length >= 3 && !!projectId;

  const seal = () => {
    if (!ok) return;
    const at = new Date().toISOString();
    mark({
      id: `karar-${Date.now().toString(36)}`,
      projectId,
      text: text.trim().slice(0, 400),
      authorId: viewer.id,
      markedBy: viewer.id,
      decidedAt: new Date(summary.endedAt).toISOString(),
      markedAt: at,
    });
    const name = projects.find((p) => p.id === projectId)?.name;
    setText("");
    setOpen(false);
    setSealed((n) => n + 1);
    toast(`Karar mühürlendi · ${name}`, "success", { label: "Projede gör", run: () => router.push(`/projeler/${projectId}`) });
  };

  if (!open)
    return (
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          onClick={() => setOpen(true)}
          className="flex h-10 items-center gap-2 rounded-full bg-[var(--seal)] px-4 text-sm font-semibold text-[var(--seal-ink)] transition-transform hover:scale-[1.03] active:scale-95"
        >
          <Stamp className="size-4" /> {sealed ? "Bir karar daha mühürle" : "Çıkan kararı mühürle"}
        </button>
        {sealed > 0 && (
          <span className="flex items-center gap-2 text-xs text-[var(--meet-muted)]">
            <WaxSeal className="size-5" stamp /> {sealed} karar projeye düştü
          </span>
        )}
      </div>
    );

  return (
    <form
      onSubmit={(ev) => {
        ev.preventDefault();
        seal();
      }}
      className="mt-5 space-y-3 border-t border-white/10 pt-4"
    >
      <label className="block">
        <span className="text-sm font-medium">Ne kararlaştırıldı?</span>
        <textarea
          value={text}
          onChange={(ev) => setText(ev.target.value)}
          rows={2}
          maxLength={400}
          autoFocus
          placeholder="Kısa ve net yaz; aylar sonra okuyan da anlasın."
          className="mt-1.5 w-full resize-none rounded-2xl border border-white/15 bg-black/25 px-4 py-2.5 text-sm leading-relaxed text-[var(--meet-ink)] outline-none placeholder:text-[var(--meet-muted)] focus:border-white/35"
        />
      </label>
      {summary.lines.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          <span className="self-center text-xs text-[var(--meet-muted)]">Sohbetten al:</span>
          {summary.lines.map((l, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setText(l.text)}
              title={`${l.name}: ${l.text}`}
              className="max-w-56 truncate rounded-full bg-white/10 px-3 py-1 text-xs transition-colors hover:bg-white/20"
            >
              {l.text}
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-1.5">
        {projects.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setProjectId(p.id)}
            aria-pressed={projectId === p.id}
            className={cn(
              "flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors",
              projectId === p.id ? "border-[var(--meet-ink)] bg-[var(--meet-ink)] text-[var(--meet-bg-1)]" : "border-white/15 text-[var(--meet-muted)] hover:text-[var(--meet-ink)]",
            )}
          >
            <span className="size-2 rounded-full" style={{ background: projectColor(p) }} />
            {p.name}
          </button>
        ))}
      </div>
      <div className="flex items-center justify-end gap-2">
        <button type="button" onClick={() => setOpen(false)} className="h-10 rounded-full px-4 text-sm font-medium text-[var(--meet-muted)] hover:text-[var(--meet-ink)]">
          Vazgeç
        </button>
        <button
          type="submit"
          disabled={!ok}
          className="flex h-10 items-center gap-2 rounded-full bg-[var(--seal)] px-5 text-sm font-semibold text-[var(--seal-ink)] transition-opacity disabled:opacity-40"
        >
          <Stamp className="size-4" /> Mühürle
        </button>
      </div>
    </form>
  );
}
