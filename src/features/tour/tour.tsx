"use client";

import { AnimatePresence, motion } from "motion/react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useIntroReady, useMounted } from "@/components/brand/intro";
import { useShell } from "@/components/shell/shell-context";
import { useIsDesktop } from "@/hooks/use-media";
import { firstName } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Mascot } from "./mascot";
import { stepsFor, type TourStep } from "./steps";
import { TOUR_DONE_KEY, useTour } from "./store";

/* ────────────────────────────────────────────────────────────────────────────
 * İlk rehber: Güni, ekranı karartıp sırayla parçaları aydınlatır ve anlatır.
 * İlk kez panele gelince kendiliğinden açılır (açılış animasyonu bittikten sonra);
 * profil menüsünden ve Ctrl K'dan yeniden başlatılabilir.
 * ──────────────────────────────────────────────────────────────────────────── */

type Box = { x: number; y: number; w: number; h: number };

const PAD = 6;
const GAP = 20;
const MARGIN = 12;

export function TourProvider() {
  const pathname = usePathname();
  const intro = useIntroReady();
  const status = useTour((s) => s.status);
  const mounted = useMounted();

  // İlk ziyaret: panelde, açılış animasyonundan sonra
  useEffect(() => {
    if (pathname !== "/panel") return;
    let done = false;
    try {
      done = localStorage.getItem(TOUR_DONE_KEY) === "1";
    } catch {}
    if (done) return;
    useTour.getState().setPending();
    if (!intro) return;
    const t = setTimeout(() => {
      if (useTour.getState().status === "pending") useTour.getState().start();
    }, 900);
    return () => {
      clearTimeout(t);
      // Açılmadan sayfadan çıkıldıysa beklemeyi bırak (hatırlatma kartı takılmasın)
      if (useTour.getState().status === "pending") useTour.setState({ status: "idle" });
    };
  }, [pathname, intro]);

  if (!mounted) return null;
  return createPortal(<AnimatePresence>{status === "open" && <Tour key="tour" />}</AnimatePresence>, document.body);
}

/* ─── Hedefleri ölç ───────────────────────────────────────────────────────── */

function measure(ids: string[] | undefined): Box[] {
  if (!ids?.length) return [];
  const out: Box[] = [];
  for (const id of ids) {
    const els = document.querySelectorAll<HTMLElement>(`[data-tour="${id}"]`);
    for (const el of els) {
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      if (r.bottom < 0 || r.top > window.innerHeight || r.right < 0 || r.left > window.innerWidth) continue;
      out.push({ x: r.left - PAD, y: r.top - PAD, w: r.width + PAD * 2, h: r.height + PAD * 2 });
      break;
    }
  }
  return merge(out);
}

/** Birbirine değen hedefler tek delik olsun (yan yana menü satırları) */
function merge(list: Box[]): Box[] {
  const out: Box[] = [];
  for (const b of list) {
    const hit = out.find(
      (o) => b.x < o.x + o.w + 4 && o.x < b.x + b.w + 4 && b.y < o.y + o.h + 4 && o.y < b.y + b.h + 4,
    );
    if (!hit) {
      out.push({ ...b });
      continue;
    }
    const u = union([hit, b]);
    Object.assign(hit, u);
  }
  return out;
}

function useTargets(step: TourStep | undefined, desktop: boolean) {
  const ids = step ? (desktop ? step.desktop : step.mobile) : undefined;
  const key = ids?.join(",") ?? "";
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [view, setView] = useState({ w: 0, h: 0 });

  useLayoutEffect(() => {
    const list = key ? key.split(",") : [];
    // Kaydırılabilir menüdeki hedef görünür olsun
    if (list.length) {
      const el = document.querySelector<HTMLElement>(`[data-tour="${list[0]}"]`);
      el?.scrollIntoView({ block: "nearest" });
    }
    let last = "";
    const run = () => {
      const next = measure(list);
      const v = { w: window.innerWidth, h: window.innerHeight };
      const sig = JSON.stringify([next, v]);
      if (sig === last) return;
      last = sig;
      setBoxes(next);
      setView(v);
    };
    run();
    // Düzen kayabilir (animasyonlar, yazı tipleri) — rehber açıkken hafif yoklama
    const id = setInterval(run, 200);
    window.addEventListener("resize", run);
    return () => {
      clearInterval(id);
      window.removeEventListener("resize", run);
    };
  }, [key]);

  return { boxes, view };
}

/* ─── Balonun yeri ────────────────────────────────────────────────────────── */

function placeBubble(boxes: Box[], view: { w: number; h: number }, bw: number, bh: number, desktop: boolean) {
  const clampX = (x: number) => Math.min(Math.max(MARGIN, x), view.w - bw - MARGIN);
  const clampY = (y: number) => Math.min(Math.max(MARGIN + 60, y), view.h - bh - MARGIN);
  if (!boxes.length) return { x: clampX((view.w - bw) / 2), y: clampY((view.h - bh) / 2 + 20) };

  const u = union(boxes);
  const cy = u.y + u.h / 2;
  if (!desktop) {
    const below = u.y + u.h + GAP + 56;
    const above = u.y - GAP - bh;
    const y = cy > view.h / 2 ? above : below;
    return { x: clampX((view.w - bw) / 2), y: clampY(y) };
  }
  if (u.x + u.w + GAP + bw <= view.w - MARGIN) return { x: u.x + u.w + GAP, y: clampY(cy - bh / 2) };
  if (u.x - GAP - bw >= MARGIN) return { x: u.x - GAP - bw, y: clampY(cy - bh / 2) };
  const cx = u.x + u.w / 2 - bw / 2;
  if (u.y + u.h + GAP + 56 + bh <= view.h - MARGIN) return { x: clampX(cx), y: u.y + u.h + GAP + 56 };
  return { x: clampX(cx), y: clampY(u.y - GAP - bh) };
}

function union(b: Box[]): Box {
  const x = Math.min(...b.map((r) => r.x));
  const y = Math.min(...b.map((r) => r.y));
  const r = Math.max(...b.map((q) => q.x + q.w));
  const btm = Math.max(...b.map((q) => q.y + q.h));
  return { x, y, w: r - x, h: btm - y };
}

/* ─── Rehber ──────────────────────────────────────────────────────────────── */

function Tour() {
  const { viewer, modules } = useShell();
  const desktop = useIsDesktop();
  const reduce = useReducedMotion();
  const maskId = useId().replace(/:/g, "");
  const steps = useMemo(() => stepsFor(viewer.role, !desktop, modules), [viewer.role, desktop, modules]);
  const raw = useTour((s) => s.step);
  const go = useTour((s) => s.go);
  const finish = useTour((s) => s.finish);
  const i = Math.min(raw, steps.length - 1);
  const step = steps[i];
  const last = i === steps.length - 1;

  const { boxes, view } = useTargets(step, desktop);
  const bubble = useRef<HTMLDivElement>(null);
  const [bh, setBh] = useState(230);
  const ready = view.w > 0 && !!step;
  const bw = desktop ? 360 : Math.max(260, view.w - MARGIN * 2);

  useLayoutEffect(() => {
    const el = bubble.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBh(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ready]);

  const next = useCallback(() => (last ? finish() : go(i + 1)), [last, finish, go, i]);
  const back = useCallback(() => i > 0 && go(i - 1), [go, i]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        finish();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        next();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        back();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [next, back, finish]);

  // Sonraki düğmesi odakta olsun (Enter ile ilerlenebilir)
  const nextBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    nextBtn.current?.focus({ preventScroll: true });
  }, [i]);

  if (!view.w || !step) return null;

  const pos = placeBubble(boxes, view, bw, bh, desktop);
  // Güni'nin kolu hedefi göstersin
  // Hedefsiz adımlarda Güni balonun ortasında, daha büyük
  const centered = !boxes.length;
  const msize = centered ? 104 : 84;
  const mleft = centered ? bw / 2 - msize / 2 : 14;
  const mtop = centered ? -msize + 26 : -52;
  const mascotCx = pos.x + mleft + msize / 2;
  const mascotCy = pos.y + mtop + msize / 2;
  const u = boxes.length ? union(boxes) : null;
  const angle = u ? (Math.atan2(u.y + u.h / 2 - mascotCy, u.x + u.w / 2 - mascotCx) * 180) / Math.PI : 0;
  const mood = step.mood === "point" && !u ? "happy" : step.mood;
  // Ortada (hedefsiz) adımlarda delik ekranın ortasında küçülür
  const holes: Box[] = boxes.length ? boxes : [{ x: view.w / 2, y: view.h / 2, w: 0, h: 0 }];
  const spring = reduce ? { duration: 0 } : { type: "spring" as const, stiffness: 260, damping: 30 };
  const name = firstName(viewer.name);

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Günce rehberi"
      className="fixed inset-0 z-[95]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* Karartma + aydınlatılan delikler */}
      <svg className="absolute inset-0 h-full w-full" aria-hidden>
        <defs>
          <mask id={`tour-${maskId}`}>
            <rect width="100%" height="100%" fill="white" />
            {holes.map((b, k) => (
              <motion.rect
                key={k}
                initial={false}
                animate={{ x: b.x, y: b.y, width: b.w, height: b.h, rx: Math.min(16, b.h / 2) }}
                transition={spring}
                fill="black"
              />
            ))}
          </mask>
        </defs>
        <rect
          width="100%"
          height="100%"
          mask={`url(#tour-${maskId})`}
          style={{ fill: "rgb(var(--shadow-color) / 0.58)" }}
        />
        {boxes.map((b, k) => (
          <motion.rect
            key={k}
            initial={false}
            animate={{ x: b.x, y: b.y, width: b.w, height: b.h, rx: Math.min(16, b.h / 2) }}
            transition={spring}
            fill="none"
            strokeWidth="2"
            style={{ stroke: "var(--sunset-1)" }}
          />
        ))}
        {/* Nabız gibi atan halka */}
        {!reduce &&
          boxes.map((b, k) => (
            <motion.rect
              key={`p-${k}-${step.id}`}
              x={b.x}
              y={b.y}
              width={b.w}
              height={b.h}
              rx={Math.min(16, b.h / 2)}
              fill="none"
              strokeWidth="2"
              style={{ stroke: "var(--sunset-1)", transformBox: "fill-box", transformOrigin: "center" }}
              initial={{ opacity: 0.7, scale: 1 }}
              animate={{ opacity: 0, scale: 1.12 }}
              transition={{ duration: 1.6, repeat: Infinity, delay: 0.4 }}
            />
          ))}
      </svg>

      {/* Balon */}
      <motion.div
        ref={bubble}
        className="absolute top-0 left-0"
        style={{ width: bw }}
        initial={{ x: pos.x, y: pos.y + 16, opacity: 0 }}
        animate={{ x: pos.x, y: pos.y, opacity: 1 }}
        transition={spring}
      >
        <motion.div className="absolute z-10" initial={false} animate={{ left: mleft, top: mtop }} transition={spring}>
          <Mascot mood={mood} size={msize} pointAngle={angle} />
        </motion.div>
        <div className="relative overflow-hidden rounded-3xl border border-border bg-popover shadow-[0_30px_80px_-20px_rgb(var(--shadow-color)/0.5)]">
          {/* İlerleme */}
          <div className="absolute inset-x-0 top-0 h-1 bg-muted">
            <motion.div
              className="h-full rounded-r-full"
              style={{ background: "linear-gradient(90deg, var(--sunset-4), var(--sunset-2), var(--sunset-1))" }}
              initial={false}
              animate={{ width: `${((i + 1) / steps.length) * 100}%` }}
              transition={{ duration: 0.4 }}
            />
          </div>

          <div className={cn("px-5 pb-4", centered ? "pt-14" : "pt-10")}>
            <div className={cn("flex items-baseline justify-between gap-3", !centered && "pl-[5.25rem]")}>
              <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Güni anlatıyor</p>
              <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
                {i + 1}/{steps.length}
              </p>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={step.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
              >
                <h2 className="mt-3 font-display text-lg leading-snug font-semibold tracking-tight">
                  {step.title.replace("{ad}", name)}
                </h2>
                <Typewriter
                  text={((!desktop && step.mobileText) || step.text).replace("{ad}", name)}
                  instant={!!reduce}
                />
                {step.keys && (
                  <div className="mt-3 flex items-center gap-1.5">
                    {step.keys.map((k, n) => (
                      <span key={k} className="flex items-center gap-1.5">
                        {n > 0 && <span className="text-muted-foreground">+</span>}
                        <kbd className="shadow-soft rounded-lg border border-b-[3px] border-border bg-card px-2.5 py-1 font-mono text-sm font-semibold">
                          {k}
                        </kbd>
                      </span>
                    ))}
                  </div>
                )}
              </motion.div>
            </AnimatePresence>

            <div className="mt-4 flex items-center gap-2">
              {!last && (
                <button
                  onClick={finish}
                  className="mr-auto rounded-lg px-1 py-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
                >
                  Turu atla
                </button>
              )}
              {last && <span className="mr-auto" />}
              {i > 0 && (
                <button
                  onClick={back}
                  aria-label="Geri"
                  className="flex h-9 items-center gap-1 rounded-full px-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <ArrowLeft className="size-3.5" />
                  Geri
                </button>
              )}
              <button
                ref={nextBtn}
                onClick={next}
                className="flex h-9 items-center gap-1.5 rounded-full px-4 text-sm font-medium text-brand-foreground shadow-[0_8px_20px_-8px_var(--primary)] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-popover"
                style={{ background: "linear-gradient(135deg, var(--sunset-2), var(--sunset-1))" }}
              >
                {i === 0 ? "Başlayalım" : last ? "Haydi başla" : "İleri"}
                {!last && <ArrowRight className="size-3.5" />}
              </button>
            </div>
          </div>
        </div>
      </motion.div>

      {step.confetti && !reduce && <Confetti w={view.w} h={view.h} />}
    </motion.div>
  );
}

/* ─── Daktilo ─────────────────────────────────────────────────────────────── */

function Typewriter({ text, instant }: { text: string; instant: boolean }) {
  const [n, setN] = useState(instant ? text.length : 0);
  useEffect(() => {
    if (instant) return;
    const id = setInterval(() => {
      setN((c) => {
        if (c >= text.length) {
          clearInterval(id);
          return c;
        }
        return c + 2;
      });
    }, 22);
    return () => clearInterval(id);
  }, [text, instant]);
  const done = n >= text.length;
  return (
    <p
      onClick={() => setN(text.length)}
      className={cn("relative mt-1.5 text-sm leading-relaxed text-muted-foreground", !done && "cursor-pointer")}
      title={done ? undefined : "Hepsini göster"}
    >
      {/* Yer tutucu: balonun boyu yazarken zıplamasın */}
      <span className="invisible">{text}</span>
      <span className="absolute inset-0">
        {text.slice(0, n)}
        {!done && <span className="ml-0.5 inline-block h-3.5 w-[2px] translate-y-0.5 animate-pulse bg-primary" />}
      </span>
    </p>
  );
}

/* ─── Konfeti ─────────────────────────────────────────────────────────────── */

const CONFETTI_COLORS = [
  "var(--sunset-1)",
  "var(--sunset-2)",
  "var(--sunset-3)",
  "var(--success)",
  "var(--warning)",
  "var(--info)",
];

/** Kararlı sözde rastgele (çizimde Math.random yok) */
const rnd = (n: number) => {
  const x = Math.sin(n * 9301 + 49297) * 233280;
  return x - Math.floor(x);
};

function Confetti({ w, h }: { w: number; h: number }) {
  const pieces = Array.from({ length: 42 }, (_, k) => ({
    x: rnd(k) * w,
    drift: (rnd(k + 100) - 0.5) * 160,
    rot: rnd(k + 200) * 720 - 360,
    delay: rnd(k + 300) * 0.5,
    dur: 2.2 + rnd(k + 400) * 1.4,
    size: 6 + rnd(k + 500) * 6,
    round: rnd(k + 600) > 0.6,
    color: CONFETTI_COLORS[k % CONFETTI_COLORS.length],
  }));
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {pieces.map((p, k) => (
        <motion.span
          key={k}
          className={cn("absolute top-0 block", p.round ? "rounded-full" : "rounded-[2px]")}
          style={{ left: p.x, width: p.size, height: p.round ? p.size : p.size * 0.45, background: p.color }}
          initial={{ y: -20, x: 0, rotate: 0, opacity: 1 }}
          animate={{ y: h + 40, x: p.drift, rotate: p.rot, opacity: [1, 1, 0.8] }}
          transition={{ duration: p.dur, delay: p.delay, ease: [0.2, 0.6, 0.4, 1] }}
        />
      ))}
    </div>
  );
}
