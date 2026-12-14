"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, Clock, Headphones, Lock, MessageSquareText, Mic, MicOff, MonitorUp, MousePointer2, Smile, Sparkles, Video, VideoOff, Wand2, X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useShell } from "@/components/shell/shell-context";
import { Avatar, AvatarStack } from "@/components/ui/avatar";
import { Select } from "@/components/ui/select";
import { formatDuration } from "@/lib/format";
import { cn } from "@/lib/utils";
import { getEngine } from "../engine";
import { switchIdentity } from "../identity";
import { useMeetStore, type Summary } from "../store";
import { DeviceMenu } from "./controls";
import { Elapsed, MicMeter, StreamVideo, useLevel } from "./parts";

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
  const e = getEngine();

  // Lobiden çıkınca (odaya girmediysek) mikrofon/kamerayı bırak
  useEffect(() => () => getEngine().stopPreview(), []);

  const targetRoom = target ? rooms.find((r) => r.id === target) : undefined;
  const others = users.filter((u) => u.id !== me?.userId);

  const start = () => void e.create(title.trim() || "Hızlı toplantı", invite);

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <AnimatePresence>{summary && <SummaryCard summary={summary} />}</AnimatePresence>

      {target && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-wrap items-center gap-3 rounded-3xl border border-primary/30 bg-primary/8 p-4"
        >
          <span className="grid size-11 place-items-center rounded-2xl bg-primary text-primary-foreground">
            <Video className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-medium">{targetRoom ? `"${targetRoom.title}" toplantısına davetlisin` : "Bu toplantı bitmiş ya da henüz başlamamış"}</p>
            <p className="text-sm text-muted-foreground">
              {targetRoom ? `${targetRoom.people.length} kişi içeride · ses ve görüntünü aşağıdan ayarla` : "Aşağıdan yeni bir toplantı başlatabilirsin."}
            </p>
          </div>
          {targetRoom && (
            <button
              onClick={() => void e.join(targetRoom.id)}
              disabled={joining}
              className="h-11 rounded-full bg-success px-6 text-sm font-semibold text-white shadow-soft disabled:opacity-50"
            >
              {joining ? "Katılıyor…" : "Hemen katıl"}
            </button>
          )}
        </motion.div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1.25fr_1fr]">
        {/* Yeni toplantı + bekleme ekranı */}
        <section className="overflow-hidden rounded-[2rem] border border-border bg-card shadow-soft">
          <Preview />
          <div className="space-y-4 p-5 lg:p-6">
            <div>
              <label htmlFor="meet-title" className="mb-1.5 block text-xs font-medium text-muted-foreground">
                Toplantı adı
              </label>
              <input
                id="meet-title"
                value={title}
                onChange={(ev) => setTitle(ev.target.value)}
                onKeyDown={(ev) => ev.key === "Enter" && start()}
                placeholder="Ör. Sprint planlama, Ödeme ekranı incelemesi"
                maxLength={80}
                className="h-12 w-full rounded-2xl border border-border bg-background px-4 text-[15px] outline-none focus:border-primary/60 focus:ring-4 focus:ring-primary/10"
              />
            </div>
            <div>
              <p className="mb-2 text-xs font-medium text-muted-foreground">
                Çağır <span className="text-muted-foreground/70">· başlatınca ekranlarına çağrı düşer</span>
              </p>
              <div className="scrollbar-none -mx-1 flex gap-1 overflow-x-auto p-1">
                {others.map((u) => {
                  const on = invite.includes(u.id);
                  return (
                    <button
                      key={u.id}
                      onClick={() => setInvite((v) => (on ? v.filter((x) => x !== u.id) : [...v, u.id]))}
                      className={cn("flex w-16 shrink-0 flex-col items-center gap-1 rounded-2xl p-1.5 text-[11px] transition-colors", on ? "bg-primary/10 text-foreground" : "text-muted-foreground hover:bg-muted")}
                      aria-pressed={on}
                    >
                      <span className="relative">
                        <Avatar name={u.name} size="md" className={cn(on && "ring-2 ring-primary ring-offset-2 ring-offset-card")} />
                        {on && (
                          <span className="absolute -right-1 -bottom-1 grid size-4.5 place-items-center rounded-full bg-primary text-primary-foreground">
                            <Check className="size-3" />
                          </span>
                        )}
                      </span>
                      <span className="w-full truncate text-center">{u.name.split(" ")[0]}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <DeviceMenu light />
            {error && <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
            <div className="flex flex-col gap-2 sm:flex-row">
              <motion.button
                whileTap={{ scale: 0.97 }}
                onClick={start}
                disabled={joining || !connected}
                className="flex h-13 flex-1 items-center justify-center gap-2 rounded-2xl text-[15px] font-semibold text-brand-foreground shadow-[0_14px_30px_-12px_var(--primary)] disabled:opacity-60"
                style={{ background: "linear-gradient(135deg, var(--sunset-1), var(--sunset-2))" }}
              >
                <Video className="size-5" />
                {joining ? "Oda hazırlanıyor…" : invite.length ? `Başlat ve ${invite.length} kişiyi çağır` : "Toplantıyı başlat"}
              </motion.button>
              <button
                onClick={() => void e.startDemo(title.trim() || "Tasarım incelemesi")}
                disabled={joining}
                className="flex h-13 items-center justify-center gap-2 rounded-2xl border border-border px-5 text-sm font-medium transition-colors hover:bg-muted disabled:opacity-60"
                title="Tek başına dene: ekipten 4 kişi sahte olarak katılır"
              >
                <Wand2 className="size-4 text-primary" /> Gösterim modu
              </button>
            </div>
          </div>
        </section>

        <div className="space-y-5">
          {/* Süren toplantılar */}
          <section className="rounded-[2rem] border border-border bg-card p-5 shadow-soft">
            <div className="mb-3 flex items-center gap-2">
              <span className="relative flex size-2.5">
                {rooms.length > 0 && <span className="absolute inset-0 animate-ping rounded-full bg-destructive/60" />}
                <span className={cn("relative size-2.5 rounded-full", rooms.length ? "bg-destructive" : "bg-muted-foreground/30")} />
              </span>
              <h3 className="font-display text-lg font-semibold tracking-tight">Şu an süren</h3>
              <span className="ml-auto text-xs text-muted-foreground">{connected ? "Canlı" : "Bağlanıyor…"}</span>
            </div>
            {rooms.length === 0 ? (
              <div className="grid place-items-center rounded-2xl border border-dashed border-border px-4 py-10 text-center">
                <span className="text-4xl">🎬</span>
                <p className="mt-2 font-medium">Şu an süren toplantı yok</p>
                <p className="text-sm text-muted-foreground">İlk sen başlat, ekibi çağır.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {rooms.map((r) => {
                  const locked = r.locked && !r.invitedUserIds.includes(me?.userId ?? "");
                  return (
                    <motion.div
                      layout
                      key={r.id}
                      className={cn("flex items-center gap-3 rounded-2xl border p-3", r.id === target ? "border-primary/40 bg-primary/5" : "border-border")}
                    >
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--meet-bg-2)] text-[var(--meet-speak)]">
                        {r.huddle ? <Headphones className="size-5" /> : <Video className="size-5" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1.5 truncate text-sm font-medium">
                          {r.title}
                          {r.locked && <Lock className="size-3 text-muted-foreground" />}
                        </p>
                        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Clock className="size-3" /> <Elapsed since={r.createdAt} /> · {r.people.length} kişi
                        </p>
                      </div>
                      <AvatarStack names={r.people.map((p) => p.name)} max={3} size="xs" />
                      <button
                        onClick={() => void e.join(r.id)}
                        disabled={joining || locked}
                        title={locked ? "Oda kilitli — davet gerekiyor" : undefined}
                        className="h-9 rounded-full bg-foreground px-4 text-sm font-medium text-background disabled:opacity-40"
                      >
                        {locked ? "Kilitli" : "Katıl"}
                      </button>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Öne çıkanlar */}
          <section className="rounded-[2rem] border border-border bg-card p-5 shadow-soft">
            <h3 className="mb-3 font-display text-lg font-semibold tracking-tight">Odada neler var?</h3>
            <ul className="grid grid-cols-2 gap-2 text-sm">
              {[
                [MonitorUp, "Ekran paylaş", "Herkes sahnede görür"],
                [MousePointer2, "Lazer & kalem", "Ekranın üstünde göster"],
                [Smile, "Uçan tepkiler", "👏 balon gibi yükselir"],
                [Sparkles, "Avatar modu", "Kamera şart değil"],
                [MessageSquareText, "Toplantı sohbeti", "Bağlantı, not, soru"],
                [Headphones, "Hızlı arama", "Sohbetten tek tuş"],
              ].map(([Icon, t, d]) => {
                const I = Icon as React.ElementType;
                return (
                  <li key={t as string} className="flex items-start gap-2.5 rounded-2xl bg-muted/50 p-3">
                    <I className="mt-0.5 size-4 shrink-0 text-primary" />
                    <span>
                      <span className="block font-medium">{t as string}</span>
                      <span className="text-xs text-muted-foreground">{d as string}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Geçici kimlik seçimi */}
          <section className="rounded-[2rem] border border-dashed border-border p-5">
            <p className="mb-1 text-sm font-medium">Kim olarak katılıyorsun?</p>
            <p className="mb-3 text-xs text-muted-foreground">Geçici: giriş sistemi gelene kadar test için. Başka bir sekmede başka biri seçerek iki kişilik görüşmeyi deneyebilirsin.</p>
            {me && (
              <Select
                value={me.userId}
                onChange={(id) => {
                  const u = users.find((x) => x.id === id);
                  if (u) switchIdentity({ id: u.id, name: u.name }, users);
                }}
                options={users.map((u) => ({ value: u.id, label: u.name, hint: u.title }))}
              />
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

/** Bekleme ekranı: kamera önizlemesi ya da sesle dalgalanan büyük avatar */
function Preview() {
  const me = useMeetStore((s) => s.me);
  const sid = useMeetStore((s) => s.sid);
  const micOn = useMeetStore((s) => s.micOn);
  const camOn = useMeetStore((s) => s.camOn);
  const localCam = useMeetStore((s) => s.localCam);
  const localMic = useMeetStore((s) => s.localMic);
  const level = useLevel(sid);
  const e = getEngine();
  const speaking = micOn && level > 0.08;

  return (
    <div
      className="relative aspect-[16/10] overflow-hidden text-[var(--meet-ink)] sm:aspect-video"
      style={{ background: "radial-gradient(80% 70% at 20% 110%, color-mix(in srgb, var(--meet-glow-1) 35%, transparent), transparent 60%), radial-gradient(60% 50% at 100% 0%, color-mix(in srgb, var(--meet-glow-2) 40%, transparent), transparent 60%), linear-gradient(180deg, var(--meet-bg-2), var(--meet-bg-1))" }}
    >
      {camOn && localCam ? (
        <StreamVideo stream={localCam} mirror />
      ) : (
        <div className="grid size-full place-items-center">
          <div className="relative">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="absolute inset-0 rounded-full transition-transform duration-100"
                style={{
                  transform: `scale(${1 + (speaking ? level * (0.3 + i * 0.25) : 0)})`,
                  background: `color-mix(in srgb, var(--meet-speak) ${18 - i * 5}%, transparent)`,
                }}
              />
            ))}
            {me && <Avatar name={me.name} size="2xl" className="relative size-28 ring-4 ring-white/10 sm:size-32" />}
          </div>
        </div>
      )}

      <div className="absolute top-4 left-4 rounded-full bg-black/45 px-3 py-1 text-xs font-medium backdrop-blur">
        {me ? `${me.name.split(" ")[0]}, hazır mısın?` : "Bağlanıyor…"}
      </div>

      <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-gradient-to-t from-black/60 to-transparent p-4 pt-10">
        <button
          onClick={() => e.setMic(!micOn)}
          aria-label={micOn ? "Mikrofonu kapat" : "Mikrofonu aç"}
          className={cn("grid size-12 place-items-center rounded-2xl backdrop-blur transition-colors", micOn ? "bg-white/15 hover:bg-white/25" : "bg-[var(--meet-danger)]")}
        >
          {micOn ? <Mic className="size-5" /> : <MicOff className="size-5" />}
        </button>
        <button
          onClick={() => void e.setCam(!camOn)}
          aria-label={camOn ? "Kamerayı kapat" : "Kamerayı aç"}
          className={cn("grid size-12 place-items-center rounded-2xl backdrop-blur transition-colors", camOn ? "bg-white/15 hover:bg-white/25" : "bg-[var(--meet-danger)]")}
        >
          {camOn ? <Video className="size-5" /> : <VideoOff className="size-5" />}
        </button>
        <div className="ml-1 flex-1">
          {localMic ? (
            <div className="flex items-center gap-2 text-xs">
              <MicMeter sid={sid} />
              <span className="hidden text-[var(--meet-muted)] sm:inline">{micOn ? "Konuş, çubuk dolsun" : "Mikrofon kapalı"}</span>
            </div>
          ) : (
            <button onClick={() => void e.preview()} className="rounded-full bg-white/15 px-3.5 py-2 text-xs font-medium backdrop-blur hover:bg-white/25">
              Ses ve görüntüyü dene
            </button>
          )}
        </div>
        <span className="hidden text-xs text-[var(--meet-muted)] sm:block">Kamera kapalıyken avatarınla görünürsün</span>
      </div>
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
