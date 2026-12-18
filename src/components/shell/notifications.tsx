"use client";

import { AnimatePresence, motion } from "motion/react";
import {
  AtSign,
  Bell,
  BellOff,
  BellRing,
  CalendarDays,
  Check,
  CheckCheck,
  CheckCircle2,
  HandHeart,
  Headphones,
  ListChecks,
  MailQuestion,
  RotateCcw,
  ShieldAlert,
  Wallet,
  BookOpen,
  TreePalm,
  Mountain,
  Vote,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Sheet } from "@/components/ui/sheet";
import { useFocused } from "@/features/focus/components";
import { GuniEmpty } from "@/features/guni/empty";
import { useThanksNotifications } from "@/features/thanks/store";
import { useIsDesktop } from "@/hooks/use-media";
import { relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Notification } from "@/server/types";
import { useNotifications, useNotifState } from "@/stores/notifications";
import { useWorkspace } from "@/stores/workspace";
import { ease } from "@/theme/motion";
import { useShell } from "./shell-context";

const ICON = {
  COMMENT: AtSign,
  APPROVED: CheckCircle2,
  CHANGES: RotateCcw,
  TASK: ListChecks,
  REMINDER: BellRing,
  THANKS: HandHeart,
  SECURITY: ShieldAlert,
  REQUEST: MailQuestion,
  CALENDAR: CalendarDays,
  EXPENSE: Wallet,
  HANDBOOK: BookOpen,
  LEAVE: TreePalm,
  GOAL: Mountain,
  SURVEY: Vote,
};
const TONE = {
  COMMENT: "bg-info/12 text-info",
  APPROVED: "bg-success/12 text-success",
  CHANGES: "bg-warning/15 text-warning",
  TASK: "bg-primary/12 text-primary",
  REMINDER: "bg-accent/30 text-accent-foreground dark:text-accent",
  THANKS: "bg-primary/12 text-primary",
  SECURITY: "bg-destructive/12 text-destructive",
  REQUEST: "bg-info/12 text-info",
  CALENDAR: "bg-chart-1/14 text-chart-1",
  EXPENSE: "bg-chart-4/14 text-chart-4",
  HANDBOOK: "bg-chart-2/14 text-chart-2",
  LEAVE: "bg-chart-5/14 text-chart-5",
  GOAL: "bg-chart-3/14 text-chart-3",
  SURVEY: "bg-chart-4/14 text-chart-4",
};

/** Sunucu bildirimleri + bakan kişiye gelen teşekkür notları */
function useAllNotifications() {
  const { notifications, modules } = useShell();
  const thanks = useThanksNotifications();
  // Teşekkür modülü kapalıysa notları da düşmez
  return useNotifications(modules.tesekkur ? [...thanks, ...notifications] : notifications);
}

type Filter = "all" | "unread";

/** Bugün / Dün / Bu hafta / Daha önce */
function groupOf(iso: string, now: string) {
  const sod = new Date(now);
  sod.setHours(0, 0, 0, 0);
  const t = Date.parse(iso);
  if (t >= sod.getTime()) return "Bugün";
  if (t >= sod.getTime() - 86_400_000) return "Dün";
  if (t >= sod.getTime() - 6 * 86_400_000) return "Bu hafta";
  return "Daha önce";
}

function Row({ n, now, onNavigate }: { n: Notification; now: string; onNavigate: () => void }) {
  const { markRead, markUnread, remove, restore } = useNotifState();
  const toast = useWorkspace((s) => s.toast);
  const Icon = ICON[n.type];

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: 40, height: 0, transition: { duration: 0.2 } }}
      transition={{ ease: ease.out }}
      className={cn("group relative overflow-hidden", !n.read && "bg-primary/[0.04]")}
    >
      <Link
        href={n.href}
        onClick={() => {
          markRead([n.id]);
          onNavigate();
        }}
        className="flex gap-3 py-3.5 pr-20 pl-4 transition-colors hover:bg-muted/60"
      >
        <span className={cn("relative grid size-9 shrink-0 place-items-center rounded-full", TONE[n.type])}>
          <Icon className="size-4" />
          {!n.read && (
            <span className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-primary ring-2 ring-popover" />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className={cn("truncate text-sm", n.read ? "font-medium text-foreground/80" : "font-semibold")}>
            {n.title}
          </p>
          <p className="mt-0.5 line-clamp-2 text-[13px] text-muted-foreground">{n.body}</p>
          <p className="mt-1 text-[11px] text-muted-foreground/80" suppressHydrationWarning>
            {relativeTime(n.createdAt, now)}
          </p>
        </div>
      </Link>

      {/* Satır eylemleri: masaüstünde üzerine gelince, dokunmatikte hep */}
      <div className="absolute top-3 right-3 flex gap-1 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
        <button
          onClick={() => (n.read ? markUnread(n.id) : markRead([n.id]))}
          title={n.read ? "Okunmadı yap" : "Okundu say"}
          aria-label={n.read ? "Okunmadı yap" : "Okundu say"}
          className="grid size-7 place-items-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:text-foreground"
        >
          {n.read ? <span className="size-2 rounded-full bg-primary" /> : <Check className="size-3.5" />}
        </button>
        <button
          onClick={() => {
            remove(n.id);
            toast("Bildirim kaldırıldı", "info", { label: "Geri al", run: () => restore(n.id) });
          }}
          title="Kaldır"
          aria-label="Bildirimi kaldır"
          className="grid size-7 place-items-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:text-destructive"
        >
          <X className="size-3.5" />
        </button>
      </div>
    </motion.div>
  );
}

function Panel({ onNavigate, scroll }: { onNavigate: () => void; scroll: boolean }) {
  const { now } = useShell();
  const { items, unreadCount } = useAllNotifications();
  const markRead = useNotifState((s) => s.markRead);
  const focused = useFocused();
  const [filter, setFilter] = useState<Filter>("all");

  const shown = items
    .filter((n) => filter === "all" || !n.read)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const groups: { label: string; list: Notification[] }[] = [];
  for (const n of shown) {
    const g = groupOf(n.createdAt, now);
    const last = groups[groups.length - 1];
    if (last?.label === g) last.list.push(n);
    else groups.push({ label: g, list: [n] });
  }

  return (
    <div className="flex min-h-0 flex-col">
      {/* Süzgeç + tümünü okundu */}
      <div className="flex items-center gap-2 px-4 pb-2">
        <div className="flex rounded-full bg-muted/70 p-0.5 text-xs">
          {(
            [
              ["all", "Tümü"],
              ["unread", "Okunmamış"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setFilter(id)}
              className={cn(
                "relative rounded-full px-3 py-1.5 transition-colors",
                filter === id ? "text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {filter === id && (
                <motion.span
                  layoutId={`notif-filter-${scroll ? "d" : "m"}`}
                  className="shadow-soft absolute inset-0 rounded-full bg-card"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                />
              )}
              <span className="relative">
                {label}
                {id === "unread" && unreadCount > 0 && (
                  <span className="ml-1 font-mono text-[10px] text-primary tabular-nums">{unreadCount}</span>
                )}
              </span>
            </button>
          ))}
        </div>
        <button
          onClick={() => markRead(items.filter((n) => !n.read).map((n) => n.id))}
          disabled={unreadCount === 0}
          className="ml-auto flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium text-primary transition-colors hover:bg-primary/10 disabled:pointer-events-none disabled:text-muted-foreground/60"
        >
          <CheckCheck className="size-3.5" />
          Tümünü okundu say
        </button>
      </div>

      {focused && (
        <p className="mx-4 mb-2 flex items-center gap-2 rounded-xl bg-focus/10 px-3 py-2 text-xs text-muted-foreground">
          <Headphones className="size-3.5 text-focus" />
          Odaktasın · bildirimler sessizce birikiyor
        </p>
      )}

      <div className={cn(scroll && "max-h-[min(66vh,520px)] overflow-y-auto overscroll-contain")}>
        {groups.length === 0 ? (
          <Empty all={filter === "all"} />
        ) : (
          groups.map((g) => (
            <section key={g.label}>
              <p className="sticky top-0 z-10 bg-popover/95 px-4 pt-3 pb-1.5 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase backdrop-blur">
                {g.label}
              </p>
              <div className="divide-y divide-border border-b border-border last:border-b-0">
                <AnimatePresence initial={false}>
                  {g.list.map((n) => (
                    <Row key={n.id} n={n} now={now} onNavigate={onNavigate} />
                  ))}
                </AnimatePresence>
              </div>
            </section>
          ))
        )}
      </div>
    </div>
  );
}

function Empty({ all }: { all: boolean }) {
  return all ? (
    <GuniEmpty
      mood="sleep"
      title="Hiç bildirim yok"
      text="Ortalık sessiz, Güni de kestiriyor. Yeni bir şey olunca uyanır, haber verir."
    />
  ) : (
    <GuniEmpty mood="relax" title="Hepsini okudun" text="Okunmamış bildirim kalmadı. Bir çay koy, keyfini çıkar 🍵" />
  );
}

export function NotificationsButton({ className }: { className?: string }) {
  const { unreadCount } = useAllNotifications();
  const [open, setOpen] = useState(false);
  const desktop = useIsDesktop();
  const focused = useFocused();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void useNotifState.persist.rehydrate();
  }, []);

  useEffect(() => {
    if (!open || !desktop) return;
    const onDown = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, desktop]);

  return (
    <div ref={ref} className="relative">
      <button
        data-tour="notifications"
        onClick={() => setOpen((v) => !v)}
        aria-label="Bildirimler"
        aria-expanded={open}
        className={cn(
          "relative grid size-10 place-items-center rounded-full border border-border bg-glass text-foreground backdrop-blur-md transition-colors hover:bg-muted",
          className,
        )}
      >
        {focused ? <BellOff className="size-[18px] text-muted-foreground" /> : <Bell className="size-[18px]" />}
        <AnimatePresence>
          {unreadCount > 0 && (
            <motion.span
              key={unreadCount}
              initial={{ scale: 0.4 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              transition={{ type: "spring", stiffness: 500, damping: 22 }}
              className={cn(
                "absolute -top-0.5 -right-0.5 grid min-w-[18px] place-items-center rounded-full px-1 font-mono text-[10px] leading-[18px] font-semibold ring-2 ring-background",
                focused ? "bg-muted text-muted-foreground" : "bg-primary text-primary-foreground",
              )}
            >
              {unreadCount}
            </motion.span>
          )}
        </AnimatePresence>
      </button>

      {desktop ? (
        <AnimatePresence>
          {open && (
            <motion.div
              className="shadow-soft absolute top-12 right-0 z-50 w-[400px] origin-top-right overflow-hidden rounded-2xl border border-border bg-popover"
              initial={{ opacity: 0, scale: 0.95, y: -6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: -4 }}
              transition={{ duration: 0.18, ease: ease.out }}
            >
              <div className="flex items-center gap-2 px-4 pt-4 pb-3">
                <p className="font-display font-semibold">Bildirimler</p>
                {unreadCount > 0 && (
                  <span className="rounded-full bg-primary/12 px-2 py-0.5 text-[11px] font-semibold text-primary">
                    {unreadCount} yeni
                  </span>
                )}
              </div>
              <Panel scroll onNavigate={() => setOpen(false)} />
            </motion.div>
          )}
        </AnimatePresence>
      ) : (
        <Sheet open={open} onClose={() => setOpen(false)} title="Bildirimler">
          <Panel scroll={false} onNavigate={() => setOpen(false)} />
        </Sheet>
      )}
    </div>
  );
}
