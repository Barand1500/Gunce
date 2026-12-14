"use client";

import { AnimatePresence, motion } from "motion/react";
import { AtSign, Bell, BellOff, BellRing, CheckCircle2, Headphones, ListChecks, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Sheet } from "@/components/ui/sheet";
import { useFocused } from "@/features/focus/components";
import { useIsDesktop } from "@/hooks/use-media";
import { relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Notification } from "@/server/types";
import { ease } from "@/theme/motion";
import { useShell } from "./shell-context";

const ICON = { COMMENT: AtSign, APPROVED: CheckCircle2, CHANGES: RotateCcw, TASK: ListChecks, REMINDER: BellRing };
const TONE = {
  COMMENT: "bg-info/12 text-info",
  APPROVED: "bg-success/12 text-success",
  CHANGES: "bg-warning/15 text-warning",
  TASK: "bg-primary/12 text-primary",
  REMINDER: "bg-accent/30 text-accent-foreground dark:text-accent",
};

function List({ items, now, onNavigate }: { items: Notification[]; now: string; onNavigate: () => void }) {
  return (
    <div className="divide-y divide-border">
      {items.map((n, i) => {
        const Icon = ICON[n.type];
        return (
          <motion.div
            key={n.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.04, ease: ease.out }}
          >
            <Link
              href={n.href}
              onClick={onNavigate}
              className="flex gap-3 px-4 py-3.5 transition-colors hover:bg-muted/60"
            >
              <span className={cn("grid size-9 shrink-0 place-items-center rounded-full", TONE[n.type])}>
                <Icon className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium">{n.title}</p>
                  <span className="shrink-0 text-[11px] text-muted-foreground" suppressHydrationWarning>
                    {relativeTime(n.createdAt, now)}
                  </span>
                </div>
                <p className="mt-0.5 line-clamp-2 text-[13px] text-muted-foreground">{n.body}</p>
              </div>
              {!n.read && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" />}
            </Link>
          </motion.div>
        );
      })}
    </div>
  );
}

function FocusNote() {
  return (
    <p className="mx-4 mb-2 flex items-center gap-2 rounded-xl bg-focus/10 px-3 py-2 text-xs text-muted-foreground">
      <Headphones className="size-3.5 text-focus" />
      Odaktasın · bildirimler sessizce birikiyor
    </p>
  );
}

export function NotificationsButton({ className }: { className?: string }) {
  const { notifications, unread, now } = useShell();
  const [open, setOpen] = useState(false);
  const desktop = useIsDesktop();
  const focused = useFocused();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || !desktop) return;
    const onDown = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open, desktop]);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label="Bildirimler"
        className={cn(
          "relative grid size-10 place-items-center rounded-full border border-border bg-glass text-foreground backdrop-blur-md transition-colors hover:bg-muted",
          className,
        )}
      >
        {focused ? <BellOff className="size-[18px] text-muted-foreground" /> : <Bell className="size-[18px]" />}
        {unread > 0 && (
          <span
            className={cn(
              "absolute -top-0.5 -right-0.5 grid min-w-[18px] place-items-center rounded-full px-1 font-mono text-[10px] leading-[18px] font-semibold ring-2 ring-background",
              focused ? "bg-muted text-muted-foreground" : "bg-primary text-primary-foreground",
            )}
          >
            {unread}
          </span>
        )}
      </button>

      {desktop ? (
        <AnimatePresence>
          {open && (
            <motion.div
              className="absolute top-12 right-0 z-50 w-[380px] origin-top-right overflow-hidden rounded-2xl border border-border bg-popover shadow-soft"
              initial={{ opacity: 0, scale: 0.95, y: -6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: -4 }}
              transition={{ duration: 0.18, ease: ease.out }}
            >
              <div className="flex items-center justify-between px-4 pt-4 pb-2">
                <p className="font-display font-semibold">Bildirimler</p>
                <span className="text-xs text-muted-foreground">{unread} yeni</span>
              </div>
              {focused && <FocusNote />}
              <List items={notifications} now={now} onNavigate={() => setOpen(false)} />
            </motion.div>
          )}
        </AnimatePresence>
      ) : (
        <Sheet open={open} onClose={() => setOpen(false)} title="Bildirimler">
          {focused && <FocusNote />}
          <List items={notifications} now={now} onNavigate={() => setOpen(false)} />
        </Sheet>
      )}
    </div>
  );
}
