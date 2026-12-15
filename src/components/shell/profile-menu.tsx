"use client";

import { AnimatePresence, motion } from "motion/react";
import {
  ChevronDown,
  Compass,
  Headphones,
  LogOut,
  PanelLeft,
  PanelLeftClose,
  PanelLeftDashed,
  Search,
  Smile,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { useSignOut } from "@/features/auth/use-sign-out";
import { FocusBadge, useFocusActions, useTick } from "@/features/focus/components";
import { clock, useFocus } from "@/features/focus/store";
import { startTour } from "@/features/tour/store";
import { Sheet } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useLayout, type MenuMode } from "@/stores/layout";
import { useWorkspace } from "@/stores/workspace";
import { activeNav, navFor } from "./nav";
import { useShell } from "./shell-context";

export const ROLE_LABEL = { OWNER: "Patron", MANAGER: "Şube Müdürü", EMPLOYEE: "Çalışan" } as const;

const MENU_NEXT: Record<MenuMode, MenuMode> = { full: "mini", mini: "hidden", hidden: "full" };
const MENU_INFO: Record<MenuMode, { label: string; icon: typeof PanelLeft }> = {
  full: { label: "Tam", icon: PanelLeft },
  mini: { label: "Dar", icon: PanelLeftClose },
  hidden: { label: "Gizli", icon: PanelLeftDashed },
};

/** Kontrol merkezi kutucuğu: simge + ad + küçük alt yazı */
function Tile({
  icon,
  label,
  sub,
  active,
  onClick,
  className,
  title,
}: {
  icon: React.ReactNode;
  label: React.ReactNode;
  sub?: React.ReactNode;
  active?: boolean;
  onClick: () => void;
  className?: string;
  title?: string;
}) {
  return (
    <motion.button
      whileTap={{ scale: 0.94 }}
      onClick={onClick}
      title={title}
      className={cn(
        "flex h-[4.25rem] flex-col items-center justify-center gap-1 rounded-2xl transition-colors",
        active ? "bg-primary/12 text-primary" : "bg-muted/60 text-foreground/80 hover:bg-muted hover:text-foreground",
        className,
      )}
    >
      {icon}
      <span className="text-[11.5px] leading-none font-medium tabular-nums">{label}</span>
      {sub && <span className="text-[10px] leading-none opacity-70">{sub}</span>}
    </motion.button>
  );
}

/** Seçilebilir odak süreleri (dk); null = ben kapatana kadar */
const STEPS: (number | null)[] = [5, 10, 15, 20, 25, 30, 40, 45, 50, 60, 75, 90, 120, 150, 180, null];
const LAST_KEY = "gunce-focus-last";

/**
 * Odak kutucuğu: tekerlekle (mobilde yukarı/aşağı kaydırarak, klavyede oklarla) süre ayarlanır,
 * dokununca başlar. Açıkken geri sayım gösterir, dokununca biter.
 */
function FocusTile({ onDone }: { onDone: () => void }) {
  const mine = useFocus((s) => s.mine);
  const now = useTick(1000);
  const { start, stop } = useFocusActions();
  const [idx, setIdx] = useState(4); // 25 dk
  const [dir, setDir] = useState(1);
  const ref = useRef<HTMLButtonElement>(null);
  const lastWheel = useRef(0);
  const dragged = useRef(false);

  // Son seçilen süre hatırlanır
  useEffect(() => {
    const saved = Number(localStorage.getItem(LAST_KEY));
    const i = STEPS.indexOf(saved === -1 ? null : saved);
    // localStorage yalnızca tarayıcıda okunabilir
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (localStorage.getItem(LAST_KEY) && i >= 0) setIdx(i);
  }, []);

  const step = (d: number) => {
    setDir(d);
    setIdx((i) => {
      const n = Math.max(0, Math.min(STEPS.length - 1, i + d));
      const v = STEPS[n];
      localStorage.setItem(LAST_KEY, String(v ?? -1));
      return n;
    });
  };

  // Tekerlek: menü kaymasın, süre değişsin
  useEffect(() => {
    const el = ref.current;
    if (!el || mine) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const t = performance.now();
      if (t - lastWheel.current < 70 || Math.abs(e.deltaY) < 2) return;
      lastWheel.current = t;
      step(e.deltaY < 0 ? 1 : -1);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [mine]);

  if (mine) {
    const left = now == null ? "··:··" : mine.until == null ? clock(now - mine.startedAt) : clock(mine.until - now);
    return (
      <Tile
        active
        title="Odağı bitir"
        onClick={stop}
        icon={
          <span className="relative flex size-4 items-center justify-center">
            <span className="absolute size-3 animate-ping rounded-full bg-primary/40" />
            <Headphones className="relative size-4" />
          </span>
        }
        label={left}
        sub="Bitir"
      />
    );
  }

  const v = STEPS[idx];
  // Mobil: yukarı/aşağı kaydırarak ayarla (her ~16px bir adım)
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse") return;
    const y0 = e.clientY;
    let acc = 0;
    dragged.current = false;
    const move = (ev: PointerEvent) => {
      const d = Math.trunc((y0 - ev.clientY) / 16);
      if (d !== acc) {
        step(d - acc);
        acc = d;
        dragged.current = true;
      }
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  return (
    <motion.button
      ref={ref}
      whileTap={{ scale: 0.96 }}
      onPointerDown={onPointerDown}
      onClick={() => {
        if (dragged.current) return void (dragged.current = false);
        start(v);
        onDone();
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowUp" || e.key === "ArrowRight") {
          e.preventDefault();
          step(1);
        }
        if (e.key === "ArrowDown" || e.key === "ArrowLeft") {
          e.preventDefault();
          step(-1);
        }
      }}
      title="Tekerlekle süreyi ayarla · dokun: başlat"
      aria-label={`Odak modu: ${v == null ? "sınırsız" : `${v} dakika`}. Başlat`}
      className="group relative flex h-[4.25rem] touch-none flex-col items-center justify-center gap-1 overflow-hidden rounded-2xl bg-muted/60 text-foreground/80 transition-colors hover:bg-muted hover:text-foreground"
    >
      {/* Süre çubuğu: seçilen süre kadar dolar */}
      <span
        className="absolute inset-x-0 bottom-0 bg-primary/10 transition-[height] duration-300"
        style={{ height: `${v == null ? 100 : Math.min(100, (v / 180) * 100)}%` }}
      />
      <span className="relative flex items-center gap-1">
        <Headphones className="size-4" />
      </span>
      <span className="relative h-3.5 overflow-hidden">
        <AnimatePresence mode="popLayout" initial={false} custom={dir}>
          <motion.span
            key={idx}
            custom={dir}
            initial={{ y: dir > 0 ? 12 : -12, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: dir > 0 ? -12 : 12, opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="block text-[12px] leading-none font-semibold tabular-nums"
          >
            {v == null ? "∞" : `${v} dk`}
          </motion.span>
        </AnimatePresence>
      </span>
      <span className="relative text-[10px] leading-none opacity-70">Odak</span>
      {/* İpucu okları */}
      <span className="absolute top-1/2 right-1.5 flex -translate-y-1/2 flex-col text-[8px] leading-[9px] opacity-0 transition-opacity group-hover:opacity-50">
        <span>▲</span>
        <span>▼</span>
      </span>
    </motion.button>
  );
}

/** Menünün içeriği — masaüstünde kapsülün içinde, mobilde alt panelde. */
function MenuBody({ onNavigate }: { onNavigate: () => void }) {
  const { viewer, impersonator, modules } = useShell();
  const pathname = usePathname();
  const current = activeNav(pathname);
  const setPalette = useWorkspace((s) => s.setPalette);
  const setPicker = useWorkspace((s) => s.setAvatarPicker);
  const menu = useLayout((s) => s.menu);
  const setMenu = useLayout((s) => s.setMenu);
  const pages = navFor(viewer.role, { viewOnly: !!impersonator, modules });
  const MenuIcon = MENU_INFO[menu].icon;

  return (
    <div className="px-2 text-sm">
      <button
        onClick={() => {
          onNavigate();
          setPalette(true);
        }}
        className="flex h-10 w-full items-center gap-2.5 rounded-xl bg-muted/60 px-3 text-muted-foreground transition-colors hover:text-foreground"
      >
        <Search className="size-4" />
        <span className="flex-1 text-left">Ara veya git…</span>
        <kbd className="hidden rounded-md border border-border bg-card px-1.5 py-0.5 font-mono text-[10px] lg:inline">
          Ctrl K
        </kbd>
      </button>

      {/* Sayfalar: uygulama başlatıcı */}
      <div className="mt-2 grid grid-cols-4 gap-0.5 lg:grid-cols-5">
        {pages.map((p) => {
          const active = current?.href === p.href;
          return (
            <Link
              key={p.href}
              href={p.href}
              onClick={onNavigate}
              title={p.label}
              className={cn(
                "group flex flex-col items-center gap-1 rounded-xl py-2 transition-colors",
                active ? "text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
              )}
            >
              <span
                className={cn(
                  "grid size-9 place-items-center rounded-xl transition-transform group-hover:-translate-y-0.5",
                  active ? "bg-primary text-primary-foreground shadow-[0_6px_14px_-6px_var(--primary)]" : "bg-muted/70",
                )}
              >
                <p.icon className="size-[17px]" />
              </span>
              <span className={cn("max-w-full truncate px-0.5 text-[11px] leading-none", active && "font-semibold")}>
                {p.short ?? p.label}
              </span>
            </Link>
          );
        })}
      </div>

      {/* Hızlı düğmeler */}
      <div className="mt-2 grid grid-cols-3 gap-1.5 border-t border-border pt-2.5 pb-1.5 lg:grid-cols-4">
        {modules.odak && <FocusTile onDone={onNavigate} />}
        <Tile
          className="hidden lg:flex"
          title="Sol menü (Ctrl B) · dokun: değiştir"
          onClick={() => setMenu(MENU_NEXT[menu])}
          icon={
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={menu}
                initial={{ opacity: 0, rotate: -20 }}
                animate={{ opacity: 1, rotate: 0 }}
                exit={{ opacity: 0, rotate: 20 }}
                transition={{ duration: 0.15 }}
              >
                <MenuIcon className="size-4" />
              </motion.span>
            </AnimatePresence>
          }
          label="Menü"
          sub={MENU_INFO[menu].label}
        />
        <Tile
          title="Güni ile turu başlat"
          onClick={() => {
            onNavigate();
            startTour();
          }}
          icon={<Compass className="size-4" />}
          label="Rehber"
        />
        <Tile
          title="Avatarını değiştir"
          onClick={() => {
            onNavigate();
            setPicker(true);
          }}
          icon={<Smile className="size-4" />}
          label="Avatar"
        />
      </div>
    </div>
  );
}

/** Menünün başındaki e-posta satırı: Hesabım sayfasına götürür */
function AccountLink({ email, onNavigate }: { email: string; onNavigate: () => void }) {
  const active = usePathname() === "/hesabim";
  return (
    <Link
      href="/hesabim"
      onClick={onNavigate}
      title="Hesabım: profil, şifre, cihazlar"
      className={cn(
        "group flex h-8 min-w-0 flex-1 items-center gap-2 rounded-full px-2.5 text-xs transition-colors",
        active ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      <UserRound className="size-3.5 shrink-0" />
      <span className="min-w-0 truncate">{email}</span>
      <span className="ml-auto shrink-0 font-medium opacity-0 transition-opacity group-hover:opacity-100">Hesabım →</span>
    </Link>
  );
}

function LogoutButton() {
  const { viewer } = useShell();
  const { signOut, pending } = useSignOut(viewer.email);
  return (
    <button
      type="button"
      onClick={signOut}
      disabled={pending}
      title="Çıkış yap"
      className="flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-60"
    >
      <LogOut className={cn("size-3.5", pending && "animate-pulse")} />
      {pending ? "Çıkılıyor…" : "Çıkış"}
    </button>
  );
}

/**
 * Masaüstü profil kapsülü: avatar + ad + rol.
 * Tıklanınca altında menü paneli açılır (kapsül yerinde sabit kalır).
 */
export function ProfileCapsule() {
  const { viewer } = useShell();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Profil menüsü"
        data-tour="profile"
        className={cn(
          "shadow-soft flex h-12 w-[17rem] items-center gap-3 rounded-full border bg-glass pr-3 pl-1.5 text-left backdrop-blur-xl transition-colors",
          open ? "border-primary/40 bg-card" : "border-border hover:bg-card",
        )}
      >
        <span className="relative">
          <Avatar name={viewer.name} size="md" className="size-9" />
          <FocusBadge userId={viewer.id} size="xs" />
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-sm font-medium">{viewer.name}</span>
          <span className="block truncate text-xs text-muted-foreground">{ROLE_LABEL[viewer.role]}</span>
        </span>
        <ChevronDown
          className={cn("size-4 text-muted-foreground transition-transform duration-300", open && "rotate-180")}
        />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            key="menu"
            role="menu"
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98, transition: { duration: 0.14 } }}
            transition={{ type: "spring", stiffness: 460, damping: 34 }}
            className="absolute top-[calc(100%+0.5rem)] right-0 z-50 w-[22rem] origin-top-right overflow-hidden rounded-[22px] border border-border bg-card pb-1 shadow-[0_30px_70px_-20px_rgb(var(--shadow-color)/0.4)]"
          >
            <div className="flex items-center gap-1 pt-2 pr-2 pb-1.5 pl-2">
              <AccountLink email={viewer.email} onNavigate={() => setOpen(false)} />
              <LogoutButton />
            </div>
            <MenuBody onNavigate={() => setOpen(false)} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Mobil: avatar düğmesi → alttan açılan profil paneli. */
export function MobileProfileButton() {
  const { viewer } = useShell();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label="Profil menüsü"
        data-tour="profile"
        className="relative rounded-full"
      >
        <Avatar name={viewer.name} size="md" className="size-10 ring-2 ring-card" />
        <FocusBadge userId={viewer.id} size="xs" />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)}>
        <div className="flex items-center gap-2 px-3 pt-2 pb-3">
          <Link
            href="/hesabim"
            onClick={() => setOpen(false)}
            className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl px-2 py-1.5 transition-colors active:bg-muted"
          >
            <Avatar name={viewer.name} size="lg" />
            <span className="min-w-0 flex-1">
              <span className="block font-display text-lg font-semibold tracking-tight">{viewer.name}</span>
              <span className="flex items-center gap-1 text-sm text-muted-foreground">
                <span className="truncate">{ROLE_LABEL[viewer.role]} · {viewer.title}</span>
              </span>
              <span className="mt-0.5 flex items-center gap-1 text-xs font-medium text-primary">
                <UserRound className="size-3" />
                Hesabım
              </span>
            </span>
          </Link>
          <LogoutButton />
        </div>
        <div className="pb-4">
          <MenuBody onNavigate={() => setOpen(false)} />
        </div>
      </Sheet>
    </>
  );
}
