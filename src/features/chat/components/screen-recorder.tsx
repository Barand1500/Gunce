"use client";

import { AnimatePresence, motion } from "motion/react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { Maximize2, Mic, MicOff, Play, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import type { Attachment } from "@/server/types";

/**
 * "Bak şuna" — 30 saniyelik ekran kaydı.
 * "Abi bir bakar mısın" anları için: ekranı seç, 3-2-1, konuşarak göster, sohbete gönder.
 * TODO(Aşama 3): kayıt sunucuya yüklenecek; diğer sohbet ekleri gibi Ayarlar › Depolama'daki
 * sohbet ömrü (chatDays) dolunca gece çalışan işle silinecek.
 */

export const CLIP_MAX_SEC = 30;
const COUNTDOWN = 3;
const MIME_TYPES = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"];

export type RecordedClip = { url: string; size: number; duration: number; poster?: string; type: string };
type Phase = "idle" | "countdown" | "recording";

const noop = () => () => {};
const canRecordNow = () => !!navigator.mediaDevices?.getDisplayMedia && typeof MediaRecorder !== "undefined";

/** Tarayıcı ekran paylaşımını destekliyor mu? (sunucuda hep hayır: hidrasyon güvenli) */
export function useCanRecord() {
  return useSyncExternalStore(noop, canRecordNow, () => false);
}

export const clipTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Ekran + mikrofon kaydı. Bitince onDone çağrılır; vazgeçilirse hiçbir şey dönmez. */
export function useScreenRecorder(onDone: (clip: RecordedClip) => void) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [count, setCount] = useState(COUNTDOWN);
  const [elapsed, setElapsed] = useState(0);
  const [mic, setMic] = useState<"on" | "off" | "none">("none");

  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  }, [onDone]);

  const r = useRef<{
    display?: MediaStream;
    mic?: MediaStream;
    ctx?: AudioContext;
    stream?: MediaStream;
    rec?: MediaRecorder;
    chunks: Blob[];
    timers: number[];
    startAt: number;
    poster?: string;
    cancelled: boolean;
    busy: boolean;
  }>({ chunks: [], timers: [], startAt: 0, cancelled: false, busy: false });

  const cleanup = useCallback(() => {
    const s = r.current;
    s.timers.forEach((t) => window.clearInterval(t));
    s.timers = [];
    s.display?.getTracks().forEach((t) => t.stop());
    s.mic?.getTracks().forEach((t) => t.stop());
    s.stream?.getTracks().forEach((t) => t.stop());
    void s.ctx?.close().catch(() => {});
    s.display = s.mic = s.stream = s.ctx = s.rec = undefined;
    s.busy = false;
    setPhase("idle");
    setElapsed(0);
  }, []);

  /** Kaydı bitir: kayıttaysa dosyayı üret; geri sayımdaysa hiçbir şey kaydedilmemiştir */
  const finish = useCallback(() => {
    const s = r.current;
    if (s.rec && s.rec.state === "recording") s.rec.stop();
    else if (s.busy) cleanup();
  }, [cleanup]);

  const cancel = useCallback(() => {
    const s = r.current;
    s.cancelled = true;
    if (s.rec && s.rec.state === "recording") s.rec.stop();
    else cleanup();
  }, [cleanup]);

  const begin = useCallback(() => {
    const s = r.current;
    if (!s.stream || s.cancelled) return;
    const mimeType = MIME_TYPES.find((m) => MediaRecorder.isTypeSupported(m));
    const rec = new MediaRecorder(s.stream, { mimeType, videoBitsPerSecond: 2_500_000 });
    s.rec = rec;
    s.chunks = [];
    rec.ondataavailable = (e) => {
      if (e.data.size) s.chunks.push(e.data);
    };
    rec.onstop = () => {
      const duration = Math.min(CLIP_MAX_SEC, (performance.now() - s.startAt) / 1000);
      const type = rec.mimeType || "video/webm";
      const blob = new Blob(s.chunks, { type });
      const poster = s.poster;
      const cancelled = s.cancelled;
      cleanup();
      if (cancelled || !blob.size) return;
      doneRef.current({ url: URL.createObjectURL(blob), size: blob.size, duration: Math.max(1, Math.round(duration)), poster, type });
    };
    rec.start(500);
    s.startAt = performance.now();
    setPhase("recording");

    // İlk kare: küçük kapak resmi (sohbette ve yenilemeden sonra görünür)
    const track = s.display?.getVideoTracks()[0];
    if (track) {
      const v = document.createElement("video");
      v.muted = true;
      v.playsInline = true;
      v.srcObject = new MediaStream([track]);
      void v
        .play()
        .then(
          () =>
            new Promise<void>((res) => {
              window.setTimeout(res, 160);
            }),
        )
        .then(() => {
          const w = 480;
          const h = Math.round((w * (v.videoHeight || 9)) / (v.videoWidth || 16));
          const c = document.createElement("canvas");
          c.width = w;
          c.height = h;
          c.getContext("2d")?.drawImage(v, 0, 0, w, h);
          s.poster = c.toDataURL("image/jpeg", 0.72);
        })
        .catch(() => {})
        .finally(() => {
          v.pause();
          v.srcObject = null;
        });
    }

    const tick = window.setInterval(() => {
      const sec = (performance.now() - s.startAt) / 1000;
      setElapsed(sec);
      if (sec >= CLIP_MAX_SEC && rec.state === "recording") rec.stop();
    }, 100);
    s.timers.push(tick);
  }, [cleanup]);

  const start = useCallback(async () => {
    const s = r.current;
    if (s.busy) return;
    s.busy = true;
    s.cancelled = false;
    s.poster = undefined;

    let display: MediaStream;
    try {
      display = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 24, max: 30 } }, audio: true });
    } catch {
      // Ekran seçiminden vazgeçildi
      s.busy = false;
      return;
    }
    s.display = display;

    // Mikrofon isteğe bağlı: izin yoksa sessiz devam
    let micStream: MediaStream | undefined;
    try {
      micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch {
      micStream = undefined;
    }
    s.mic = micStream;
    setMic(micStream ? "on" : "none");

    const tracks: MediaStreamTrack[] = [...display.getVideoTracks()];
    const sysAudio = display.getAudioTracks();
    const micAudio = micStream?.getAudioTracks() ?? [];
    if (sysAudio.length && micAudio.length) {
      // İki ses kaynağı: tek bir izde karıştır
      const ctx = new AudioContext();
      const dest = ctx.createMediaStreamDestination();
      ctx.createMediaStreamSource(new MediaStream(sysAudio)).connect(dest);
      ctx.createMediaStreamSource(new MediaStream(micAudio)).connect(dest);
      s.ctx = ctx;
      tracks.push(...dest.stream.getAudioTracks());
    } else {
      tracks.push(...sysAudio, ...micAudio);
    }
    s.stream = new MediaStream(tracks);

    // Tarayıcının "Paylaşımı durdur" çubuğundan durdurulursa da biter
    display.getVideoTracks()[0]?.addEventListener("ended", () => finish());

    setCount(COUNTDOWN);
    setPhase("countdown");
    let n = COUNTDOWN;
    const cd = window.setInterval(() => {
      n -= 1;
      if (n > 0) {
        setCount(n);
        return;
      }
      window.clearInterval(cd);
      s.timers = s.timers.filter((t) => t !== cd);
      begin();
    }, 1000);
    s.timers.push(cd);
  }, [begin, finish]);

  const toggleMic = useCallback(() => {
    const track = r.current.mic?.getAudioTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    setMic(track.enabled ? "on" : "off");
  }, []);

  // Sayfadan çıkılırsa her şeyi kapat
  useEffect(
    () => () => {
      const s = r.current;
      s.cancelled = true;
      s.timers.forEach((t) => window.clearInterval(t));
      s.display?.getTracks().forEach((t) => t.stop());
      s.mic?.getTracks().forEach((t) => t.stop());
      s.stream?.getTracks().forEach((t) => t.stop());
      if (s.rec?.state === "recording") s.rec.stop();
      void s.ctx?.close().catch(() => {});
    },
    [],
  );

  return { phase, count, elapsed, mic, start, finish, cancel, toggleMic };
}
export type ScreenRecorder = ReturnType<typeof useScreenRecorder>;

/* ─── Kayıt sırasında yüzen hap ──────────────────────────────── */

export function RecorderPill({ rec }: { rec: ScreenRecorder }) {
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>
      {rec.phase !== "idle" && (
        <motion.div
          key="rec-pill"
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: 30, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 24, scale: 0.94 }}
          transition={{ type: "spring", stiffness: 420, damping: 30 }}
          className="fixed bottom-36 left-1/2 z-[80] -translate-x-1/2"
        >
          <div className="flex items-center gap-2 rounded-full bg-foreground py-1.5 pr-1.5 pl-2 text-background shadow-[0_18px_40px_-12px_rgb(0_0_0/0.45)]">
            {rec.phase === "countdown" ? <Countdown n={rec.count} /> : <Recording rec={rec} />}
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

function Countdown({ n }: { n: number }) {
  return (
    <>
      <span className="relative grid size-9 place-items-center overflow-hidden">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={n}
            initial={{ y: 18, opacity: 0, scale: 0.6 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: -18, opacity: 0, scale: 1.4 }}
            transition={{ type: "spring", stiffness: 520, damping: 26 }}
            className="font-display text-2xl leading-none font-bold tabular-nums"
          >
            {n}
          </motion.span>
        </AnimatePresence>
      </span>
      <span className="pr-4 text-sm">
        <span className="font-medium">Hazırlan</span>
        <span className="text-background/60"> · ekranını kaydediyoruz</span>
      </span>
    </>
  );
}

function Recording({ rec }: { rec: ScreenRecorder }) {
  const reduce = useReducedMotion();
  const left = Math.max(0, CLIP_MAX_SEC - rec.elapsed);
  const p = Math.min(1, rec.elapsed / CLIP_MAX_SEC);
  const late = left <= 5;
  const R = 15;
  const C = 2 * Math.PI * R;
  return (
    <>
      {/* Kalan süre halkası, ortada nabız gibi atan kırmızı nokta */}
      <span className="relative grid size-9 place-items-center">
        <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90">
          <circle cx="18" cy="18" r={R} fill="none" stroke="currentColor" strokeOpacity={0.18} strokeWidth="2.5" />
          <circle
            cx="18"
            cy="18"
            r={R}
            fill="none"
            stroke={late ? "var(--warning)" : "var(--primary)"}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * p}
            style={{ transition: "stroke-dashoffset 120ms linear, stroke 300ms" }}
          />
        </svg>
        <motion.span
          className="size-3 rounded-full bg-destructive"
          animate={reduce ? undefined : { scale: [1, 0.7, 1], opacity: [1, 0.55, 1] }}
          transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }}
        />
      </span>
      <span className="min-w-[4.5rem] font-mono text-sm tabular-nums">
        <span className={cn(late && "text-[var(--warning)]")}>{clipTime(rec.elapsed)}</span>
        <span className="text-background/50"> / {clipTime(CLIP_MAX_SEC)}</span>
      </span>
      <button
        type="button"
        onClick={rec.toggleMic}
        disabled={rec.mic === "none"}
        aria-label={rec.mic === "on" ? "Mikrofonu kapat" : "Mikrofonu aç"}
        title={rec.mic === "none" ? "Mikrofon izni yok · sessiz kaydediliyor" : rec.mic === "on" ? "Mikrofonu kapat" : "Mikrofonu aç"}
        className={cn(
          "flex h-9 items-center gap-1.5 rounded-full px-2.5 text-xs transition-colors",
          rec.mic === "none" ? "text-background/55" : "hover:bg-background/12",
          rec.mic === "off" && "text-background/60",
        )}
      >
        {rec.mic === "on" ? <Mic className="size-4" /> : <MicOff className="size-4" />}
        {rec.mic === "none" && <span>mikrofon kapalı</span>}
      </button>
      <button
        type="button"
        onClick={rec.cancel}
        aria-label="Vazgeç"
        title="Vazgeç · kaydı sil"
        className="grid size-9 place-items-center rounded-full text-background/70 transition-colors hover:bg-background/12 hover:text-background"
      >
        <X className="size-4" />
      </button>
      <motion.button
        type="button"
        onClick={rec.finish}
        whileTap={{ scale: 0.92 }}
        className="flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground"
      >
        <span className="size-2.5 rounded-[3px] bg-current" />
        Bitir
      </motion.button>
    </>
  );
}

/* ─── Sohbette "Bak şuna" oynatıcı ───────────────────────────── */

const RATES = [1, 1.5, 2];

export function ClipPlayer({ a }: { a: Attachment }) {
  const duration = a.clip ?? 0;
  if (a.url) return <RealClip a={a} duration={duration} />;
  if (a.poster) return <PosterOnly a={a} duration={duration} />;
  return <DemoClip duration={duration} />;
}

function Frame({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("group/clip relative aspect-[16/10] w-72 max-w-full overflow-hidden rounded-xl bg-foreground", className)}>
      {children}
    </div>
  );
}

function Badge() {
  return (
    <span className="pointer-events-none absolute top-2 left-2 z-10 inline-flex items-center gap-1 rounded-full bg-background/88 px-2 py-0.5 text-[11px] font-semibold text-foreground shadow-sm backdrop-blur">
      <span aria-hidden>👀</span> Bak şuna
    </span>
  );
}

function TimeChip({ text }: { text: string }) {
  return (
    <span className="pointer-events-none absolute right-2 bottom-2.5 z-10 rounded-full bg-foreground/70 px-1.5 py-0.5 font-mono text-[10px] text-background tabular-nums backdrop-blur">
      {text}
    </span>
  );
}

function BigPlay({ show, label }: { show: boolean; label: string }) {
  return (
    <AnimatePresence>
      {show && (
        <motion.span
          initial={{ opacity: 0, scale: 0.7 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 1.3 }}
          transition={{ type: "spring", stiffness: 420, damping: 24 }}
          className="pointer-events-none absolute inset-0 z-10 grid place-items-center"
          aria-label={label}
        >
          <span className="grid size-14 place-items-center rounded-full bg-background/92 text-foreground shadow-soft transition-transform group-hover/clip:scale-105">
            <Play className="ml-0.5 size-6 fill-current" />
          </span>
        </motion.span>
      )}
    </AnimatePresence>
  );
}

function RealClip({ a, duration }: { a: Attachment; duration: number }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const [rate, setRate] = useState(1);
  const p = duration ? Math.min(1, t / duration) : 0;

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) {
      if (v.ended || (duration && v.currentTime >= duration - 0.05)) v.currentTime = 0;
      void v.play();
    } else v.pause();
  };

  return (
    <Frame>
      <video
        ref={ref}
        src={a.url}
        poster={a.poster}
        playsInline
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onTimeUpdate={(e) => setT(e.currentTarget.currentTime)}
        className="size-full object-contain"
      />
      <button type="button" onClick={toggle} aria-label={playing ? "Duraklat" : `Oynat: ${a.name}`} className="absolute inset-0 z-[5] cursor-pointer" />
      <Badge />
      <BigPlay show={!playing} label="Oynat" />
      <TimeChip text={playing || t ? clipTime(Math.max(0, duration - t)) : clipTime(duration)} />
      {/* Hız ve tam ekran: yalnızca üzerine gelince */}
      <span className="absolute top-2 right-2 z-10 flex gap-1 opacity-0 transition-opacity group-hover/clip:opacity-100 focus-within:opacity-100">
        <button
          type="button"
          onClick={() => {
            const next = RATES[(RATES.indexOf(rate) + 1) % RATES.length];
            setRate(next);
            if (ref.current) ref.current.playbackRate = next;
          }}
          aria-label="Oynatma hızı"
          className="h-7 rounded-full bg-background/88 px-2 font-mono text-[11px] font-semibold text-foreground backdrop-blur"
        >
          {rate}×
        </button>
        <button
          type="button"
          onClick={() => void ref.current?.requestFullscreen?.().catch(() => {})}
          aria-label="Tam ekran"
          className="grid size-7 place-items-center rounded-full bg-background/88 text-foreground backdrop-blur"
        >
          <Maximize2 className="size-3.5" />
        </button>
      </span>
      <Progress p={p} />
    </Frame>
  );
}

function Progress({ p, animate, seconds }: { p?: number; animate?: boolean; seconds?: number }) {
  return (
    <span className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-1 bg-background/20">
      {animate ? (
        <motion.span
          className="block h-full bg-primary"
          initial={{ width: "0%" }}
          animate={{ width: "100%" }}
          transition={{ duration: seconds, ease: "linear" }}
        />
      ) : (
        <span className="block h-full bg-primary" style={{ width: `${(p ?? 0) * 100}%`, transition: "width 120ms linear" }} />
      )}
    </span>
  );
}

/** Yenilemeden sonra: tarayıcıdaki geçici kayıt gitti, kapak resmi kaldı */
function PosterOnly({ a, duration }: { a: Attachment; duration: number }) {
  return (
    <Frame>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={a.poster} alt={a.name} className="size-full object-contain opacity-70" />
      <Badge />
      <TimeChip text={clipTime(duration)} />
      <span className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-foreground/80 to-transparent px-3 pt-6 pb-2.5 font-serif text-xs text-background italic">
        Kayıt bu oturumda oynatılabiliyordu
      </span>
    </Frame>
  );
}

/**
 * Örnek veri: gerçek video yok. Minik bir ekran çizilir; oynatınca imleç gezer,
 * "Kaydet"e tıklar ve sonsuz dönen yükleniyor simgesi çıkar — tam da şikâyet edilen şey.
 */
function DemoClip({ duration }: { duration: number }) {
  const reduce = useReducedMotion();
  const [run, setRun] = useState(0);
  const [playing, setPlaying] = useState(false);
  const d = Math.min(duration || 12, 12); // örnek kısa tutulur
  const click = 0.55;
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <Frame className="bg-background">
      <button
        type="button"
        onClick={() => {
          if (playing) return;
          setRun((n) => n + 1);
          setPlaying(true);
          timer.current = window.setTimeout(() => setPlaying(false), d * 1000);
        }}
        aria-label="Örnek ekran kaydını oynat"
        className="absolute inset-0 z-[5] cursor-pointer"
      />
      <svg viewBox="0 0 320 200" className="size-full" aria-hidden>
        {/* Pencere */}
        <rect width="320" height="200" fill="var(--background)" />
        <rect width="320" height="16" fill="var(--muted)" />
        {[10, 20, 30].map((x) => (
          <circle key={x} cx={x} cy="8" r="2.6" fill="var(--border)" />
        ))}
        <rect x="120" y="5" width="80" height="6" rx="3" fill="var(--card)" />
        {/* Kenar menü */}
        <rect y="16" width="62" height="184" fill="var(--card)" />
        <rect x="10" y="28" width="30" height="6" rx="3" fill="var(--primary)" opacity="0.75" />
        {[48, 62, 76, 90, 104].map((y, i) => (
          <rect key={y} x="10" y={y} width={i === 1 ? 40 : 34} height="5" rx="2.5" fill="var(--muted)" />
        ))}
        {/* İçerik: başlık + form */}
        <rect x="78" y="30" width="96" height="9" rx="4" fill="var(--foreground)" opacity="0.8" />
        <rect x="78" y="44" width="150" height="5" rx="2.5" fill="var(--muted)" />
        {[62, 92, 122].map((y) => (
          <g key={y}>
            <rect x="78" y={y} width="56" height="5" rx="2.5" fill="var(--muted-foreground)" opacity="0.45" />
            <rect x="78" y={y + 9} width="226" height="15" rx="5" fill="var(--card)" stroke="var(--border)" />
          </g>
        ))}
        {/* Kaydet düğmesi */}
        <rect x="214" y="150" width="66" height="20" rx="10" fill="var(--primary)" />
        <text x="247" y="163.5" textAnchor="middle" fontSize="8.5" fontWeight="600" fill="var(--primary-foreground)">
          Kaydet
        </text>
        {/* Sonsuz dönen yükleniyor */}
        <motion.g
          key={`spin-${run}`}
          initial={{ opacity: run ? 0 : 1 }}
          animate={run ? { opacity: [0, 0, 1] } : undefined}
          transition={{ duration: d, times: [0, click + 0.02, click + 0.05] }}
        >
          <motion.circle
            cx="198"
            cy="160"
            r="6"
            fill="none"
            stroke="var(--primary)"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeDasharray="26 12"
            style={{ transformOrigin: "198px 160px" }}
            animate={reduce ? undefined : { rotate: 360 }}
            transition={{ duration: 0.9, repeat: Infinity, ease: "linear" }}
          />
        </motion.g>
        {/* Tıklama halkası */}
        {run > 0 && (
          <motion.circle
            key={`ripple-${run}`}
            cx="247"
            cy="160"
            fill="none"
            stroke="var(--primary)"
            strokeWidth="2"
            initial={{ r: 0, opacity: 0 }}
            animate={{ r: [0, 0, 18], opacity: [0, 0.9, 0] }}
            transition={{ duration: d, times: [0, click, click + 0.08] }}
          />
        )}
        {/* İmleç */}
        <motion.g
          key={`cur-${run}`}
          initial={{ x: run ? 120 : 240, y: run ? 70 : 158 }}
          animate={
            run && !reduce
              ? {
                  x: [120, 160, 196, 240, 240, 244, 236, 240],
                  y: [70, 96, 126, 158, 158, 154, 160, 158],
                }
              : undefined
          }
          transition={{ duration: d, times: [0, 0.18, 0.36, click - 0.04, click + 0.1, 0.75, 0.88, 1], ease: "easeInOut" }}
        >
          <path d="M0 0 L0 13 L3.4 9.8 L6 15.5 L8.2 14.5 L5.7 9 L10.2 9 Z" fill="var(--foreground)" stroke="var(--background)" strokeWidth="1.2" />
        </motion.g>
      </svg>
      <Badge />
      <BigPlay show={!playing} label="Oynat" />
      <TimeChip text={clipTime(duration || d)} />
      {run > 0 ? <Progress key={run} animate={playing} p={playing ? 0 : 1} seconds={d} /> : <Progress p={0} />}
    </Frame>
  );
}
