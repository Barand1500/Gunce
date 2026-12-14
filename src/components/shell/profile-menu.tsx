"use client";

import { AnimatePresence, motion } from "motion/react";
import {
  ChevronDown,
  Compass,
  LogOut,
  Monitor,
  Moon,
  PanelLeft,
  PanelLeftDashed,
  PanelLeftClose,
  Search,
  Smile,
  Sun,
} from "lucide-react";
import { useTheme } from "next-themes";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useMounted } from "@/components/brand/intro";
import { Avatar } from "@/components/ui/avatar";
import { FocusBadge, FocusPicker } from "@/features/focus/components";
import { startTour } from "@/features/tour/store";
import { Sheet } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useLayout, type MenuMode } from "@/stores/layout";
import { useWorkspace } from "@/stores/workspace";
import { activeNav, navFor } from "./nav";
import { useShell } from "./shell-context";

export const ROLE_LABEL = { OWNER: "Patron", MANAGER: "Şube Müdürü", EMPLOYEE: "Çalışan" } as const;

const MENUS: { id: MenuMode; label: string; icon: typeof Sun }[] = [
  { id: "full", label: "Tam", icon: PanelLeft },
  { id: "mini", label: "Dar", icon: PanelLeftClose },
  { id: "hidden", label: "Gizli", icon: PanelLeftDashed },
];

/** Masaüstü: sol menünün görünümü (Tema seçicisiyle aynı düzen) */
function MenuModePicker() {
  const menu = useLayout((s) => s.menu);
  const setMenu = useLayout((s) => s.setMenu);
  return (
    <div className="hidden lg:block">
      <p className="flex items-center px-4 pt-4 pb-1.5 text-xs text-muted-foreground">
        Sol menü
        <kbd className="ml-auto rounded border border-border bg-card px-1 font-mono text-[10px]">Ctrl B</kbd>
      </p>
      <div className="mx-2 grid grid-cols-3 gap-1 rounded-xl bg-muted/60 p-1">
        {MENUS.map((m) => {
          const active = menu === m.id;
          return (
            <button
              key={m.id}
              onClick={() => setMenu(m.id)}
              className={cn(
                "relative flex h-9 items-center justify-center gap-1.5 rounded-lg transition-colors",
                active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {active && (
                <motion.span
                  layoutId="menu-seg"
                  className="shadow-soft absolute inset-0 rounded-lg border border-border bg-card"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                />
              )}
              <m.icon className="relative size-3.5" />
              <span className="relative">{m.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const THEMES = [
  { id: "light", label: "Açık", icon: Sun },
  { id: "dark", label: "Koyu", icon: Moon },
  { id: "system", label: "Sistem", icon: Monitor },
] as const;

/** Menünün içeriği — masaüstünde kapsülün içinde, mobilde alt panelde. */
function MenuBody({ onNavigate }: { onNavigate: () => void }) {
  const { viewer } = useShell();
  const pathname = usePathname();
  const current = activeNav(pathname);
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();
  const setPalette = useWorkspace((s) => s.setPalette);
  const setPicker = useWorkspace((s) => s.setAvatarPicker);
  const pages = navFor(viewer.role).filter((n) => n.group !== "system");

  return (
    <div className="text-sm">
      <button
        onClick={() => {
          onNavigate();
          setPalette(true);
        }}
        className="mx-2 mt-1 flex h-10 w-[calc(100%-1rem)] items-center gap-2.5 rounded-xl bg-muted/70 px-3 text-muted-foreground transition-colors hover:text-foreground"
      >
        <Search className="size-4" />
        <span className="flex-1 text-left">Ara veya git…</span>
        <kbd className="rounded-md border border-border bg-card px-1.5 py-0.5 font-mono text-[10px]">Ctrl K</kbd>
      </button>

      <p className="px-4 pt-4 pb-1.5 text-xs text-muted-foreground">Sayfalar</p>
      <div className="grid grid-cols-2 gap-0.5 px-2">
        {pages.map((p) => {
          const active = current?.href === p.href;
          return (
            <Link
              key={p.href}
              href={p.href}
              onClick={onNavigate}
              className={cn(
                "flex h-10 items-center gap-2.5 rounded-xl px-3 transition-colors",
                active
                  ? "bg-muted font-medium text-foreground"
                  : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
              )}
            >
              <p.icon className={cn("size-4", active && "text-primary")} />
              {p.short ?? p.label}
            </Link>
          );
        })}
      </div>

      <FocusPicker onDone={onNavigate} />

      <MenuModePicker />

      <p className="px-4 pt-4 pb-1.5 text-xs text-muted-foreground">Tema</p>
      <div className="mx-2 grid grid-cols-3 gap-1 rounded-xl bg-muted/60 p-1">
        {THEMES.map((t) => {
          const active = mounted && theme === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTheme(t.id)}
              className={cn(
                "relative flex h-9 items-center justify-center gap-1.5 rounded-lg transition-colors",
                active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {active && (
                <motion.span
                  layoutId="theme-seg"
                  className="shadow-soft absolute inset-0 rounded-lg border border-border bg-card"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                />
              )}
              <t.icon className="relative size-3.5" />
              <span className="relative">{t.label}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 border-t border-border p-2">
        <button
          onClick={() => {
            onNavigate();
            startTour();
          }}
          className="flex h-10 w-full items-center gap-2.5 rounded-xl px-3 text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
        >
          <Compass className="size-4" />
          Rehberi başlat
        </button>
        <button
          onClick={() => {
            onNavigate();
            setPicker(true);
          }}
          className="flex h-10 w-full items-center gap-2.5 rounded-xl px-3 text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
        >
          <Smile className="size-4" />
          Avatarını değiştir
        </button>
        <Link
          href="/giris"
          className="flex h-10 w-full items-center gap-2.5 rounded-xl px-3 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
        >
          <LogOut className="size-4" />
          Çıkış yap
        </Link>
      </div>
    </div>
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
            <div className="px-4 pt-3.5 pb-2">
              <p className="truncate text-xs text-muted-foreground">{viewer.email}</p>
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
          <div className="min-w-0">
            <p className="font-display text-lg font-semibold tracking-tight">{viewer.name}</p>
            <p className="text-sm text-muted-foreground">
              {ROLE_LABEL[viewer.role]} · {viewer.title}
            </p>
          </div>
        </div>
        <div className="pb-4">
          <MenuBody onNavigate={() => setOpen(false)} />
        </div>
      </Sheet>
    </>
  );
}
