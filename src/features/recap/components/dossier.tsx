"use client";

import { AnimatePresence, animate, motion, motionValue, useMotionTemplate, useMotionValue, useSpring, useTransform, type MotionValue } from "motion/react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { Camera, Check, ChevronLeft, ChevronRight, Copy, Eraser, Highlighter, PenLine, Send, Trash2, Undo2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { GunceMark } from "@/components/brand/gunce-logo";
import { useShell } from "@/components/shell/shell-context";
import { Avatar } from "@/components/ui/avatar";
import { firstName } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { User } from "@/server/types";
import { useWorkspace } from "@/stores/workspace";
import { recapText, type Recap } from "../data";
import { noteKey, useRecapNotes, type InkToken, type Stroke } from "../notes";
import { capturePage, dmThreadFor, downloadBlob, sendSnapshotToChat, snapshotName } from "../snapshot";
import { PAGES, periodRange, Sheet, type PageDef, type PageProps } from "./pages";
import { PenLayer, type DrawTool } from "./pen-layer";

/**
 * Özet dosyası: masada buzlu, kiremit renkli plastik bir klasör.
 * Mührü kırılır, kapak sırtından döner, içindeki kâğıtlar gerçek bir dosya gibi tek tek çevrilir.
 * Kalemle sayfaya not düşülür, sayfanın fotoğrafı indirilir ya da sohbette birine gönderilir.
 *
 * 3B sıralama: her yaprak "rotateY(açı) translateZ(z)" alır. Düz dururken z büyük olan üstte,
 * sola çevrilince (-180°) aynı z ters döner; son çevrilen yaprak solda en üstte kalır.
 *
 * Firefox (Zen dahil) bu 3B derinlik sıralamasını her zaman yapmaz; katmanları yazıldıkları sırayla
 * üst üste koyar. Bu yüzden sıra ayrıca z-index ile de verilir: sağdaki yapraklarda önce gelen üstte,
 * soldakilerde son çevrilen üstte. Saydamlık ve "mix-blend" 3B'yi düzleştirdiği için kullanılmaz.
 */

/** Ön yüzlerin "boş" dönüşümü (bkz. Firefox notu) */
const FACE = "rotateY(0deg) translateZ(0.01px)";
/** z-index katmanları: arka panel < deste < sol yığın < sağ yığın < kapak (sağda) < mühür */
const LAYER = { back: 1, deck: 2, coverLeft: 5, left: 10, right: 100, coverRight: 200, seal: 300 };

const N = PAGES.length;
/** Yapraklar arası 3B aralık (px) */
const Z = 0.8;
/** Sayfa oranı (yükseklik / genişlik) */
const RATIO = 1.38;
const EMPTY: Stroke[] = [];
const COVER_Z = (N + 1.5) * Z;

const INKS: { id: InkToken; label: string }[] = [
  { id: "paper-ink", label: "Mürekkep" },
  { id: "chart-1", label: "Kiremit" },
  { id: "chart-3", label: "Deniz mavisi" },
  { id: "chart-4", label: "Yaprak yeşili" },
];

const DESK =
  "radial-gradient(120% 85% at 50% 40%, color-mix(in srgb, var(--sunset-1) 15%, transparent), transparent 62%), radial-gradient(var(--desk-dot) 1px, transparent 1.5px) 0 0 / 22px 22px, var(--desk)";
/** Kapağın dışı: ışığı geçiren kiremit plastik */
const PLASTIC =
  "linear-gradient(158deg, color-mix(in srgb, var(--sunset-1) 72%, transparent) 0%, color-mix(in srgb, var(--sunset-2) 80%, transparent) 46%, color-mix(in srgb, var(--sunset-4) 90%, transparent) 100%)";
/** Kapağın ve arka panelin içi: masanın rengi plastiğin altından seçilir */
const INSIDE =
  "linear-gradient(200deg, color-mix(in srgb, var(--sunset-2) 70%, var(--desk)) 0%, color-mix(in srgb, var(--sunset-4) 66%, var(--desk)) 100%)";
/** Plastiğin buzlu dokusu (üretilmiş gürültü, dış görsel yok) */
const GRAIN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .55 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`;
const EMBOSS = "drop-shadow(0 1px 0 rgb(255 255 255 / 0.32)) drop-shadow(0 -1px 0 rgb(0 0 0 / 0.22))";

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const noop = () => () => {};

export function RecapDossier({
  open,
  recap,
  users,
  onClose,
}: {
  open: boolean;
  recap: Recap | null;
  users: User[];
  onClose: () => void;
}) {
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>{open && recap && <Dossier key="dossier" recap={recap} users={users} onClose={onClose} />}</AnimatePresence>,
    document.body,
  );
}

function useViewport() {
  const [vp, setVp] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  useEffect(() => {
    const on = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return vp;
}

type Hist = { kind: "add"; key: string; id: string } | { kind: "restore"; items: { key: string; strokes: Stroke[] }[] };

function Dossier({ recap, users, onClose }: { recap: Recap; users: User[]; onClose: () => void }) {
  const { viewer, now } = useShell();
  const router = useRouter();
  const toast = useWorkspace((s) => s.toast);
  const reduce = !!useReducedMotion();

  /* ─── Ölçüler: sayfa genişliği ekrandan, yazı boyu sayfadan ─── */
  const vp = useViewport();
  const compact = vp.w < 760;
  const top = compact ? 60 : 72;
  const bottom = compact ? 88 : 96;
  const availH = Math.max(300, vp.h - top - bottom - (compact ? 12 : 24));
  const pw = Math.floor(compact ? Math.min(430, vp.w - 56, availH / RATIO) : Math.min(480, (vp.w - 180) / 2, availH / RATIO));
  const ph = Math.round(pw * RATIO);
  const pad = Math.round(pw * 0.035);
  const fs = pw / 24;

  const range = periodRange(recap.period, now);
  const props: PageProps = { recap, users, range };

  /* ─── Durum ─── */
  const [opened, setOpened] = useState(false);
  const [sealBroken, setSealBroken] = useState(false);
  const [reseals, setReseals] = useState(0);
  const [cur, setCur] = useState(0);
  const curRef = useRef(0);
  const openedRef = useRef(false);
  const [pen, setPen] = useState(false);
  const [tool, setTool] = useState<DrawTool>("pen");
  const [ink, setInk] = useState<InkToken>("chart-1");
  const [menu, setMenu] = useState<null | "toc" | "send">(null);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState(0);
  const [photo, setPhoto] = useState<{ key: number; url: string } | null>(null);
  const [histLen, setHistLen] = useState(0);
  const history = useRef<Hist[]>([]);
  const timers = useRef<number[]>([]);

  const [angles] = useState(() => PAGES.map(() => motionValue(0)));
  const cover = useMotionValue(0);
  const rigX = useMotionValue(0);
  const tiltX = useMotionValue(0);
  const tiltY = useMotionValue(0);
  const srx = useSpring(tiltX, { stiffness: 120, damping: 17 });
  const sry = useSpring(tiltY, { stiffness: 120, damping: 17 });
  const rigTransform = useMotionTemplate`translateX(${rigX}px) rotateX(${srx}deg) rotateY(${sry}deg)`;
  const coverTransform = useMotionTemplate`rotateY(${cover}deg) translateZ(${COVER_Z}px)`;
  // Telefonda tek sayfa: sola geçen kapak gizlenir (saydamlık değil görünürlük: Firefox 3B'yi bozmasın)
  const coverVis = useTransform(cover, (a) => (compact && a < -110 ? "hidden" : "visible"));
  const coverZ = useTransform(cover, (a) => (a > -90 ? LAYER.coverRight : LAYER.coverLeft));
  // Plastiğin üstünde gezen parıltı: klasör eğildikçe kayar
  const sheen = useTransform(sry, (v) => {
    const p = 50 + v * 5;
    return `linear-gradient(108deg, transparent ${p - 26}%, rgb(255 255 255 / 0.2) ${p - 6}%, rgb(255 255 255 / 0.05) ${p + 4}%, transparent ${p + 22}%)`;
  });

  const rigRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  /* ─── Notlar ─── */
  const notes = useRecapNotes((s) => s.pages);
  useEffect(() => {
    void useRecapNotes.persist.rehydrate();
  }, []);
  const keyOf = (i: number, verso = false) => noteKey(recap.period, `${PAGES[i].id}${verso ? "-not" : ""}`);
  const push = (h: Hist) => {
    history.current.push(h);
    setHistLen(history.current.length);
  };
  const addTo = (key: string) => (s: Stroke) => {
    useRecapNotes.getState().add(key, s);
    push({ kind: "add", key, id: s.id });
  };
  const eraseFrom = (key: string) => (ids: string[]) => {
    const gone = useRecapNotes.getState().remove(key, ids);
    if (gone.length) push({ kind: "restore", items: [{ key, strokes: gone }] });
  };
  const undo = () => {
    const h = history.current.pop();
    setHistLen(history.current.length);
    if (!h) return;
    const st = useRecapNotes.getState();
    if (h.kind === "add") st.remove(h.key, [h.id]);
    else h.items.forEach((x) => st.restore(x.key, x.strokes));
  };
  const clearSpread = () => {
    if (cur >= N) return;
    const keys = [keyOf(cur)];
    if (!compact && cur > 0) keys.push(keyOf(cur - 1, true));
    const st = useRecapNotes.getState();
    const items = keys.map((key) => ({ key, strokes: st.clear(key) })).filter((x) => x.strokes.length);
    if (items.length) push({ kind: "restore", items });
  };

  /* ─── Çevirme ─── */
  const turn = (i: number, to: number, delay = 0) => {
    const a = angles[i];
    a.stop();
    if (reduce) return a.set(to);
    animate(a, to, { type: "spring", stiffness: 115, damping: 19, delay });
  };

  const go = (n: number) => {
    if (!openedRef.current) return;
    const to = clamp(n, 0, N);
    const from = curRef.current;
    setMenu(null);
    if (to === from) return;
    curRef.current = to;
    setCur(to);
    if (to > from) for (let i = from; i < to; i++) turn(i, -180, (i - from) * 0.07);
    else for (let i = from - 1; i >= to; i--) turn(i, 0, (from - 1 - i) * 0.07);
  };

  const openFolder = () => {
    if (openedRef.current) return;
    openedRef.current = true;
    setOpened(true);
    setSealBroken(true);
    cover.stop();
    if (reduce) return cover.set(-180);
    // Mühür kırılır, kapak sırtından savrulur ve masaya iki kez seker
    animate(cover, [cover.get(), -180, -171, -180, -177.5, -180], {
      duration: 1.35,
      delay: 0.32,
      times: [0, 0.58, 0.72, 0.84, 0.93, 1],
      ease: ["easeInOut", "easeOut", "easeIn", "easeOut", "easeIn"],
    });
  };

  const closeFolder = () => {
    if (!openedRef.current) return;
    openedRef.current = false;
    setOpened(false);
    setPen(false);
    setMenu(null);
    const from = curRef.current;
    curRef.current = 0;
    setCur(0);
    const reseal = () => {
      setSealBroken(false);
      setReseals((r) => r + 1);
    };
    if (reduce) {
      angles.forEach((a) => a.set(0));
      cover.set(0);
      return reseal();
    }
    for (let i = from - 1; i >= 0; i--) {
      angles[i].stop();
      animate(angles[i], 0, { duration: 0.5, delay: (from - 1 - i) * 0.05, ease: [0.4, 0, 0.2, 1] });
    }
    const d = from ? (from - 1) * 0.05 + 0.32 : 0;
    cover.stop();
    animate(cover, 0, { duration: 0.75, delay: d, ease: [0.45, 0, 0.25, 1] });
    later(reseal, (d + 0.72) * 1000);
  };

  // Açıkken (geniş ekranda) iki sayfalık açılım ortalansın
  useEffect(() => {
    // Kapalıyken klasörün görünen gövdesi (arka panel sağa taşar) ortada dursun
    const to = opened && !compact ? pw / 2 : -pad / 2;
    if (reduce) {
      rigX.set(to);
      return;
    }
    const c = animate(rigX, to, { type: "spring", stiffness: 70, damping: 18, delay: opened ? 0.34 : 0.1 });
    return () => c.stop();
  }, [opened, compact, pw, pad, reduce, rigX]);

  /* ─── Eğim: imlece doğru ─── */
  const amp = reduce || pen ? 0 : opened ? 2.4 : 9;
  const onTilt = (e: React.PointerEvent) => {
    if (e.pointerType === "touch") return;
    const px = (e.clientX / vp.w - 0.5) * 2;
    const py = (e.clientY / vp.h - 0.5) * 2;
    tiltY.set(px * amp);
    tiltX.set(-py * amp);
  };
  const flat = () => {
    tiltX.set(0);
    tiltY.set(0);
  };

  /* ─── Sürükle / dokun ─── */
  const drag = useRef<null | { id: number; x0: number; y0: number; lx: number; lt: number; v: number; dir: 0 | 1 | -1 | 2; i: number }>(null);
  const span = compact ? pw * 0.95 : pw * 1.4;

  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    setMenu(null);
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button, a, input, [data-no-drag]")) return;
    if (!openedRef.current || pen) return;
    drag.current = { id: e.pointerId, x0: e.clientX, y0: e.clientY, lx: e.clientX, lt: e.timeStamp, v: 0, dir: 0, i: -1 };
  };

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x0;
    if (d.dir === 0) {
      if (Math.abs(dx) < 8) return;
      if (Math.abs(e.clientY - d.y0) > Math.abs(dx) * 1.3) {
        drag.current = null;
        return;
      }
      d.dir = dx < 0 ? 1 : -1;
      d.i = d.dir === 1 ? curRef.current : curRef.current - 1;
      if (d.i < 0 || d.i >= N) {
        d.dir = 2;
        return;
      }
      e.currentTarget.setPointerCapture(e.pointerId);
      angles[d.i].stop();
    }
    if (d.dir === 2) return;
    const dt = Math.max(1, e.timeStamp - d.lt);
    d.v = d.v * 0.4 + ((e.clientX - d.lx) / dt) * 0.6;
    d.lx = e.clientX;
    d.lt = e.timeStamp;
    const base = d.dir === 1 ? 0 : -180;
    angles[d.i].set(clamp(base + (dx / span) * 180, -180, 0));
  };

  const edgeClick = (x: number) => {
    const r = rigRef.current?.getBoundingClientRect();
    if (!r) return;
    const rel = (x - r.left) / pw;
    // Sayfanın herhangi bir yerine dokunmak yeter: sağ sayfa ileri, sol sayfa geri
    if (compact) {
      if (rel < 0.35) go(curRef.current - 1);
      else if (rel <= 1.05) go(curRef.current + 1);
      return;
    }
    if (rel >= 0 && rel < 1.1) go(curRef.current + 1);
    else if (rel < 0 && rel > -1.1) go(curRef.current - 1);
  };

  const onUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.id !== e.pointerId) return;
    if (d.dir === 0) return edgeClick(e.clientX);
    if (d.dir === 2) return;
    const a = angles[d.i].get();
    if (d.dir === 1) {
      const done = a < -70 || d.v < -0.45;
      if (done) {
        curRef.current = d.i + 1;
        setCur(d.i + 1);
      }
      turn(d.i, done ? -180 : 0);
    } else {
      const done = a > -110 || d.v > 0.45;
      if (done) {
        curRef.current = d.i;
        setCur(d.i);
      }
      turn(d.i, done ? 0 : -180);
    }
  };

  /* ─── Fare tekerleği / dokunmatik yüzey: bir "tık" bir sayfa ─── */
  const wheel = useRef({ acc: 0, until: 0 });
  const onWheel = (e: React.WheelEvent) => {
    if (!openedRef.current || menu) return;
    const w = wheel.current;
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (e.timeStamp < w.until) return;
    w.acc += d;
    if (Math.abs(w.acc) < 40) return;
    go(curRef.current + (w.acc > 0 ? 1 : -1));
    w.acc = 0;
    // Bir hareket bir sayfa çevirsin; dokunmatik yüzeyin süren kaymasını yut
    w.until = e.timeStamp + 420;
  };

  /* ─── Fotoğraf + gönder ─── */
  const canShoot = opened && cur < N && !busy;
  const shoot = async () => {
    const el = rigRef.current?.querySelector<HTMLElement>(`[data-page-face="${curRef.current}"]`);
    if (!el) throw new Error("sayfa yok");
    setFlash((f) => f + 1);
    const blob = await capturePage(el);
    setPhoto((p) => {
      if (p) URL.revokeObjectURL(p.url);
      return { key: Date.now(), url: URL.createObjectURL(blob) };
    });
    return blob;
  };
  const fileName = () => snapshotName(recap.title, curRef.current + 1);

  const download = async () => {
    if (!canShoot) return;
    setBusy(true);
    try {
      const blob = await shoot();
      downloadBlob(blob, fileName());
      toast("Sayfanın fotoğrafı indirildi");
    } catch {
      toast("Fotoğraf alınamadı, bir daha dener misin?", "info");
    } finally {
      setBusy(false);
    }
  };

  const people = viewer.role === "OWNER" ? users.filter((u) => u.id !== viewer.id) : users.filter((u) => u.role === "OWNER");

  const sendTo = async (u: User) => {
    if (!canShoot) return;
    setMenu(null);
    setBusy(true);
    try {
      const blob = await shoot();
      const page = PAGES[curRef.current];
      const threadId = await sendSnapshotToChat({
        blob,
        threadId: dmThreadFor(viewer, u.id),
        viewerId: viewer.id,
        name: fileName(),
        caption: `${recap.title} özetinden: ${page.title}`,
      });
      toast(`Fotoğraf ${firstName(u.name)} ile sohbetine bırakıldı`, "success", {
        label: "Sohbete git",
        run: () => {
          onClose();
          router.push(`/sohbet?k=${threadId}`);
        },
      });
    } catch {
      toast("Gönderilemedi, bir daha dener misin?", "info");
    } finally {
      setBusy(false);
    }
  };

  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(recapText(recap));
      toast("Özet metin olarak kopyalandı");
    } catch {
      toast("Kopyalanamadı", "info");
    }
  };

  const [penHint, setPenHint] = useState(0);
  const togglePen = (on = !pen) => {
    if (on && !openedRef.current) return toast("Önce dosyayı aç", "info");
    if (on && curRef.current >= N) return toast("Dosyanın sonundasın; not almak için bir sayfaya dön", "info");
    setPen(on);
    setMenu(null);
    if (on) {
      flat();
      setPenHint((h) => h + 1);
    }
  };

  /* ─── Klavye, kaydırma kilidi, odak ─── */
  const api = useRef<null | { opened: boolean; cur: number; go: (n: number) => void; open: () => void; escape: () => void; undo: () => void; pen: boolean }>(null);
  useEffect(() => {
    api.current = {
      opened,
      cur,
      pen,
      go,
      open: openFolder,
      undo,
      escape: () => {
        if (menu) setMenu(null);
        else if (pen) setPen(false);
        else onClose();
      },
    };
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = api.current;
      if (!k) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, [contenteditable='true']")) return;
      if (e.key === "Escape") {
        e.preventDefault();
        return k.escape();
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        if (!k.pen) return;
        e.preventDefault();
        return k.undo();
      }
      const onButton = !!t?.closest("button");
      if (!k.opened) {
        if ((e.key === "Enter" || e.key === " ") && !onButton) {
          e.preventDefault();
          k.open();
        } else if (e.key === "ArrowRight") k.open();
        return;
      }
      if (e.key === "ArrowRight" || e.key === "PageDown") {
        e.preventDefault();
        k.go(k.cur + 1);
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        k.go(k.cur - 1);
      } else if (e.key === "Home") k.go(0);
      else if (e.key === "End") k.go(N);
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    rootRef.current?.focus({ preventScroll: true });
    const ts = timers.current;
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      ts.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const near = (i: number) => i >= cur - 1 && i <= cur + 1;
  const pageNo = cur < N ? `${cur + 1} / ${N}` : "Son";

  return (
    <motion.div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Özet dosyası: ${recap.title}`}
      tabIndex={-1}
      className="fixed inset-0 z-[100] overflow-clip outline-none select-none"
      style={{ background: DESK }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduce ? 0 : 0.3 }}
      onPointerMove={onTilt}
      onPointerLeave={flat}
    >
      {/* Üst satır */}
      <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-3 px-4 sm:px-6" style={{ height: top }}>
        <div className="flex min-w-0 items-center gap-2.5">
          <GunceMark size={26} />
          <div className="min-w-0 leading-tight">
            <p className="font-display text-sm font-semibold text-foreground">Özet</p>
            <p className="truncate text-xs text-muted-foreground">
              {recap.title} · {range}
            </p>
          </div>
        </div>
        <button
          onClick={onClose}
          aria-label="Özeti kapat"
          className="grid size-10 shrink-0 place-items-center rounded-full text-foreground/70 transition-colors hover:bg-foreground/5 hover:text-foreground"
        >
          <X className="size-5" />
        </button>
      </div>

      {/* Sahne */}
      <div
        className="absolute inset-x-0 grid touch-none place-items-center"
        style={{ top, bottom, perspective: 2400 }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onWheel={onWheel}
      >
        {/* Kitabın iki yanında büyük oklar (geniş ekran) */}
        {opened && !compact && (
          <>
            <SideArrow side="left" offset={pw + 56} disabled={cur <= 0} onClick={() => go(cur - 1)} />
            <SideArrow side="right" offset={pw + 56} disabled={cur >= N} onClick={() => go(cur + 1)} />
          </>
        )}
        <motion.div
          ref={rigRef}
          className={cn("relative", (!opened || !pen) && "cursor-pointer")}
          style={{ width: pw, height: ph, fontSize: fs, transform: rigTransform, transformStyle: "preserve-3d" }}
          onClick={opened ? undefined : openFolder}
        >
          <BackPanel pw={pw} ph={ph} pad={pad} compact={compact} title={recap.title} atEnd={cur >= N} onRestart={() => go(0)} onClose={closeFolder} />

          {/* Kâğıt destesinin kalınlığı: sağda kalan sayfa kadar */}
          {[3, 2, 1].filter((k) => k <= N - 1 - cur).map((k) => (
            <div
              key={k}
              aria-hidden
              className="absolute inset-0 rounded-r-[0.5em] bg-[var(--paper)]"
              style={{
                transform: `translate(${k * 0.11}em, ${k * 0.09}em) translateZ(${k * 0.1}px)`,
                zIndex: LAYER.deck,
                boxShadow: "0 0 0 0.5px var(--paper-edge), 0 1px 1px rgb(0 0 0 / 0.06)",
              }}
            />
          ))}

          {PAGES.map((page, i) => (
            <Leaf
              key={page.id}
              angle={angles[i]}
              prev={i === 0 ? cover : angles[i - 1]}
              z={(N - i + 0.5) * Z}
              compact={compact}
              index={i}
              live={opened && i === cur && !pen}
              front={
                <Sheet page={page} index={i} total={N} props={props}>
                  {near(i) && (
                    <PenLayer
                      strokes={notes[keyOf(i)] ?? EMPTY}
                      active={pen && i === cur}
                      tool={tool}
                      ink={ink}
                      onAdd={addTo(keyOf(i))}
                      onErase={eraseFrom(keyOf(i))}
                    />
                  )}
                </Sheet>
              }
              back={
                <Verso page={page} index={i} props={props}>
                  {near(i) && !compact && (
                    <PenLayer
                      strokes={notes[keyOf(i, true)] ?? EMPTY}
                      active={pen && i === cur - 1}
                      tool={tool}
                      ink={ink}
                      onAdd={addTo(keyOf(i, true))}
                      onErase={eraseFrom(keyOf(i, true))}
                    />
                  )}
                </Verso>
              }
            />
          ))}

          {/* Kapak */}
          <motion.div
            className="absolute"
            style={{
              left: 0,
              top: -pad,
              width: pw + pad,
              height: ph + 2 * pad,
              transform: coverTransform,
              transformOrigin: "left center",
              transformStyle: "preserve-3d",
              visibility: coverVis,
              zIndex: coverZ,
            }}
          >
            <CoverFront recap={recap} range={range} props={props} pad={pad} pw={pw} ph={ph} sheen={sheen} />
            <CoverInside
              onGo={go}
              penOut={pen}
              onPen={() => togglePen(true)}
              onCopy={copyText}
              dateLabel={new Date(now).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" })}
            />
          </motion.div>

          <Seal
            d={Math.round(pw * 0.17)}
            cx={pw + pad - Math.round(pw * 0.17) * (compact ? 0.62 : 0.08)}
            cy={ph / 2}
            broken={sealBroken}
            reseals={reseals}
            reduce={reduce}
          />
        </motion.div>
      </div>

      {/* Fotoğraf flaşı */}
      <AnimatePresence>
        {flash > 0 && !reduce && (
          <motion.div
            key={flash}
            aria-hidden
            className="pointer-events-none absolute inset-0 z-40 bg-white"
            initial={{ opacity: 0.55 }}
            animate={{ opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
          />
        )}
      </AnimatePresence>

      {/* Çekilen fotoğraf: küçük bir polaroid gibi aşağı süzülür */}
      <AnimatePresence>
        {photo && (
          <motion.div
            key={photo.key}
            aria-hidden
            className="pointer-events-none absolute left-1/2 z-40 w-[132px] -translate-x-1/2 rounded-[6px] bg-white p-1.5 pb-5 shadow-[0_14px_30px_-10px_rgb(0_0_0/0.45)]"
            style={{ bottom: bottom + 18 }}
            initial={reduce ? { opacity: 1 } : { opacity: 0, y: -120, scale: 1.25, rotate: 0 }}
            animate={reduce ? { opacity: [1, 1, 0] } : { opacity: [0, 1, 1, 0], y: [-120, -40, -40, 40], scale: [1.25, 1, 1, 0.7], rotate: [0, -5, -5, -9] }}
            transition={{ duration: reduce ? 1.6 : 2, times: reduce ? [0, 0.8, 1] : [0, 0.2, 0.75, 1], ease: "easeInOut" }}
            onAnimationComplete={() =>
              setPhoto((p) => {
                if (p?.key === photo.key) {
                  URL.revokeObjectURL(p.url);
                  return null;
                }
                return p;
              })
            }
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- yerel blob önizlemesi */}
            <img src={photo.url} alt="" className="block w-full rounded-[3px]" />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Kalem açılınca kısa bir ipucu */}
      <AnimatePresence>
        {pen && penHint > 0 && (
          <motion.p
            key={penHint}
            className="pointer-events-none absolute left-1/2 z-30 -translate-x-1/2 rounded-full bg-foreground px-3.5 py-1.5 text-xs font-medium whitespace-nowrap text-background shadow-soft"
            style={{ bottom: bottom + 6 }}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: [0, 1, 1, 0], y: [6, 0, 0, -4] }}
            transition={{ duration: 3.2, times: [0, 0.08, 0.85, 1] }}
          >
            {compact ? "Sayfaya parmağınla yaz" : "Sayfaya basılı tutup yaz · sayfa çevirmek için oklar"}
          </motion.p>
        )}
      </AnimatePresence>

      {/* Araç çubuğu */}
      <div
        className="absolute inset-x-0 bottom-0 z-30 flex items-end justify-center px-3"
        style={{ height: bottom, paddingBottom: "max(16px, env(safe-area-inset-bottom))" }}
      >
        <Toolbar
          compact={compact}
          opened={opened}
          pen={pen}
          busy={busy}
          canShoot={canShoot}
          pageNo={pageNo}
          cur={cur}
          menu={menu}
          setMenu={setMenu}
          onOpen={openFolder}
          onPrev={() => go(cur - 1)}
          onNext={() => go(cur + 1)}
          onGo={go}
          onPen={togglePen}
          onShoot={download}
          people={people}
          onSend={sendTo}
          tool={tool}
          setTool={setTool}
          ink={ink}
          setInk={setInk}
          canUndo={histLen > 0}
          onUndo={undo}
          onClear={clearSpread}
        />
      </div>
    </motion.div>
  );
}

/* ─── Yaprak: ön yüz sayfa, arka yüz not sayfası ─── */

function Leaf({
  angle,
  prev,
  z,
  compact,
  index,
  live,
  front,
  back,
}: {
  angle: MotionValue<number>;
  /** Üstteki yaprağın (ya da kapağın) açısı: bu sayfaya düşen gölge için */
  prev: MotionValue<number>;
  z: number;
  compact: boolean;
  index: number;
  live: boolean;
  front: React.ReactNode;
  back: React.ReactNode;
}) {
  const transform = useMotionTemplate`rotateY(${angle}deg) translateZ(${z}px)`;
  const lift = (a: number) => Math.max(0, Math.sin((-a * Math.PI) / 180));
  const shadeFront = useTransform(angle, [0, -100], [0, 0.32]);
  const shadeBack = useTransform(angle, [-80, -180], [0.28, 0]);
  const curl = useTransform(angle, lift);
  const vis = useTransform(angle, (a) => (compact && a < -105 ? "hidden" : "visible"));
  const zIndex = useTransform(angle, (a) => (a > -90 ? LAYER.right + (N - index) : LAYER.left + index));
  // Arkası dönük yüz dokunuş almasın (Firefox gizli yüze de tıklatıyor)
  const frontPE = useTransform(angle, (a) => (a > -90 ? "auto" : "none"));
  const backPE = useTransform(angle, (a) => (a > -90 ? "none" : "auto"));
  // Üstteki yaprak kalkarken bu sayfaya düşen gölge: kenarın izdüşümünde yumuşak bir bant
  const castLeft = useTransform(prev, (a) => `${Math.cos((a * Math.PI) / 180) * 100}%`);
  const castOpacity = useTransform(prev, (a) => lift(a) * 0.95);

  return (
    <motion.div
      className="group/leaf absolute inset-0"
      style={{ transform, transformOrigin: "left center", transformStyle: "preserve-3d", visibility: vis, zIndex }}
    >
      <motion.div
        data-page-face={index}
        className="absolute inset-0 overflow-hidden rounded-r-[0.5em] bg-[var(--paper)] [backface-visibility:hidden]"
        // Açık dönüşüm: Firefox, dönüşümü olmayan ön yüzü arkadan bakınca gizlemiyor
        style={{ boxShadow: "0 0 0 0.5px var(--paper-edge)", transform: FACE, pointerEvents: frontPE }}
      >
        {front}
        <motion.div
          data-no-snap="true"
          aria-hidden
          className="pointer-events-none absolute inset-y-0 w-[34%]"
          style={{
            left: castLeft,
            x: "-30%",
            opacity: castOpacity,
            background: "linear-gradient(to right, transparent, rgb(0 0 0 / 0.18) 30%, rgb(0 0 0 / 0.06) 62%, transparent)",
          }}
        />
        <motion.div
          data-no-snap="true"
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ opacity: shadeFront, background: "linear-gradient(to left, rgb(0 0 0 / 0.4), rgb(0 0 0 / 0.1) 55%, rgb(0 0 0 / 0.22))" }}
        />
        <motion.div
          data-no-snap="true"
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ opacity: curl, background: "linear-gradient(to left, transparent 0%, rgb(255 255 255 / 0.2) 10%, transparent 28%)" }}
        />
        {/* Sırttaki gölge: kâğıt klasörün içine kıvrılıyor */}
        <div
          data-no-snap="true"
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-0 w-[1.6em] bg-[linear-gradient(to_right,rgb(0_0_0/0.09),transparent)]"
        />
        {/* Köşe kıvrılır: "çevir beni" */}
        {live && (
          <span
            data-no-snap="true"
            aria-hidden
            className="pointer-events-none absolute right-0 bottom-0 size-[0.9em] transition-[width,height] duration-300 ease-out group-hover/leaf:size-[2.2em]"
            style={{
              background:
                "linear-gradient(315deg, var(--desk) 0 48%, rgb(0 0 0 / 0.12) 49%, color-mix(in srgb, var(--paper-ink) 7%, var(--paper)) 51%)",
              borderTopLeftRadius: "0.35em",
              boxShadow: "-1px -1px 3px rgb(0 0 0 / 0.08)",
            }}
          />
        )}
      </motion.div>
      <motion.div
        className="absolute inset-0 overflow-hidden rounded-l-[0.5em] bg-[var(--paper)] [backface-visibility:hidden] [transform:rotateY(180deg)]"
        style={{ boxShadow: "0 0 0 0.5px var(--paper-edge)", pointerEvents: backPE }}
      >
        {back}
        <motion.div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ opacity: shadeBack, background: "linear-gradient(to right, rgb(0 0 0 / 0.36), rgb(0 0 0 / 0.08) 55%, rgb(0 0 0 / 0.18))" }}
        />
        <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-[1.6em] bg-[linear-gradient(to_left,rgb(0_0_0/0.09),transparent)]" />
      </motion.div>
    </motion.div>
  );
}

/** Sayfanın arkası: çizgili not kâğıdı, öndeki yazı hafifçe arkadan seçilir */
function Verso({ page, index, props, children }: { page: PageDef; index: number; props: PageProps; children?: React.ReactNode }) {
  return (
    <div className="relative h-full bg-[var(--paper)]">
      <div aria-hidden inert className="pointer-events-none absolute inset-0 opacity-[0.028] blur-[0.6px] [transform:scaleX(-1)]">
        <Sheet page={page} index={index} total={N} props={props} />
      </div>
      <span aria-hidden className="absolute top-[22%] right-[0.95em] size-[0.7em] rounded-full bg-[color-mix(in_srgb,var(--paper-ink)_14%,transparent)] shadow-[inset_0_1px_1px_rgb(0_0_0/0.25)]" />
      <span aria-hidden className="absolute right-[0.95em] bottom-[22%] size-[0.7em] rounded-full bg-[color-mix(in_srgb,var(--paper-ink)_14%,transparent)] shadow-[inset_0_1px_1px_rgb(0_0_0/0.25)]" />
      <div className="absolute inset-x-[2.1em] top-[1.6em] flex items-baseline justify-between pr-[0.7em]">
        <p className="font-serif text-[1.45em] text-[var(--paper-ink)] italic">Notlar</p>
        <p className="text-[0.75em] text-[color-mix(in_srgb,var(--paper-ink)_50%,transparent)]">{page.title} sayfasının arkası</p>
      </div>
      <div
        aria-hidden
        className="absolute inset-x-[2.1em] top-[4.4em] bottom-[2.4em] mr-[0.7em]"
        style={{
          backgroundImage:
            "repeating-linear-gradient(to bottom, transparent 0, transparent calc(1.85em - 1px), var(--paper-line) calc(1.85em - 1px), var(--paper-line) 1.85em)",
        }}
      />
      <span aria-hidden className="absolute top-0 bottom-0 left-[3.4em] w-px bg-[var(--paper-margin)] opacity-60" />
      {children}
    </div>
  );
}

/* ─── Klasörün parçaları ─── */

function Grain({ opacity = 0.13 }: { opacity?: number }) {
  return <div aria-hidden className="pointer-events-none absolute inset-0" style={{ backgroundImage: GRAIN, opacity: opacity * 0.45 }} />;
}

function CoverFront({
  recap,
  range,
  props,
  pad,
  pw,
  ph,
  sheen,
}: {
  recap: Recap;
  range: string;
  props: PageProps;
  pad: number;
  pw: number;
  ph: number;
  sheen: MotionValue<string>;
}) {
  return (
    <div
      className="absolute inset-0 overflow-hidden rounded-l-[0.35em] rounded-r-[1.1em] [backface-visibility:hidden]"
      style={{
        transform: FACE,
        boxShadow:
          "0 2.4em 3.6em -1.6em rgb(0 0 0 / 0.5), 0 0.5em 1em -0.5em rgb(0 0 0 / 0.32), inset 0 0 0 1px rgb(255 255 255 / 0.2), inset 0 1px 0 rgb(255 255 255 / 0.35)",
      }}
    >
      {/* Plastiğin altından seçilen ilk sayfa */}
      <div aria-hidden inert className="absolute" style={{ left: 0, top: pad, width: pw, height: ph, filter: "blur(5px)" }}>
        <Sheet page={PAGES[0]} index={0} total={N} props={props} />
      </div>
      <div aria-hidden className="absolute inset-0" style={{ background: PLASTIC }} />
      <Grain />
      <motion.div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: sheen }} />
      {/* Sırt: plastiğin büküldüğü yer */}
      <div
        aria-hidden
        className="absolute inset-y-0 left-0 w-[1.55em]"
        style={{
          background: "linear-gradient(to right, rgb(0 0 0 / 0.16), rgb(255 255 255 / 0.14) 45%, rgb(0 0 0 / 0.1) 100%)",
          boxShadow: "1px 0 0 rgb(255 255 255 / 0.18)",
        }}
      />

      <div className="absolute inset-0 flex flex-col pt-[2em] pr-[2em] pb-[2.2em] pl-[3.1em] text-brand-foreground">
        <div className="flex items-center gap-[0.6em]" style={{ filter: EMBOSS }}>
          <GunceMark size={Math.round(pw * 0.12)} tone="light" className="text-[color-mix(in_srgb,var(--brand-foreground)_62%,transparent)]" />
          <span className="font-display text-[1.25em] font-semibold tracking-tight text-[color-mix(in_srgb,var(--brand-foreground)_62%,transparent)]">
            Günce
          </span>
        </div>

        <div className="mt-auto [text-shadow:0_1px_0_rgb(0_0_0/0.12)]">
          <p className="font-display text-[5.2em] leading-[0.9] font-semibold tracking-tight">Özet</p>
          <p className="mt-[0.25em] font-serif text-[2em] leading-tight italic opacity-95">{recap.title.toLocaleLowerCase("tr")}</p>
          <div className="mt-[1.1em] h-px w-[5em] bg-[color-mix(in_srgb,var(--brand-foreground)_45%,transparent)]" />
          <p className="mt-[0.8em] text-[0.95em] opacity-90">{range}</p>
          <p className="text-[0.85em] opacity-70">
            {recap.teamSize} kişi · {N} sayfa · Hazırlayan Günce
          </p>
        </div>
      </div>
    </div>
  );
}

function CoverInside({
  onGo,
  penOut,
  onPen,
  onCopy,
  dateLabel,
}: {
  onGo: (i: number) => void;
  penOut: boolean;
  onPen: () => void;
  onCopy: () => void;
  dateLabel: string;
}) {
  return (
    <div
      className="absolute inset-0 overflow-hidden rounded-l-[1.1em] rounded-r-[0.35em] [backface-visibility:hidden] [transform:rotateY(180deg)]"
      style={{
        background: INSIDE,
        boxShadow: "0 2.2em 3.4em -1.6em rgb(0 0 0 / 0.45), inset 0 0 0 1px rgb(255 255 255 / 0.14)",
      }}
    >
      <Grain opacity={0.1} />
      <div aria-hidden className="absolute inset-y-0 right-0 w-[1.55em] bg-[linear-gradient(to_left,rgb(0_0_0/0.18),rgb(255_255_255/0.08)_50%,transparent)]" />

      {/* İçindekiler: cebe sıkıştırılmış bir kâğıt */}
      <div
        className="absolute top-[7%] left-[8%] w-[66%] -rotate-[1.6deg] rounded-[0.3em] bg-[var(--paper)] px-[1.3em] pt-[1.2em] pb-[3em] shadow-[0_0.5em_1.2em_-0.4em_rgb(0_0_0/0.4)]"
        style={{ height: "74%" }}
      >
        <p className="font-display text-[1.35em] font-semibold text-[var(--paper-ink)]">İçindekiler</p>
        <ol className="mt-[0.7em]">
          {PAGES.map((p, i) => (
            <li key={p.id}>
              <button
                data-no-drag
                onClick={(e) => {
                  e.stopPropagation();
                  onGo(i);
                }}
                className="group flex w-full items-baseline gap-[0.4em] rounded-[0.25em] py-[0.32em] text-left text-[0.86em] text-[var(--paper-ink)] transition-colors hover:text-[var(--chart-1)]"
              >
                <span className="truncate">{p.title}</span>
                <span aria-hidden className="mb-[0.25em] min-w-[0.8em] flex-1 border-b border-dotted border-[color-mix(in_srgb,var(--paper-ink)_28%,transparent)]" />
                <span className="font-display font-semibold tabular-nums">{i + 1}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>

      {/* Kalem: lastikli halkada durur, alınınca boş halka kalır */}
      <button
        data-no-drag
        onClick={(e) => {
          e.stopPropagation();
          onPen();
        }}
        aria-label="Kalemi al"
        title="Kalemi al"
        className="group absolute top-[8%] right-[2.6em] h-[56%] w-[1.5em]"
      >
        <motion.svg
          viewBox="0 0 20 220"
          className="absolute inset-0 size-full overflow-visible"
          animate={{ y: penOut ? "-18%" : "0%", opacity: penOut ? 0 : 1, rotate: penOut ? -8 : 0 }}
          transition={{ type: "spring", stiffness: 260, damping: 22 }}
        >
          <rect x="3" y="0" width="14" height="44" rx="6" fill="color-mix(in srgb, var(--seal) 78%, black)" />
          <rect x="15" y="6" width="3.2" height="54" rx="1.6" fill="var(--sunset-3)" />
          <rect x="3" y="42" width="14" height="140" rx="3" fill="var(--seal)" />
          <rect x="5" y="46" width="3" height="130" rx="1.5" fill="rgb(255 255 255 / 0.22)" />
          <path d="M3 182 L17 182 L11.5 212 Q10 218 8.5 212 Z" fill="var(--sunset-3)" />
          <path d="M8.6 206 L11.4 206 L10 216 Z" fill="var(--paper-ink)" />
        </motion.svg>
        {/* Lastik halka */}
        <span
          aria-hidden
          className="absolute top-[30%] -right-[0.35em] -left-[0.35em] h-[1.1em] rounded-[0.3em]"
          style={{ background: "color-mix(in srgb, var(--sunset-4) 85%, black)", boxShadow: "inset 0 1px 0 rgb(255 255 255 / 0.18), 0 1px 2px rgb(0 0 0 / 0.3)" }}
        />
        <span className="pointer-events-none absolute top-full left-1/2 mt-[0.6em] -translate-x-1/2 text-[0.72em] whitespace-nowrap text-brand-foreground/80 opacity-0 transition-opacity group-hover:opacity-100">
          {penOut ? "Kalem elinde" : "Kalemi al"}
        </span>
      </button>

      {/* Cep */}
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-[33%]" style={{ clipPath: "polygon(0 14%, 100% 0, 100% 100%, 0 100%)", background: "rgb(255 255 255 / 0.22)" }} />
      <div
        className="absolute inset-x-0 bottom-0 h-[32.4%]"
        style={{
          clipPath: "polygon(0 14%, 100% 0, 100% 100%, 0 100%)",
          background: "linear-gradient(170deg, color-mix(in srgb, var(--sunset-2) 84%, var(--desk)), color-mix(in srgb, var(--sunset-4) 80%, var(--desk)))",
        }}
      >
        <Grain opacity={0.12} />
        <div className="absolute inset-x-[2em] bottom-[1.6em] flex items-end justify-between gap-[1em] text-brand-foreground">
          <div>
            <p className="font-serif text-[1.3em] leading-tight italic">Hazırlayan: Günce</p>
            <p className="mt-[0.2em] text-[0.78em] opacity-75">{dateLabel}</p>
          </div>
          <button
            data-no-drag
            onClick={(e) => {
              e.stopPropagation();
              onCopy();
            }}
            className="flex items-center gap-[0.4em] rounded-full px-[0.8em] py-[0.4em] text-[0.78em] text-brand-foreground/85 ring-1 ring-white/25 transition-colors hover:bg-white/10 hover:text-brand-foreground"
          >
            <Copy className="size-[1.1em]" />
            Metni kopyala
          </button>
        </div>
      </div>
    </div>
  );
}

function BackPanel({
  pw,
  ph,
  pad,
  compact,
  title,
  atEnd,
  onRestart,
  onClose,
}: {
  pw: number;
  ph: number;
  pad: number;
  compact: boolean;
  title: string;
  atEnd: boolean;
  onRestart: () => void;
  onClose: () => void;
}) {
  return (
    <div
      className="absolute rounded-l-[0.35em] rounded-r-[1.1em]"
      style={{
        left: 0,
        top: -pad,
        width: pw + pad,
        height: ph + 2 * pad,
        background: INSIDE,
        boxShadow:
          "0 2.4em 3.6em -1.6em rgb(0 0 0 / 0.5), 0 0.5em 1em -0.5em rgb(0 0 0 / 0.3), inset 0 0 0 1px rgb(255 255 255 / 0.14)",
        transform: "translateZ(-1px)",
        zIndex: LAYER.back,
      }}
    >
      <div className="absolute inset-0 overflow-hidden rounded-[inherit]">
        <Grain opacity={0.1} />
        <div aria-hidden className="absolute inset-y-0 left-0 w-[1.55em] bg-[linear-gradient(to_right,rgb(0_0_0/0.18),rgb(255_255_255/0.08)_50%,transparent)]" />
      </div>

      {/* Ayraç sekmesi */}
      {!compact && (
        <div
          aria-hidden
          className="absolute top-[9%] -right-[1.45em] flex h-[6.2em] w-[1.5em] items-center justify-center rounded-r-[0.45em] bg-[var(--paper)] shadow-[0.15em_0.2em_0.5em_-0.15em_rgb(0_0_0/0.35)]"
          style={{ boxShadow: "inset 1px 0 0 var(--paper-edge), 0.15em 0.2em 0.5em -0.15em rgb(0 0 0 / 0.35)" }}
        >
          <span className="font-display text-[0.72em] font-semibold text-[var(--chart-1)] [writing-mode:vertical-rl]">{title}</span>
        </div>
      )}

      {/* Dosyanın sonu: bütün sayfalar çevrilince görünür */}
      <div
        className={cn(
          "absolute inset-0 flex flex-col items-center justify-center px-[2.4em] text-center text-brand-foreground transition-opacity duration-500",
          atEnd ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      >
        <div style={{ filter: EMBOSS }}>
          <GunceMark size={Math.round(pw * 0.2)} tone="light" className="text-[color-mix(in_srgb,var(--brand-foreground)_55%,transparent)]" />
        </div>
        <p className="mt-[1em] font-display text-[2em] font-semibold tracking-tight">Dosyanın sonu</p>
        <p className="mt-[0.4em] text-[0.95em] opacity-80">
          Notların bu cihazda saklı. Bir dahaki özette <span className="font-serif italic">yine buradayız.</span>
        </p>
        <div className="mt-[1.6em] flex flex-wrap justify-center gap-[0.6em]">
          <button
            data-no-drag
            onClick={onRestart}
            className="rounded-full bg-white/15 px-[1.2em] py-[0.55em] text-[0.88em] font-medium ring-1 ring-white/25 transition-colors hover:bg-white/25"
          >
            Baştan oku
          </button>
          <button
            data-no-drag
            onClick={onClose}
            className="rounded-full bg-[var(--brand-foreground)] px-[1.2em] py-[0.55em] text-[0.88em] font-semibold text-[var(--sunset-4)] transition-transform hover:scale-[1.03] active:scale-95"
          >
            Dosyayı kapat
          </button>
        </div>
      </div>
    </div>
  );
}

/** Mum mühür: kapağı kapalı tutar; açarken ikiye çatlar ve masaya düşer */
function Seal({ d, cx, cy, broken, reseals, reduce }: { d: number; cx: number; cy: number; broken: boolean; reseals: number; reduce: boolean }) {
  const wax: React.CSSProperties = {
    background:
      "radial-gradient(circle at 34% 30%, color-mix(in srgb, var(--seal) 62%, white) 0%, var(--seal) 36%, color-mix(in srgb, var(--seal) 68%, black) 100%)",
    borderRadius: "47% 53% 50% 50% / 52% 46% 54% 48%",
    boxShadow: "0 0.3em 0.6em rgb(0 0 0 / 0.35), inset 0 -0.18em 0.3em rgb(0 0 0 / 0.28), inset 0 0.12em 0.2em rgb(255 255 255 / 0.25)",
  };
  const t = reduce ? { duration: 0 } : { duration: 0.62, ease: [0.5, 0, 0.75, 0.4] as const };
  const half = (side: -1 | 1) => (
    <motion.div
      className="absolute inset-0"
      style={{ clipPath: side < 0 ? "polygon(0 0, 54% 0, 46% 48%, 55% 62%, 48% 100%, 0 100%)" : "polygon(54% 0, 100% 0, 100% 100%, 48% 100%, 55% 62%, 46% 48%)" }}
      initial={false}
      animate={
        broken
          ? { x: side * d * 0.32, y: d * 1.1, rotate: side * 34, opacity: 0 }
          : { x: 0, y: 0, rotate: 0, opacity: 1 }
      }
      transition={t}
    >
      <div className="absolute inset-0" style={wax} />
      <div className="absolute inset-[15%] rounded-full" style={{ boxShadow: "inset 0 0 0 0.12em color-mix(in srgb, var(--seal-ink) 32%, transparent), inset 0 0.1em 0.2em rgb(0 0 0 / 0.3)" }} />
      <div className="absolute inset-0 grid place-items-center text-[var(--seal-ink)]" style={{ filter: "drop-shadow(0 -1px 0 rgb(0 0 0 / 0.3))" }}>
        <GunceMark size={Math.round(d * 0.48)} tone="light" />
      </div>
    </motion.div>
  );
  return (
    <div
      className="pointer-events-none absolute"
      style={{ left: cx - d / 2, top: cy - d / 2, width: d, height: d, transform: `translateZ(${COVER_Z + 2.5}px)`, zIndex: LAYER.seal }}
    >
      {/* Mühürün tuttuğu ip, kapağın kenarından dolanır */}
      <motion.div
        aria-hidden
        className="absolute top-1/2 h-[0.32em] -translate-y-1/2 rounded-full"
        style={{
          left: -d * 1.3,
          width: d * 1.9,
          background: "repeating-linear-gradient(60deg, var(--sunset-3) 0 3px, color-mix(in srgb, var(--sunset-3) 62%, var(--sunset-4)) 3px 5px)",
          boxShadow: "0 1px 2px rgb(0 0 0 / 0.3)",
        }}
        initial={false}
        animate={broken ? { opacity: 0, y: d * 0.6, rotate: 10 } : { opacity: 1, y: 0, rotate: 0 }}
        transition={reduce ? { duration: 0 } : { duration: 0.5, delay: broken ? 0.08 : 0 }}
      />
      <motion.div
        key={reseals}
        className="absolute inset-0"
        initial={reseals > 0 && !reduce ? { scale: 1.5, opacity: 0 } : false}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 420, damping: 18 }}
      >
        {/* Kırılmadan önce bir an bastırılır */}
        <motion.div
          className="absolute inset-0"
          initial={false}
          animate={broken && !reduce ? { scale: [1, 0.9, 1.06] } : { scale: 1 }}
          transition={{ duration: 0.28 }}
        >
          {half(-1)}
          {half(1)}
        </motion.div>
      </motion.div>
    </div>
  );
}

/* ─── Araç çubuğu ─── */

function ToolButton({
  label,
  onClick,
  active,
  disabled,
  compact,
  children,
  showLabel,
}: {
  label: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  compact?: boolean;
  showLabel?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={cn(
        "flex shrink-0 items-center justify-center gap-1.5 rounded-full text-sm font-medium transition-colors disabled:opacity-35",
        compact ? "size-9" : showLabel ? "h-10 px-3.5" : "size-10",
        active ? "bg-primary text-primary-foreground" : "text-foreground/80 hover:bg-foreground/[0.06] hover:text-foreground",
      )}
    >
      {children}
      {showLabel && !compact && <span>{label}</span>}
    </button>
  );
}

/** Kitabın yanında duran büyük çevirme oku */
function SideArrow({ side, offset, disabled, onClick }: { side: "left" | "right"; offset: number; disabled: boolean; onClick: () => void }) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <motion.button
      type="button"
      data-no-drag
      aria-label={side === "left" ? "Önceki sayfa" : "Sonraki sayfa"}
      onClick={onClick}
      disabled={disabled}
      initial={{ opacity: 0, x: side === "left" ? 8 : -8 }}
      animate={{ opacity: disabled ? 0.25 : 1, x: 0 }}
      transition={{ delay: 0.5, duration: 0.3 }}
      whileHover={disabled ? undefined : { x: side === "left" ? -3 : 3 }}
      whileTap={disabled ? undefined : { scale: 0.9 }}
      className="absolute top-1/2 z-10 grid size-12 -translate-y-1/2 place-items-center rounded-full border border-border/70 bg-popover/85 text-foreground shadow-[0_12px_30px_-14px_rgb(0_0_0/0.5)] backdrop-blur-md transition-colors hover:bg-popover disabled:pointer-events-none"
      style={{ [side]: `calc(50% - ${offset}px - 24px)` }}
    >
      <Icon className="size-6" />
    </motion.button>
  );
}

function Toolbar({
  compact,
  opened,
  pen,
  busy,
  canShoot,
  pageNo,
  cur,
  menu,
  setMenu,
  onOpen,
  onPrev,
  onNext,
  onGo,
  onPen,
  onShoot,
  people,
  onSend,
  tool,
  setTool,
  ink,
  setInk,
  canUndo,
  onUndo,
  onClear,
}: {
  compact: boolean;
  opened: boolean;
  pen: boolean;
  busy: boolean;
  canShoot: boolean;
  pageNo: string;
  cur: number;
  menu: null | "toc" | "send";
  setMenu: (m: null | "toc" | "send") => void;
  onOpen: () => void;
  onPrev: () => void;
  onNext: () => void;
  onGo: (i: number) => void;
  onPen: (on?: boolean) => void;
  onShoot: () => void;
  people: User[];
  onSend: (u: User) => void;
  tool: DrawTool;
  setTool: (t: DrawTool) => void;
  ink: InkToken;
  setInk: (i: InkToken) => void;
  canUndo: boolean;
  onUndo: () => void;
  onClear: () => void;
}) {
  const sep = <span aria-hidden className="mx-0.5 h-6 w-px shrink-0 bg-border" />;
  return (
    <div className="relative" data-no-drag>
      <motion.div
        layout
        transition={{ type: "spring", stiffness: 420, damping: 36 }}
        className="flex items-center gap-0.5 rounded-full border border-border/70 bg-popover/92 p-1.5 shadow-[0_18px_40px_-18px_rgb(0_0_0/0.45)] backdrop-blur-md"
      >
        {!opened ? (
          <>
            <p className="px-3 text-sm text-muted-foreground">
              Mühürlü dosya{compact ? "" : " · dokun ya da Enter"}
            </p>
            <button
              type="button"
              onClick={onOpen}
              className="h-10 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm transition-transform hover:scale-[1.03] active:scale-95"
            >
              Dosyayı aç
            </button>
          </>
        ) : pen ? (
          <>
            {!compact && (
              <>
                <ToolButton compact={compact} label="Önceki sayfa" disabled={cur <= 0} onClick={onPrev}>
                  <ChevronLeft className="size-5" />
                </ToolButton>
                <span className="min-w-12 text-center font-display text-sm font-semibold text-foreground tabular-nums">{pageNo}</span>
                <ToolButton compact={compact} label="Sonraki sayfa" disabled={cur >= N - 1} onClick={onNext}>
                  <ChevronRight className="size-5" />
                </ToolButton>
                {sep}
              </>
            )}
            <ToolButton compact={compact} label="Kalem" active={tool === "pen"} onClick={() => setTool("pen")}>
              <PenLine className="size-4" />
            </ToolButton>
            <ToolButton compact={compact} label="Fosforlu" active={tool === "marker"} onClick={() => setTool("marker")}>
              <Highlighter className="size-4" />
            </ToolButton>
            <ToolButton compact={compact} label="Silgi" active={tool === "eraser"} onClick={() => setTool("eraser")}>
              <Eraser className="size-4" />
            </ToolButton>
            {sep}
            <div className="flex items-center" role="radiogroup" aria-label="Kalem rengi">
              {INKS.map((k) => (
                <button
                  key={k.id}
                  type="button"
                  role="radio"
                  aria-checked={ink === k.id}
                  aria-label={k.label}
                  title={k.label}
                  disabled={tool === "marker"}
                  onClick={() => {
                    setInk(k.id);
                    if (tool === "eraser") setTool("pen");
                  }}
                  className={cn("grid place-items-center rounded-full disabled:opacity-30", compact ? "size-8" : "size-9")}
                >
                  <span
                    className={cn("size-[18px] rounded-full transition-transform", ink === k.id && tool !== "marker" && "scale-110 ring-2 ring-foreground/70 ring-offset-2 ring-offset-popover")}
                    style={{ background: `var(--${k.id})` }}
                  />
                </button>
              ))}
            </div>
            {sep}
            <ToolButton compact={compact} label="Geri al" disabled={!canUndo} onClick={onUndo}>
              <Undo2 className="size-4" />
            </ToolButton>
            <ToolButton compact={compact} label="Sayfayı temizle" onClick={onClear}>
              <Trash2 className="size-4" />
            </ToolButton>
            <button
              type="button"
              onClick={() => onPen(false)}
              className={cn(
                "ml-0.5 flex items-center gap-1.5 rounded-full bg-primary font-semibold text-primary-foreground",
                compact ? "size-9 justify-center" : "h-10 px-4 text-sm",
              )}
              aria-label="Kalemi bırak"
            >
              <Check className="size-4" />
              {!compact && "Bitti"}
            </button>
          </>
        ) : (
          <>
            <ToolButton compact={compact} label="Önceki sayfa" disabled={cur <= 0} onClick={onPrev}>
              <ChevronLeft className="size-5" />
            </ToolButton>
            <button
              type="button"
              onClick={() => setMenu(menu === "toc" ? null : "toc")}
              aria-expanded={menu === "toc"}
              aria-label="İçindekiler"
              className="h-9 min-w-14 rounded-full px-2.5 font-display text-sm font-semibold text-foreground tabular-nums transition-colors hover:bg-foreground/[0.06]"
            >
              {pageNo}
            </button>
            <ToolButton compact={compact} label="Sonraki sayfa" disabled={cur >= N} onClick={onNext}>
              <ChevronRight className="size-5" />
            </ToolButton>
            {sep}
            <ToolButton compact={compact} showLabel label="Kalem" disabled={cur >= N} onClick={() => onPen(true)}>
              <PenLine className="size-4" />
            </ToolButton>
            <ToolButton compact={compact} showLabel label="Fotoğraf" disabled={!canShoot} onClick={onShoot}>
              <Camera className="size-4" />
            </ToolButton>
            <ToolButton
              compact={compact}
              showLabel
              label="Gönder"
              active={menu === "send"}
              disabled={!canShoot || people.length === 0}
              onClick={() => setMenu(menu === "send" ? null : "send")}
            >
              <Send className="size-4" />
            </ToolButton>
          </>
        )}
      </motion.div>

      <AnimatePresence>
        {menu && opened && !pen && (
          <motion.div
            key={menu}
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            className={cn(
              "absolute bottom-full mb-2 max-h-[58vh] w-64 overflow-y-auto rounded-2xl border border-border/70 bg-popover p-1.5 shadow-[0_20px_44px_-18px_rgb(0_0_0/0.5)]",
              menu === "toc" ? "left-1/2 -translate-x-1/2" : "right-0",
            )}
          >
            {menu === "toc" ? (
              <>
                <p className="px-3 pt-1.5 pb-1 text-xs text-muted-foreground">İçindekiler</p>
                {PAGES.map((p, i) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onGo(i)}
                    className={cn(
                      "flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm transition-colors hover:bg-foreground/[0.05]",
                      i === cur ? "font-semibold text-foreground" : "text-foreground/80",
                    )}
                  >
                    <span className="truncate">{p.title}</span>
                    <span className="font-display text-xs text-muted-foreground tabular-nums">{i + 1}</span>
                  </button>
                ))}
              </>
            ) : (
              <>
                <p className="px-3 pt-1.5 pb-1 text-xs text-muted-foreground">Bu sayfanın fotoğrafını kime gönderelim?</p>
                {people.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    disabled={busy}
                    onClick={() => onSend(u)}
                    className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-foreground/[0.05] disabled:opacity-50"
                  >
                    <Avatar name={u.name} size="sm" />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-foreground">{u.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">{u.title}</span>
                    </span>
                  </button>
                ))}
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
