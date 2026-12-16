"use client";

import { motion } from "motion/react";
import { Crown, Hand, MicOff, MonitorUp } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import type { Participant } from "../protocol";
import { colorFor } from "../protocol";
import { useLevels, useMeetStore, type Quality } from "../store";

/** MediaStream'i <video>'ya bağlar */
export function StreamVideo({
  stream,
  muted = true,
  mirror,
  className,
  fit = "cover",
}: {
  stream: MediaStream;
  muted?: boolean;
  mirror?: boolean;
  className?: string;
  fit?: "cover" | "contain";
}) {
  const ref = useRef<HTMLVideoElement>(null);
  // Görüntü karesi gelene kadar gizli kalır (altındaki avatar görünür; siyah kutu olmaz)
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (el.srcObject !== stream) el.srcObject = stream;
    void el.play().catch(() => {});
  }, [stream]);
  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted={muted}
      onPlaying={(e) => setReady(e.currentTarget.videoWidth > 0)}
      onResize={(e) => setReady(e.currentTarget.videoWidth > 0)}
      onEmptied={() => setReady(false)}
      className={cn(
        "size-full transition-opacity duration-300",
        fit === "cover" ? "object-cover" : "object-contain",
        mirror && "-scale-x-100",
        !ready && "opacity-0",
        className,
      )}
    />
  );
}

export function useLevel(sid: string) {
  return useLevels((s) => s.levels[sid] ?? 0);
}

/** Katılımcının görüntüsü: kamera akışı ya da sesle dalgalanan avatar */
export function useParticipantMedia(p: Participant) {
  const mySid = useMeetStore((s) => s.sid);
  const localCam = useMeetStore((s) => s.localCam);
  const localScreen = useMeetStore((s) => s.localScreen);
  const remote = useMeetStore((s) => s.remote[p.sid]);
  const self = p.sid === mySid;
  const cam = self ? localCam : p.streams.cam ? remote?.[p.streams.cam] : undefined;
  const screen = self ? localScreen : p.streams.screen ? remote?.[p.streams.screen] : undefined;
  return { self, cam: p.camera ? (cam ?? null) : null, screen: p.sharing ? (screen ?? null) : null };
}

export function Tile({
  p,
  hostSid,
  compact,
  className,
}: {
  p: Participant;
  hostSid: string;
  compact?: boolean;
  className?: string;
}) {
  const level = useLevel(p.sid);
  const { self, cam } = useParticipantMedia(p);
  const speaking = level > 0.12 && !p.muted;
  const color = colorFor(p.userId);
  const first = p.name.split(" ")[0];

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.92 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.92 }}
      transition={{ type: "spring", stiffness: 320, damping: 30 }}
      data-tile={p.sid}
      className={cn(
        "group relative isolate overflow-hidden rounded-[1.4rem] bg-[var(--meet-tile)] ring-1 ring-[var(--meet-line)] transition-shadow duration-200",
        speaking && "shadow-[0_0_0_2px_var(--meet-speak),0_0_40px_-6px_var(--meet-speak)]",
        className,
      )}
    >
      {/* Arka plan: kişinin renginden yumuşak ışık */}
      <div
        className="absolute inset-0 -z-10 opacity-60"
        style={{
          background: `radial-gradient(120% 90% at 50% 110%, color-mix(in srgb, ${color} 38%, transparent), transparent 60%), linear-gradient(160deg, var(--meet-tile-2), var(--meet-tile))`,
        }}
      />

      {/* Avatar her zaman altta; kamera görüntüsü kare gelince üstüne biner */}
      {cam && <StreamVideo stream={cam} mirror={self} className="absolute inset-0 z-[1]" />}
      {
        <div className="grid size-full place-items-center">
          <div className="relative">
            {/* Ses halkaları */}
            {[0, 1].map((i) => (
              <span
                key={i}
                className="absolute inset-0 rounded-full transition-transform duration-100 ease-out"
                style={{
                  transform: `scale(${1 + (speaking ? level * (0.35 + i * 0.3) : 0)})`,
                  background: `color-mix(in srgb, ${color} ${i ? 14 : 26}%, transparent)`,
                  boxShadow: speaking
                    ? `0 0 0 2px color-mix(in srgb, var(--meet-speak) ${60 - i * 30}%, transparent)`
                    : undefined,
                }}
              />
            ))}
            <Avatar
              name={p.name}
              size={compact ? "lg" : "2xl"}
              className={cn("relative ring-4 ring-[var(--meet-tile)]", !compact && "size-20 sm:size-24 lg:size-28")}
            />
          </div>
        </div>
      }

      {/* Üst rozetler (kamera görüntüsünün üstünde kalır) */}
      <div className="absolute top-2.5 left-2.5 z-[2] flex gap-1.5">
        {p.hand && (
          <motion.span
            initial={{ scale: 0, rotate: -30 }}
            animate={{ scale: 1, rotate: [0, -14, 10, -6, 0] }}
            transition={{ rotate: { repeat: Infinity, duration: 1.6, repeatDelay: 0.8 } }}
            className="grid size-8 place-items-center rounded-full bg-[var(--meet-speak)] text-[#2a1408] shadow-lg"
            title="Söz istiyor"
          >
            <Hand className="size-4" />
          </motion.span>
        )}
        {p.sharing && (
          <span
            className="flex h-7 items-center gap-1 rounded-full bg-black/45 px-2 text-[11px] font-medium text-[var(--meet-ink)] backdrop-blur"
            title="Ekran paylaşıyor"
          >
            <MonitorUp className="size-3.5" /> {compact ? "" : "Paylaşıyor"}
          </span>
        )}
      </div>

      {/* Ad etiketi (kamera görüntüsünün üstünde kalır) */}
      <div className="absolute inset-x-2.5 bottom-2.5 z-[2] flex items-center gap-1.5">
        <span className="flex min-w-0 items-center gap-1.5 rounded-full bg-black/45 py-1 pr-2.5 pl-2 text-xs font-medium text-[var(--meet-ink)] backdrop-blur-md">
          {p.sid === hostSid && <Crown className="size-3.5 shrink-0 text-[var(--meet-speak)]" aria-label="Yönetici" />}
          <span className="truncate">{self ? `${first} (sen)` : compact ? first : p.name}</span>
        </span>
        {p.muted && (
          <span
            className="grid size-6 shrink-0 place-items-center rounded-full bg-[var(--meet-danger)]/90 text-white"
            title="Mikrofon kapalı"
          >
            <MicOff className="size-3.5" />
          </span>
        )}
      </div>
    </motion.div>
  );
}

export function Elapsed({ since, className }: { since: number; className?: string }) {
  const [now, setNow] = useState(since);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  const sec = Math.max(0, Math.floor((now - since) / 1000));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    <span className={cn("font-mono tabular-nums", className)}>
      {h ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`}
    </span>
  );
}

export function QualityBars({ q, className }: { q: Quality; className?: string }) {
  const n = q === "good" ? 3 : q === "fair" ? 2 : q === "poor" ? 1 : 0;
  const label = { good: "Bağlantı iyi", fair: "Bağlantı orta", poor: "Bağlantı zayıf", unknown: "Bağlanıyor…" }[q];
  return (
    <span className={cn("flex items-end gap-[3px]", className)} title={label} aria-label={label}>
      {[1, 2, 3].map((i) => (
        <span
          key={i}
          className={cn(
            "w-[3px] rounded-full transition-colors",
            i <= n
              ? q === "poor"
                ? "bg-[var(--meet-danger)]"
                : q === "fair"
                  ? "bg-[var(--meet-speak)]"
                  : "bg-success"
              : "bg-white/20",
          )}
          style={{ height: 4 + i * 3 }}
        />
      ))}
    </span>
  );
}

/** Mikrofon seviye çubuğu (bekleme ekranı) */
export function MicMeter({ sid }: { sid: string }) {
  const level = useLevel(sid);
  return (
    <div className="flex h-5 items-end gap-[3px]" aria-hidden>
      {Array.from({ length: 14 }, (_, i) => {
        const on = level * 14 > i;
        return (
          <span
            key={i}
            className={cn(
              "w-1.5 rounded-full transition-all duration-75",
              on ? (i > 10 ? "bg-primary" : "bg-success") : "bg-muted-foreground/20",
            )}
            style={{ height: 6 + (i % 4) * 3 }}
          />
        );
      })}
    </div>
  );
}
