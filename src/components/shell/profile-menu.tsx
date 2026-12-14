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
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { FocusBadge, useFocusActions, useTick } from "@/features/focus/components";
import { clock, FOCUS_OPTIONS, useFocus } from "@/features/focus/store";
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

/** Odak kutucuğu: dokun → başlat / bitir. Alttaki süreye dokununca süre değişir. */
function FocusTile({ onDone }: { onDone: () => void }) {
  const mine = useFocus((s) => s.mine);
  const now = useTick(1000);
  const { start, stop } = useFocusActions();
  const [opt, setOpt] = useState(0);
  const o = FOCUS_OPTIONS[opt];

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
  return (
    <Tile
      title={`${o.hint} · başlat`}
      onClick={() => {
        start(o.minutes);
        onDone();
      }}
      icon={<Headphones className="size-4" />}
      label="Odak"
      sub={
        <span
          role="button"
          tabIndex={0}
          title="Süreyi değiştir"
          onClick={(e) => {
            e.stopPropagation();
            setOpt((i) => (i + 1) % FOCUS_OPTIONS.length);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              e.stopPropagation();
              setOpt((i) => (i + 1) % FOCUS_OPTIONS.length);
            }
          }}
          className="rounded-full border border-current/20 px-1.5 py-px"
        >
          {o.label} ↻
        </span>
      }
    />
  );
}

/** Menünün içeriği — masaüstünde kapsülün içinde, mobilde alt panelde. */
function MenuBody({ onNavigate }: { onNavigate: () => void }) {
  const { viewer } = useShell();
  const pathname = usePathname();
  const current = activeNav(pathname);
  const setPalette = useWorkspace((s) => s.setPalette);
  const setPicker = useWorkspace((s) => s.setAvatarPicker);
  const menu = useLayout((s) => s.menu);
  const setMenu = useLayout((s) => s.setMenu);
  const pages = navFor(viewer.role).filter((n) => n.group !== "system");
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
        <FocusTile onDone={onNavigate} />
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

function LogoutButton() {
  return (
    <Link
      href="/giris"
      title="Çıkış yap"
      className="flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
    >
      <LogOut className="size-3.5" />
      Çıkış
    </Link>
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
            <div className="flex items-center gap-2 pt-2.5 pr-2 pb-2 pl-4">
              <p className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{viewer.email}</p>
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
        <div className="flex items-center gap-3 px-5 pt-2 pb-3">
          <Avatar name={viewer.name} size="lg" />
          <div className="min-w-0 flex-1">
            <p className="font-display text-lg font-semibold tracking-tight">{viewer.name}</p>
            <p className="text-sm text-muted-foreground">
              {ROLE_LABEL[viewer.role]} · {viewer.title}
            </p>
          </div>
          <LogoutButton />
        </div>
        <div className="pb-4">
          <MenuBody onNavigate={() => setOpen(false)} />
        </div>
      </Sheet>
    </>
  );
}
