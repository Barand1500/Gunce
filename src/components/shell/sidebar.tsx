"use client";

import { motion } from "motion/react";
import { PanelLeftClose, PanelLeftDashed, PanelLeftOpen, PenLine, Pin } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { GunceLogo, GunceMark } from "@/components/brand/gunce-logo";
import { AvatarStack } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { useMeetStore } from "@/features/meet/store";
import { useFocus } from "@/features/focus/store";
import { MENU_WIDTH, useLayout, type MenuMode } from "@/stores/layout";
import { useWorkspace } from "@/stores/workspace";
import { activeNav, NAV_GROUPS, navFor } from "./nav";
import { useShell } from "./shell-context";
import { SidebarWidget } from "./sidebar-widget";

export function Sidebar({ mode, onMode }: { mode: MenuMode; onMode: (m: MenuMode) => void }) {
  const toggleHidden = useLayout((s) => s.toggleHidden);
  const [peek, setPeek] = useState(false);
  const [drag, setDrag] = useState<number | null>(null);
  const peekTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hidden = mode === "hidden";
  // Sürüklerken canlı genişlik; gizliyken kenara gelince tam genişlikte süzülür
  const width = drag ?? (hidden ? MENU_WIDTH.full : MENU_WIDTH[mode]);
  const collapsed = drag != null ? drag < 180 : mode === "mini";
  const offscreen = hidden && !peek && drag == null;
  const onToggle = () => onMode(mode === "mini" ? "full" : "mini");

  // Ctrl/Cmd + B: menüyü gizle / geri getir
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "b") {
        e.preventDefault();
        setPeek(false);
        toggleHidden();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleHidden]);

  // Sağ kenardaki tutamaktan sürükle: sola çek → dar → gizli, sağa çek → tam
  const startDrag = (e: React.PointerEvent) => {
    e.preventDefault();
    const x0 = e.clientX;
    const w0 = width;
    let last = w0;
    const move = (ev: PointerEvent) => {
      last = Math.max(0, Math.min(300, w0 + ev.clientX - x0));
      setDrag(last);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      setDrag(null);
      setPeek(false);
      if (Math.abs(last - w0) < 4) return onToggle(); // tıklama: daralt/genişlet
      onMode(last < 56 ? "hidden" : last < 180 ? "mini" : "full");
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const pathname = usePathname();
  const current = activeNav(pathname);
  const { viewer, presence, users, unreadChat, impersonator, modules } = useShell();
  const openComposer = useWorkspace((s) => s.setComposer);
  const items = navFor(viewer.role, { viewOnly: !!impersonator, modules });
  const online = presence.filter((p) => p.status !== "OFFLINE" && p.userId !== viewer.id);
  const nameOf = (id: string) => users.find((u) => u.id === id)?.name ?? "";
  const focusOthers = useFocus((s) => s.others);
  const focused = useFocus((s) => !!s.mine);
  const focusNames = online.filter((p) => focusOthers[p.userId]).map((p) => nameOf(p.userId));
  const canWatch = viewer.role !== "EMPLOYEE" && modules.canli;
  // Toplantı: odadaysan odandaki kişi sayısı, değilsen süren odalardaki toplam kişi
  const meetCount = useMeetStore((s) =>
    s.room ? s.room.participants.length : s.rooms.reduce((n, r) => n + r.people.length, 0),
  );
  const inMeet = useMeetStore((s) => !!s.room);

  return (
    <>
      {/* Gizliyken: sol kenar sıcak bölge + ince tutamak */}
      {hidden && (
        <>
          <div
            aria-hidden
            className="fixed inset-y-0 left-0 z-40 hidden w-2.5 lg:block"
            onMouseEnter={() => {
              peekTimer.current = setTimeout(() => setPeek(true), 120);
            }}
            onMouseLeave={() => peekTimer.current && clearTimeout(peekTimer.current)}
          />
          <motion.button
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: peek ? 0 : 1, x: 0 }}
            onClick={() => onMode(useLayout.getState().lastVisible)}
            onMouseEnter={() => setPeek(true)}
            title="Menüyü göster (Ctrl B)"
            aria-label="Menüyü göster"
            className="group fixed top-1/2 left-0 z-40 hidden h-20 w-3 -translate-y-1/2 items-center lg:flex"
          >
            <span className="ml-1 h-12 w-1 rounded-full bg-foreground/15 transition-all group-hover:h-16 group-hover:w-1.5 group-hover:bg-primary/60" />
          </motion.button>
        </>
      )}
      <motion.aside
        className={cn("fixed top-[var(--viewas,0px)] bottom-0 left-0 hidden p-3 lg:block", hidden ? "z-50" : "z-40")}
        initial={false}
        animate={{ width, x: offscreen ? -width - 24 : 0 }}
        transition={drag != null ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 38 }}
        onMouseLeave={() => hidden && drag == null && setPeek(false)}
      >
        {/* Sağ kenar tutamağı: sürükle ya da tıkla */}
        <button
          onPointerDown={startDrag}
          title="Sürükle: daralt / gizle · Tıkla: daralt"
          aria-label="Menü genişliğini ayarla"
          className="group absolute inset-y-8 -right-1.5 z-10 flex w-3 cursor-col-resize items-center justify-center"
        >
          <span
            className={cn(
              "h-10 w-1 rounded-full bg-transparent transition-all group-hover:h-16 group-hover:bg-primary/50",
              drag != null && "h-20 bg-primary/70",
            )}
          />
        </button>
        <div
          className={cn(
            "flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card transition-[box-shadow,opacity]",
            hidden ? "shadow-[0_24px_60px_-20px_rgb(var(--shadow-color)/0.45)]" : "shadow-soft",
            drag != null && drag < 56 && "opacity-50",
          )}
        >
          {/* Logo */}
          <div className={cn("flex h-16 shrink-0 items-center px-4", collapsed ? "justify-center" : "justify-between")}>
            <Link href="/panel" aria-label="Günce">
              {collapsed ? <GunceMark size={30} /> : <GunceLogo size={28} />}
            </Link>
            {!collapsed &&
              (hidden ? (
                <button
                  onClick={() => {
                    setPeek(false);
                    onMode(useLayout.getState().lastVisible);
                  }}
                  title="Menüyü sabitle (Ctrl B)"
                  aria-label="Menüyü sabitle"
                  className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <Pin className="size-4" />
                </button>
              ) : (
                <span className="flex items-center gap-0.5">
                  <button
                    onClick={() => onMode("hidden")}
                    title="Menüyü gizle (Ctrl B)"
                    aria-label="Menüyü gizle"
                    className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <PanelLeftDashed className="size-[18px]" />
                  </button>
                  <button
                    onClick={onToggle}
                    title="Menüyü daralt"
                    aria-label="Menüyü daralt"
                    className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <PanelLeftClose className="size-[18px]" />
                  </button>
                </span>
              ))}
          </div>

          {/* Rapor yaz */}
          <div className="px-3 pt-1 pb-2">
            <button
              onClick={() => openComposer(true)}
              data-tour="compose"
              className="group relative flex h-11 w-full items-center justify-center gap-2 overflow-hidden rounded-xl text-sm font-medium text-brand-foreground shadow-[0_8px_20px_-8px_var(--primary)] transition-transform active:scale-[0.98]"
              style={{ background: "linear-gradient(135deg, var(--sunset-2), var(--sunset-1))" }}
              title="Bugün ne yaptın?"
            >
              <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
              <PenLine className="size-4" />
              {!collapsed && <span>Rapor yaz</span>}
            </button>
          </div>

          {/* Menü */}
          <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
            {NAV_GROUPS.map((g) => {
              const list = items.filter((i) => i.group === g.id);
              if (!list.length) return null;
              return (
                <div key={g.id} className={cn(g.label ? "mt-3 first:mt-1" : "mt-0.5")}>
                  {g.label && !collapsed && (
                    <p className="px-3 pb-1.5 font-mono text-[10px] tracking-[0.2em] text-muted-foreground/70 uppercase">
                      {g.label}
                    </p>
                  )}
                  {g.label && collapsed && <div className="mx-auto mb-2 h-px w-6 bg-border" />}
                  <div className="space-y-0.5">
                    {list.map((item) => {
                      const active = current?.href === item.href;
                      const badge = item.href === "/sohbet" ? unreadChat : 0;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          data-tour={`nav-${item.screen}`}
                          title={collapsed ? item.label : undefined}
                          className={cn(
                            "relative flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors",
                            collapsed && "justify-center px-0",
                            active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                          )}
                        >
                          {active && (
                            <motion.span
                              layoutId="nav-pill"
                              className="absolute inset-0 rounded-xl bg-muted"
                              transition={{ type: "spring", stiffness: 420, damping: 36 }}
                            />
                          )}
                          {active && (
                            <motion.span
                              layoutId="nav-bar"
                              className="absolute top-2.5 bottom-2.5 left-0 w-[3px] rounded-full bg-primary"
                              transition={{ type: "spring", stiffness: 420, damping: 36 }}
                            />
                          )}
                          <item.icon className={cn("relative size-[18px] shrink-0", active && "text-primary")} />
                          {!collapsed && <span className="relative flex-1">{item.label}</span>}
                          {item.screen === "canli" && !collapsed && (
                            <span className="relative flex size-2">
                              <span className="absolute inset-0 animate-ping rounded-full bg-primary/60" />
                              <span className="relative size-2 rounded-full bg-primary" />
                            </span>
                          )}
                          {item.screen === "toplanti" && meetCount > 0 && (
                            <span
                              title={inMeet ? "Toplantıdasın" : "Süren toplantı var"}
                              className={cn(
                                "relative flex items-center gap-1 rounded-full bg-[var(--meet-danger)]/12 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--meet-danger)]",
                                collapsed && "absolute top-0.5 right-1 px-1 py-0",
                              )}
                            >
                              <span className="relative flex size-1.5">
                                <span className="absolute inset-0 animate-ping rounded-full bg-[var(--meet-danger)]/70" />
                                <span className="relative size-1.5 rounded-full bg-[var(--meet-danger)]" />
                              </span>
                              {meetCount}
                            </span>
                          )}
                          {badge > 0 && (
                            <span
                              className={cn(
                                "relative grid h-5 min-w-5 place-items-center rounded-full px-1.5 font-mono text-[10px] font-semibold",
                                focused ? "bg-muted text-muted-foreground" : "bg-primary text-primary-foreground",
                                collapsed && "absolute top-0.5 right-1.5 h-4 min-w-4 px-1",
                              )}
                            >
                              {badge}
                            </span>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </nav>

          {/* Kim çevrimiçi */}
          <div
            data-tour="widget"
            className={cn("shrink-0 border-t border-border p-3", collapsed && "flex flex-col items-center gap-2")}
          >
            {collapsed ? (
              <>
                <button
                  onClick={onToggle}
                  aria-label="Menüyü genişlet"
                  className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <PanelLeftOpen className="size-[18px]" />
                </button>
                <Link
                  href={canWatch ? "/canli" : "/sohbet"}
                  title={`${online.length} kişi çevrimiçi`}
                  className="relative grid size-10 place-items-center rounded-full transition-transform hover:scale-105"
                >
                  <AvatarStack names={online.map((p) => nameOf(p.userId)).slice(0, 1)} max={1} size="sm" />
                  <span className="absolute -right-1 -bottom-1 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-success px-1 font-mono text-[10px] font-bold text-white ring-2 ring-card">
                    {online.length}
                  </span>
                </Link>
              </>
            ) : (
              <SidebarWidget>
                <Link
                  href={canWatch ? "/canli" : "/sohbet"}
                  className="group flex h-full items-center gap-3 rounded-xl p-2 transition-colors hover:bg-muted/60"
                >
                  <AvatarStack names={online.map((p) => nameOf(p.userId))} max={3} size="xs" marked={focusNames} />
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="flex items-center gap-1.5 text-sm font-medium whitespace-nowrap">
                      <span className="size-1.5 rounded-full bg-success" />
                      {online.length} kişi çevrimiçi
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {focusNames.length > 0
                        ? `🎧 ${focusNames.length} kişi odakta`
                        : canWatch
                          ? "Canlı takibe git"
                          : "Sohbete katıl"}
                    </span>
                  </span>
                </Link>
              </SidebarWidget>
            )}
          </div>
        </div>
      </motion.aside>
    </>
  );
}
