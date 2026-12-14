"use client";

import { motion } from "motion/react";
import { PanelLeftClose, PanelLeftOpen, PenLine } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { GunceLogo, GunceMark } from "@/components/brand/gunce-logo";
import { Avatar } from "@/components/ui/avatar";
import { ColorDot } from "@/components/ui/badge";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/stores/workspace";
import { activeNav, NAV } from "./nav";
import { useShell } from "./shell-context";

const ROLE_LABEL = { OWNER: "Patron", MANAGER: "Şube Müdürü", EMPLOYEE: "Çalışan" } as const;

export function Sidebar({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const pathname = usePathname();
  const current = activeNav(pathname);
  const { viewer, projects } = useShell();
  const openComposer = useWorkspace((s) => s.setComposer);

  return (
    <motion.aside
      className="fixed inset-y-0 left-0 z-40 hidden p-3 lg:block"
      animate={{ width: collapsed ? 88 : 272 }}
      transition={{ type: "spring", stiffness: 380, damping: 38 }}
    >
      <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
        {/* Logo */}
        <div className={cn("flex h-16 shrink-0 items-center px-4", collapsed ? "justify-center" : "justify-between")}>
          <Link href="/panel" aria-label="Günce">
            {collapsed ? <GunceMark size={30} /> : <GunceLogo size={28} />}
          </Link>
          {!collapsed && (
            <button
              onClick={onToggle}
              aria-label="Menüyü daralt"
              className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <PanelLeftClose className="size-[18px]" />
            </button>
          )}
        </div>

        {/* Rapor yaz */}
        <div className="px-3 pt-1 pb-3">
          <button
            onClick={() => openComposer(true)}
            className={cn(
              "group relative flex h-11 w-full items-center justify-center gap-2 overflow-hidden rounded-xl text-sm font-medium text-brand-foreground shadow-[0_8px_20px_-8px_var(--primary)] transition-transform active:scale-[0.98]",
            )}
            style={{ background: "linear-gradient(135deg, var(--sunset-2), var(--sunset-1))" }}
            title="Bugün ne yaptın?"
          >
            <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
            <PenLine className="size-4" />
            {!collapsed && <span>Rapor yaz</span>}
          </button>
        </div>

        {/* Menü */}
        <nav className="space-y-0.5 px-3">
          {NAV.map((item) => {
            const active = current?.href === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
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
                {!collapsed && <span className="relative">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        {/* Projeler */}
        {!collapsed && (
          <div className="mt-6 min-h-0 flex-1 overflow-y-auto px-3">
            <p className="px-3 pb-2 font-mono text-[10px] tracking-[0.2em] text-muted-foreground/80 uppercase">Projeler</p>
            <div className="space-y-0.5">
              {projects.map((p) => {
                const active = pathname === `/projeler/${p.id}`;
                return (
                  <Link
                    key={p.id}
                    href={`/projeler/${p.id}`}
                    className={cn(
                      "flex h-9 items-center gap-3 rounded-lg px-3 text-sm transition-colors",
                      active ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                    )}
                  >
                    <ColorDot color={p.color} />
                    <span className="truncate">{p.name}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
        {collapsed && <div className="flex-1" />}

        {/* Kullanıcı */}
        <div className={cn("flex shrink-0 items-center gap-3 border-t border-border p-3", collapsed && "flex-col")}>
          {collapsed && (
            <button
              onClick={onToggle}
              aria-label="Menüyü genişlet"
              className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <PanelLeftOpen className="size-[18px]" />
            </button>
          )}
          <Avatar name={viewer.name} size="sm" />
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{viewer.name}</p>
              <p className="truncate text-xs text-muted-foreground">{ROLE_LABEL[viewer.role]}</p>
            </div>
          )}
          <ThemeToggle className="size-9" />
        </div>
      </div>
    </motion.aside>
  );
}
