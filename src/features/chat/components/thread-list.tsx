"use client";

import { useShell } from "@/components/shell/shell-context";
import { AnimatePresence, motion } from "motion/react";
import { CheckCheck, MoreHorizontal, Pin, PinOff, Search, SquarePen, Users } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { dayLabel, firstName, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ChatData } from "@/server/repo";
import type { PresenceStatus } from "@/server/types";
import { FocusBadge } from "@/features/focus/components";
import { MoonBadge } from "@/features/quiet/components";
import { hoursOfUser } from "@/features/quiet/model";
import { offShort, shift } from "@/features/quiet/hours";
import { useNow } from "@/hooks/use-now";
import { dmWith, ensureDm, messagePreview, type ThreadInfo } from "../model";
import { GROUP_COLORS, useChat } from "../store";
import { NewChatSheet } from "./new-chat";
import { NewGroupSheet } from "./new-group";
import { GuniEmpty } from "@/features/guni/empty";

const norm = (s: string) => s.toLocaleLowerCase("tr").normalize("NFD").replace(/[̀-ͯ]/g, "");

export function PresenceDot({ status, className }: { status: PresenceStatus; className?: string }) {
  if (status === "OFFLINE") return null;
  return (
    <span
      className={cn(
        "absolute right-0 bottom-0 size-3 rounded-full ring-2 ring-card",
        status === "ONLINE" ? "bg-success" : "bg-warning",
        className,
      )}
    />
  );
}

/** Grup simgesi: seçilen emoji ve renk; yoksa varsayılan gün batımı + kişiler ikonu. */
export function GroupMark({ className, emoji, color }: { className?: string; emoji?: string; color?: string }) {
  return (
    <span
      className={cn("grid shrink-0 place-items-center rounded-full text-brand-foreground", className)}
      style={{ background: GROUP_COLORS[color ?? "sunset"] ?? GROUP_COLORS.sunset }}
    >
      {emoji ? <span className="leading-none drop-shadow-sm">{emoji}</span> : <Users className="size-[45%]" />}
    </span>
  );
}

/** Mesai dışındaki kişinin avatarında küçük bir hilal */
function OffBadge({ id, hours, now }: { id: string; hours: ChatData["hours"]; now: string }) {
  const sh = shift(hoursOfUser(hours, id), new Date(now));
  if (sh.on) return null;
  return <MoonBadge title={offShort(sh)} />;
}

const FILTERS = [
  { id: "all", label: "Tümü" },
  { id: "unread", label: "Okunmamış" },
  { id: "group", label: "Gruplar" },
] as const;

/** Konuşma listesi: arama, filtre, okunmamış sayısı, çevrimiçi noktası. */
export function ThreadList({
  infos,
  data,
  activeId,
  onSelect,
}: {
  infos: ThreadInfo[];
  data: ChatData;
  activeId?: string;
  onSelect: (id: string) => void;
}) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const typing = useChat((s) => s.typing);
  const setPinned = useChat((s) => s.setPinned);
  const markRead = useChat((s) => s.markRead);
  const [groupOpen, setGroupOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [menu, setMenuId] = useState<string | null>(null);
  const [menuUp, setMenuUp] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const viewOnly = !!useShell().impersonator;
  /** Menüyü açar; satır listenin altına yakınsa yukarı doğru açılır (kırpılmasın) */
  const setMenu = (id: string | null, row?: Element | null) => {
    if (id && row && listRef.current) {
      const r = row.getBoundingClientRect();
      setMenuUp(listRef.current.getBoundingClientRect().bottom - r.bottom < 110);
    }
    setMenuId(id);
  };
  const menuRef = useRef<HTMLDivElement>(null);
  const press = useRef<{ t?: number; fired: boolean }>({ fired: false });
  const viewerId = data.viewer.id;
  const now = useNow(data.now, 60_000);

  // Menü dışına dokununca / Esc ile kapanır
  useEffect(() => {
    if (!menu) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Element;
      if (!menuRef.current?.contains(t) && !t.closest?.("[data-menu-trigger]")) setMenu(null);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenu(null);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menu]);

  const counts = {
    all: infos.length,
    unread: infos.filter((i) => i.unread > 0).length,
    group: infos.filter((i) => i.thread.kind === "GROUP").length,
  };

  const n = norm(q.trim());
  const shown = infos.filter((i) => {
    if (filter === "unread" && i.unread === 0) return false;
    if (filter === "group" && i.thread.kind !== "GROUP") return false;
    if (!n) return true;
    return norm(i.title).includes(n) || i.messages.some((m) => norm(m.body).includes(n));
  });
  // Aramada adı geçen ama henüz konuşulmamış kişiler: tek dokunuşla yeni sohbet
  const newPeople =
    n && !viewOnly && filter === "all"
      ? data.users.filter((u) => u.id !== viewerId && !dmWith(infos, u.id) && norm(u.name).includes(n)).slice(0, 5)
      : [];
  const startDm = (userId: string) => {
    setChatOpen(false);
    setQ("");
    onSelect(ensureDm(infos, viewerId, userId));
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 space-y-3 p-4 pb-3">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            <span className="font-mono text-foreground">{counts.all}</span> konuşma
            {counts.unread > 0 && (
              <>
                {" · "}
                <span className="font-medium text-primary">{counts.unread} okunmamış</span>
              </>
            )}
            {viewOnly && <span className="block pt-0.5">🔒 Özel sohbetler bakış modunda gizli</span>}
          </p>
          {/* Bakış modunda yeni konuşma açılmaz. Grup kurmak da buradan (sayfanın en üstünde) */}
          {!viewOnly && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={() => setChatOpen(true)}
              className="flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-border bg-background px-3 text-xs font-medium whitespace-nowrap transition-colors hover:border-primary/40 hover:bg-primary/8"
            >
              <SquarePen className="size-3.5 text-primary" />
              Yeni sohbet
            </motion.button>
          )}
        </div>
        <label className="flex h-10 items-center gap-2.5 rounded-full border border-border bg-background px-4 text-sm transition-colors focus-within:border-primary/50">
          <Search className="size-4 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Kişi veya mesaj ara"
            className="flex-1 bg-transparent outline-none placeholder:text-muted-foreground focus-visible:outline-none"
          />
        </label>
        <div className="flex gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={cn(
                "relative flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors",
                filter === f.id ? "text-background" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {filter === f.id && (
                <motion.span
                  layoutId="chat-filter"
                  className="absolute inset-0 rounded-full bg-foreground"
                  transition={{ type: "spring", stiffness: 460, damping: 36 }}
                />
              )}
              <span className="relative">{f.label}</span>
              <span className={cn("relative font-mono text-[10px]", filter === f.id ? "opacity-70" : "opacity-60")}>
                {counts[f.id]}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        <AnimatePresence initial={false}>
          {shown.map((i) => {
            const active = i.thread.id === activeId;
            const typer = typing[i.thread.id] ? data.users.find((u) => u.id === typing[i.thread.id]) : undefined;
            const last = i.last;
            const mine = last?.authorId === viewerId;
            const author =
              last && !mine && i.thread.kind === "GROUP" ? data.users.find((u) => u.id === last.authorId) : undefined;
            const preview = last ? messagePreview(last) : "Henüz mesaj yok";
            const label = last ? dayLabel(last.createdAt, data.now) : "";
            return (
              <motion.div
                layout="position"
                key={i.thread.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="group/row relative"
                onContextMenu={(e) => {
                  e.preventDefault();
                  setMenu(i.thread.id, e.currentTarget);
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (press.current.fired) {
                      press.current.fired = false;
                      return;
                    }
                    onSelect(i.thread.id);
                  }}
                  onPointerDown={(e) => {
                    if (e.pointerType !== "touch") return;
                    const row = e.currentTarget.parentElement;
                    press.current.fired = false;
                    press.current.t = window.setTimeout(() => {
                      press.current.fired = true;
                      navigator.vibrate?.(12);
                      setMenu(i.thread.id, row);
                    }, 480);
                  }}
                  onPointerUp={() => window.clearTimeout(press.current.t)}
                  onPointerLeave={() => window.clearTimeout(press.current.t)}
                  onPointerCancel={() => window.clearTimeout(press.current.t)}
                  className="relative flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left select-none [-webkit-touch-callout:none]"
                >
                  {active && (
                    <motion.span
                      layoutId="chat-active"
                      className="absolute inset-0 rounded-2xl border border-border bg-muted"
                      transition={{ type: "spring", stiffness: 420, damping: 36 }}
                    />
                  )}
                  <span className="relative">
                    {i.other ? (
                      <Avatar name={i.other.name} size="lg" />
                    ) : (
                      <GroupMark emoji={i.thread.emoji} color={i.thread.color} className="size-12 text-2xl" />
                    )}
                    {i.presence && <PresenceDot status={i.presence.status} className="size-3.5" />}
                    {i.other && <FocusBadge userId={i.other.id} className="-top-0.5 bottom-auto" />}
                    {i.other && <OffBadge id={i.other.id} hours={data.hours} now={now} />}
                  </span>
                  <span className="relative min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className={cn("truncate text-sm", i.unread ? "font-semibold" : "font-medium")}>
                        {i.title}
                      </span>
                      {i.pinned && (
                        <Pin className="size-3 shrink-0 rotate-45 fill-current text-primary/70" aria-label="Sabit" />
                      )}
                      <span
                        className={cn(
                          "ml-auto shrink-0 text-[11px] tabular-nums transition-opacity lg:group-hover/row:opacity-0",
                          i.unread ? "font-medium text-primary" : "text-muted-foreground",
                          menu === i.thread.id && "lg:opacity-0",
                        )}
                        suppressHydrationWarning
                      >
                        {last
                          ? label === "Bugün"
                            ? formatTime(last.createdAt)
                            : label === "Dün"
                              ? "Dün"
                              : label.split(" ").slice(0, 2).join(" ")
                          : ""}
                      </span>
                    </span>
                    <span className="mt-0.5 flex items-center gap-2">
                      {typer ? (
                        <span className="truncate text-xs font-medium text-primary">
                          {i.thread.kind === "GROUP" ? `${firstName(typer.name)} yazıyor…` : "yazıyor…"}
                        </span>
                      ) : (
                        <span
                          className={cn("truncate text-xs", i.unread ? "text-foreground" : "text-muted-foreground")}
                        >
                          {mine && <span className="text-muted-foreground">Sen: </span>}
                          {author && <span className="text-muted-foreground">{firstName(author.name)}: </span>}
                          {preview}
                        </span>
                      )}
                      <AnimatePresence>
                        {i.unread > 0 && !active && (
                          <motion.span
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            exit={{ scale: 0 }}
                            transition={{ type: "spring", stiffness: 600, damping: 26 }}
                            className="ml-auto grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-primary px-1.5 font-mono text-[10px] font-semibold text-primary-foreground"
                          >
                            {i.unread}
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </span>
                  </span>
                </button>

                {/* Masaüstü: üzerine gelince menü düğmesi */}
                <button
                  type="button"
                  onClick={(e) => setMenu(menu === i.thread.id ? null : i.thread.id, e.currentTarget.parentElement)}
                  aria-label="Konuşma seçenekleri"
                  data-menu-trigger
                  className={cn(
                    "shadow-soft absolute top-2.5 right-2.5 hidden size-7 place-items-center rounded-full bg-card text-muted-foreground transition hover:text-foreground lg:grid",
                    menu === i.thread.id
                      ? "opacity-100"
                      : "opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100",
                  )}
                >
                  <MoreHorizontal className="size-4" />
                </button>

                <AnimatePresence>
                  {menu === i.thread.id && (
                    <motion.div
                      ref={menuRef}
                      initial={{ opacity: 0, scale: 0.94, y: menuUp ? 4 : -4 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.96 }}
                      transition={{ type: "spring", stiffness: 520, damping: 34 }}
                      className={cn(
                        "shadow-soft absolute right-2.5 z-20 w-52 rounded-2xl border border-border bg-popover p-1.5",
                        menuUp ? "bottom-11 origin-bottom-right" : "top-11 origin-top-right",
                      )}
                      role="menu"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setPinned(i.thread.id, !i.pinned);
                          setMenu(null);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm transition-colors hover:bg-muted"
                      >
                        {i.pinned ? (
                          <PinOff className="size-4 text-muted-foreground" />
                        ) : (
                          <Pin className="size-4 rotate-45 text-primary" />
                        )}
                        {i.pinned ? "Sabitlemeyi kaldır" : "Üste sabitle"}
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        disabled={!i.unread || !i.last}
                        onClick={() => {
                          if (i.last) markRead(i.thread.id, i.last.createdAt);
                          setMenu(null);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm transition-colors hover:bg-muted disabled:opacity-40 disabled:hover:bg-transparent"
                      >
                        <CheckCheck className="size-4 text-muted-foreground" />
                        Okundu işaretle
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </AnimatePresence>
        {newPeople.length > 0 && (
          <div className="mt-2 border-t border-border pt-3">
            <p className="px-3 pb-1 text-xs font-medium text-muted-foreground">Yeni sohbet başlat</p>
            {newPeople.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => startDm(u.id)}
                className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-muted"
              >
                <Avatar name={u.name} size="lg" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{u.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{u.title}</span>
                </span>
                <SquarePen className="size-4 shrink-0 text-muted-foreground" />
              </button>
            ))}
          </div>
        )}
        {shown.length === 0 && newPeople.length === 0 && (
          <GuniEmpty
            size="sm"
            mood="search"
            title="Kimseyi bulamadım"
            text="Bu aramaya uyan konuşma yok. Başka bir ad ya da kelime dene."
          />
        )}
      </div>

      <NewChatSheet
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        data={data}
        onPick={startDm}
        onGroup={() => {
          setChatOpen(false);
          setGroupOpen(true);
        }}
      />
      <NewGroupSheet open={groupOpen} onClose={() => setGroupOpen(false)} data={data} onCreated={onSelect} />
    </div>
  );
}
