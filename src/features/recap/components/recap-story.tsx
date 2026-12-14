"use client";

import { AnimatePresence, motion, useMotionValue, useTransform, type MotionValue } from "motion/react";
import { ChevronLeft, ChevronRight, Pause, Play, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/stores/workspace";
import type { Recap } from "../data";
import { recapText } from "../data";
import { SLIDES } from "./slides";

const DURATION = 6000;
const noop = () => () => {};

/** Tam ekran, hikâye tarzı özet oynatıcı (portal ile body'ye). */
export function RecapStory({ open, recap, onClose }: { open: boolean; recap: Recap | null; onClose: () => void }) {
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>{open && recap && <Story key="story" recap={recap} onClose={onClose} />}</AnimatePresence>,
    document.body,
  );
}

function Story({ recap, onClose }: { recap: Recap; onClose: () => void }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [run, setRun] = useState(0);
  const [dir, setDir] = useState(1);
  const progress = useMotionValue(0);
  const elapsed = useRef(0);
  const toast = useWorkspace((s) => s.toast);
  const last = SLIDES.length - 1;

  const go = useCallback(
    (to: number) => {
      if (to < 0) {
        elapsed.current = 0;
        progress.set(0);
        setRun((r) => r + 1);
        return;
      }
      if (to > last) return;
      setDir(to >= index ? 1 : -1);
      setIndex(to);
    },
    [index, last, progress],
  );

  // Sayaç: duraklatılabilir, son sahnede durur
  useEffect(() => {
    elapsed.current = 0;
    progress.set(0);
  }, [index, run, progress]);

  useEffect(() => {
    if (paused) return;
    let raf = 0;
    let prev = performance.now();
    const tick = (t: number) => {
      elapsed.current += t - prev;
      prev = t;
      const p = Math.min(elapsed.current / DURATION, 1);
      progress.set(p);
      if (p >= 1) {
        if (index < last) {
          setDir(1);
          setIndex((i) => i + 1);
        }
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [paused, index, run, last, progress]);

  // Klavye + kaydırma kilidi
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") go(index + 1);
      else if (e.key === "ArrowLeft") go(index - 1);
      else if (e.key === " ") {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [go, index, onClose]);

  // Dokunma: kısa dokunuş = ileri/geri, basılı tut = duraklat, kaydır = geç / aşağı = kapat
  const press = useRef<{ x: number; y: number; held: boolean; timer: number } | null>(null);
  const onDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("[data-no-nav]")) return;
    const timer = window.setTimeout(() => {
      if (press.current) press.current.held = true;
      setPaused(true);
    }, 220);
    press.current = { x: e.clientX, y: e.clientY, held: false, timer };
  };
  const onUp = (e: React.PointerEvent) => {
    const p = press.current;
    press.current = null;
    if (!p) return;
    clearTimeout(p.timer);
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (p.held) {
      setPaused(false);
      if (Math.abs(dx) < 50 && dy < 90) return;
    }
    if (dy > 90 && Math.abs(dy) > Math.abs(dx)) return onClose();
    if (Math.abs(dx) > 50) return go(dx < 0 ? index + 1 : index - 1);
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    go(e.clientX - rect.left < rect.width / 3 ? index - 1 : index + 1);
  };
  const onCancel = () => {
    if (press.current) clearTimeout(press.current.timer);
    press.current = null;
    setPaused(false);
  };

  const replay = () => {
    setDir(-1);
    setIndex(0);
    setRun((r) => r + 1);
  };
  const share = async () => {
    try {
      await navigator.clipboard.writeText(recapText(recap));
      toast("Özet panoya kopyalandı — istediğin yere yapıştır", "success");
    } catch {
      toast("Kopyalanamadı, tarayıcı izin vermedi");
    }
  };

  const Slide = SLIDES[index];

  return (
    <motion.div
      role="dialog"
      aria-modal
      aria-label={`${recap.title} özeti`}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 backdrop-blur-md"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      {/* Masaüstü yan oklar */}
      <button
        onClick={() => go(index - 1)}
        aria-label="Önceki"
        className="absolute left-[calc(50%-min(44dvh,390px)/2-4.5rem)] hidden size-11 place-items-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 sm:grid"
      >
        <ChevronLeft className="size-5" />
      </button>
      <button
        onClick={() => go(index + 1)}
        disabled={index === last}
        aria-label="Sonraki"
        className="absolute right-[calc(50%-min(44dvh,390px)/2-4.5rem)] hidden size-11 place-items-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 disabled:opacity-30 sm:grid"
      >
        <ChevronRight className="size-5" />
      </button>

      <motion.div
        initial={{ scale: 0.92, y: 30, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        exit={{ scale: 0.94, y: 30, opacity: 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
        className="relative h-dvh w-full touch-none overflow-hidden select-none sm:h-[min(88dvh,780px)] sm:w-[min(44dvh,390px)] sm:rounded-[2rem] sm:shadow-2xl"
        onPointerDown={onDown}
        onPointerUp={onUp}
        onPointerCancel={onCancel}
        onPointerLeave={(e) => press.current && onUp(e)}
      >
        <AnimatePresence initial={false} custom={dir} mode="popLayout">
          <motion.div
            key={`${index}-${run}`}
            custom={dir}
            className="absolute inset-0"
            variants={{
              enter: (d: number) => ({ x: d > 0 ? "30%" : "-30%", opacity: 0, scale: 0.96 }),
              center: { x: 0, opacity: 1, scale: 1 },
              exit: (d: number) => ({ x: d > 0 ? "-20%" : "20%", opacity: 0, scale: 0.96 }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ type: "spring", stiffness: 260, damping: 32 }}
          >
            <Slide recap={recap} paused={paused} onReplay={replay} onShare={share} />
          </motion.div>
        </AnimatePresence>

        {/* Üst: ilerleme çubukları + kontroller */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 bg-gradient-to-b from-black/30 to-transparent px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-6">
          <div className="flex gap-1">
            {SLIDES.map((_, i) => (
              <Bar key={i} state={i < index ? "done" : i > index ? "todo" : "now"} progress={progress} />
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2 text-white">
            <span className="grid size-7 place-items-center rounded-full bg-white/20 font-display text-sm font-bold">G</span>
            <span className="text-sm font-semibold">Günce</span>
            <span className="text-xs opacity-75">· {recap.title}</span>
            <div className="pointer-events-auto ml-auto flex items-center gap-1" data-no-nav>
              <button
                onClick={() => setPaused((p) => !p)}
                aria-label={paused ? "Devam et" : "Duraklat"}
                className="grid size-8 place-items-center rounded-full transition-colors hover:bg-white/15"
              >
                {paused ? <Play className="size-4 fill-current" /> : <Pause className="size-4 fill-current" />}
              </button>
              <button
                onClick={onClose}
                aria-label="Kapat"
                className="grid size-8 place-items-center rounded-full transition-colors hover:bg-white/15"
              >
                <X className="size-5" />
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

function Bar({ state, progress }: { state: "done" | "now" | "todo"; progress: MotionValue<number> }) {
  const width = useTransform(progress, (p) => `${p * 100}%`);
  return (
    <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/30">
      <motion.div
        className={cn("h-full rounded-full bg-white")}
        style={{ width: state === "now" ? width : state === "done" ? "100%" : "0%" }}
      />
    </div>
  );
}

