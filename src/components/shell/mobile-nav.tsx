"use client";

import { animate, AnimatePresence, motion, useMotionValue } from "motion/react";
import { Ellipsis as MoreIcon, PenLine } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Sheet } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useFocused } from "@/features/focus/components";
import { useWorkspace } from "@/stores/workspace";
import { activeNav, navFor, type NavItem } from "./nav";
import { useShell } from "./shell-context";

const BEAD = 54;
const spring = { type: "spring", stiffness: 420, damping: 32 } as const;

type Slot = { key: string; label: string; icon: NavItem["icon"]; href?: string };

/**
 * Mobil alt menü — "boncuk" tasarımı.
 * Aktif sekme turuncu bir boncuk olarak barın üstüne yükselir. Boncuk parmakla
 * bar boyunca sürüklenebilir; bırakıldığı sekmeye oturur ve o sayfa açılır.
 */
export function MobileNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { viewer, unreadChat, impersonator, modules } = useShell();
  const focused = useFocused();
  const openComposer = useWorkspace((s) => s.setComposer);
  const [moreOpen, setMoreOpen] = useState(false);
  const barRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const x = useMotionValue(0);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const all = navFor(viewer.role, { viewOnly: !!impersonator, modules });
  const direct = all.filter((n) => n.mobile);
  const rest = all.filter((n) => !n.mobile);
  const slots: Slot[] = [
    ...direct.map((n) => ({ key: n.href, label: n.short ?? n.label, icon: n.icon, href: n.href })),
    { key: "more", label: "Daha", icon: MoreIcon },
  ];
  const current = activeNav(pathname);
  const routeIndex = Math.max(
    0,
    slots.findIndex((s) => s.href === current?.href),
  );
  const activeIndex = current && !current.mobile ? slots.length - 1 : routeIndex;
  const shown = dragIndex ?? activeIndex;
  const slotW = width / slots.length;
  const target = (i: number) => slotW * i + slotW / 2 - BEAD / 2;

  useLayoutEffect(() => {
    const el = barRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (width) animate(x, target(activeIndex), spring);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex, width]);

  const indexAt = (px: number) =>
    Math.min(slots.length - 1, Math.max(0, Math.round((px + BEAD / 2 - slotW / 2) / slotW)));

  const go = (i: number) => {
    const s = slots[i];
    if (s.href) router.push(s.href);
    else setMoreOpen(true);
    animate(x, target(s.href ? i : activeIndex), spring);
  };

  const ActiveIcon = slots[shown]?.icon;
  const hideFab = pathname.startsWith("/sohbet") || pathname.startsWith("/onay");

  return (
    <>
      {/* Rapor yaz */}
      <AnimatePresence>
        {!hideFab && (
          <motion.button
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0 }}
            whileTap={{ scale: 0.88 }}
            onClick={() => openComposer(true)}
            aria-label="Rapor yaz"
            data-tour="fab"
            className="fixed right-5 bottom-[calc(max(env(safe-area-inset-bottom),0.75rem)+6.9rem)] z-40 grid size-13 place-items-center overflow-hidden rounded-full text-brand-foreground shadow-[0_10px_24px_-10px_color-mix(in_srgb,var(--primary)_70%,transparent)] ring-4 ring-background lg:hidden"
            style={{ background: "linear-gradient(140deg, var(--sunset-1), var(--sunset-2))" }}
          >
            <span className="pointer-events-none absolute inset-x-2.5 top-1 h-3 rounded-full bg-white/25 blur-[2px]" />
            <PenLine className="relative size-5" strokeWidth={2.2} />
          </motion.button>
        )}
      </AnimatePresence>

      <nav className="fixed inset-x-0 bottom-0 z-40 px-4 pb-[max(env(safe-area-inset-bottom),0.75rem)] lg:hidden">
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-background via-background/70 to-transparent" />
        <div
          ref={barRef}
          className="shadow-soft relative h-[4.1rem] rounded-[1.4rem] border border-border/70 bg-card/90 backdrop-blur-xl"
        >
          {/* Sekmeler */}
          <div className="absolute inset-0 flex">
            {slots.map((s, i) => {
              const active = i === shown;
              const badge = s.href === "/sohbet" ? unreadChat : 0;
              return (
                <button
                  key={s.key}
                  onClick={() => go(i)}
                  aria-label={s.label}
                  data-tour={`mnav-${s.href ? s.href.slice(1) : s.key}`}
                  aria-current={active ? "page" : undefined}
                  className="relative flex flex-1 flex-col items-center justify-center"
                >
                  <motion.span
                    animate={{ opacity: active ? 0 : 1, y: active ? -8 : 0 }}
                    className="relative text-muted-foreground"
                  >
                    <s.icon className="size-[21px]" strokeWidth={1.9} />
                    {badge > 0 && (
                      <span
                        className={cn(
                          "absolute -top-1.5 -right-2 grid h-4 min-w-4 place-items-center rounded-full px-1 font-mono text-[9px] font-bold",
                          focused ? "bg-muted-foreground/25 text-foreground" : "bg-primary text-primary-foreground",
                        )}
                      >
                        {badge}
                      </span>
                    )}
                  </motion.span>
                  <motion.span
                    initial={false}
                    animate={{ opacity: active ? 1 : 0, y: active ? 0 : 6 }}
                    className="absolute bottom-2 text-[11px] font-semibold"
                  >
                    {s.label}
                  </motion.span>
                </button>
              );
            })}
          </div>

          {/* Boncuk */}
          {width > 0 && (
            <motion.div
              drag="x"
              dragConstraints={{ left: target(0), right: target(slots.length - 1) }}
              dragElastic={0.08}
              dragMomentum={false}
              onDrag={() => setDragIndex(indexAt(x.get()))}
              onDragEnd={() => {
                const i = indexAt(x.get());
                setDragIndex(null);
                if (i !== activeIndex || !slots[i].href) go(i);
                else animate(x, target(i), spring);
              }}
              style={{ x, width: BEAD, height: BEAD }}
              whileDrag={{ scale: 1.08 }}
              className="absolute -top-6 left-0 z-10 grid cursor-grab touch-none place-items-center rounded-full text-brand-foreground shadow-[0_10px_22px_-6px_var(--primary)] ring-[5px] ring-background active:cursor-grabbing"
            >
              <span
                className="absolute inset-0 rounded-full"
                style={{ background: "linear-gradient(140deg, var(--sunset-1), var(--sunset-2))" }}
              />
              <span className="absolute inset-x-2 top-1 h-3 rounded-full bg-white/25 blur-[2px]" />
              <AnimatePresence mode="popLayout" initial={false}>
                {ActiveIcon && (
                  <motion.span
                    key={shown}
                    initial={{ scale: 0.4, opacity: 0, rotate: -30 }}
                    animate={{ scale: 1, opacity: 1, rotate: 0 }}
                    exit={{ scale: 0.4, opacity: 0, rotate: 30 }}
                    transition={{ type: "spring", stiffness: 500, damping: 26 }}
                    className="relative"
                  >
                    <ActiveIcon className="size-[22px]" strokeWidth={2.2} />
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </div>
      </nav>

      {/* Daha fazla */}
      <Sheet open={moreOpen} onClose={() => setMoreOpen(false)} title="Diğer sayfalar">
        <div className="grid grid-cols-3 gap-2.5 px-5 pb-6">
          {rest.map((n, i) => {
            const active = current?.href === n.href;
            return (
              <motion.div
                key={n.href}
                initial={{ opacity: 0, y: 12, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ type: "spring", stiffness: 420, damping: 26, delay: i * 0.04 }}
              >
                <Link
                  href={n.href}
                  onClick={() => setMoreOpen(false)}
                  className={cn(
                    "flex aspect-square flex-col items-center justify-center gap-2 rounded-2xl border text-sm font-medium transition-colors",
                    active
                      ? "border-primary/40 bg-primary/10 text-foreground"
                      : "border-border bg-muted/40 text-muted-foreground",
                  )}
                >
                  <span
                    className={cn(
                      "grid size-11 place-items-center rounded-full",
                      active ? "bg-primary text-primary-foreground" : "shadow-soft bg-card text-foreground",
                    )}
                  >
                    <n.icon className="size-5" />
                  </span>
                  {n.short ?? n.label}
                </Link>
              </motion.div>
            );
          })}
        </div>
      </Sheet>
    </>
  );
}
