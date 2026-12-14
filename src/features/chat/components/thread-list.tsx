"use client";

import { AnimatePresence, motion } from "motion/react";
import { Pin, Search, Users } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { dayLabel, firstName, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ChatData } from "@/server/repo";
import type { PresenceStatus } from "@/server/types";
import type { ThreadInfo } from "../model";
import { useChat } from "../store";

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

export function GroupMark({ className }: { className?: string }) {
  return (
    <span
      className={cn("grid shrink-0 place-items-center rounded-full text-brand-foreground", className)}
      style={{ background: "linear-gradient(135deg, var(--sunset-4), var(--sunset-2) 55%, var(--sunset-1))" }}
    >
      <Users className="size-[45%]" />
    </span>
  );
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
  const viewerId = data.viewer.id;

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

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 space-y-3 p-4 pb-3">
        <div className="hidden items-baseline justify-between lg:flex">
          <h1 className="font-display text-2xl font-semibold tracking-tight">Sohbet</h1>
          {counts.unread > 0 && <span className="text-xs text-muted-foreground">{counts.unread} okunmamış</span>}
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
                <motion.span layoutId="chat-filter" className="absolute inset-0 rounded-full bg-foreground" transition={{ type: "spring", stiffness: 460, damping: 36 }} />
              )}
              <span className="relative">{f.label}</span>
              <span className={cn("relative font-mono text-[10px]", filter === f.id ? "opacity-70" : "opacity-60")}>{counts[f.id]}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        <AnimatePresence initial={false}>
          {shown.map((i) => {
            const active = i.thread.id === activeId;
            const typer = typing[i.thread.id] ? data.users.find((u) => u.id === typing[i.thread.id]) : undefined;
            const last = i.last;
            const mine = last?.authorId === viewerId;
            const author = last && !mine && i.thread.kind === "GROUP" ? data.users.find((u) => u.id === last.authorId) : undefined;
            const preview = last ? (last.body || (last.attachment ? "📷 Görsel" : "")) : "Henüz mesaj yok";
            const label = last ? dayLabel(last.createdAt, data.now) : "";
            return (
              <motion.button
                layout="position"
                key={i.thread.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => onSelect(i.thread.id)}
                className="relative flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left"
              >
                {active && (
                  <motion.span
                    layoutId="chat-active"
                    className="absolute inset-0 rounded-2xl border border-border bg-muted"
                    transition={{ type: "spring", stiffness: 420, damping: 36 }}
                  />
                )}
                <span className="relative">
                  {i.other ? <Avatar name={i.other.name} size="lg" /> : <GroupMark className="size-12" />}
                  {i.presence && <PresenceDot status={i.presence.status} className="size-3.5" />}
                </span>
                <span className="relative min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className={cn("truncate text-sm", i.unread ? "font-semibold" : "font-medium")}>{i.title}</span>
                    {i.thread.pinned && <Pin className="size-3 shrink-0 rotate-45 text-muted-foreground" />}
                    <span
                      className={cn("ml-auto shrink-0 text-[11px] tabular-nums", i.unread ? "font-medium text-primary" : "text-muted-foreground")}
                      suppressHydrationWarning
                    >
                      {last ? (label === "Bugün" ? formatTime(last.createdAt) : label === "Dün" ? "Dün" : label.split(" ").slice(0, 2).join(" ")) : ""}
                    </span>
                  </span>
                  <span className="mt-0.5 flex items-center gap-2">
                    {typer ? (
                      <span className="truncate text-xs font-medium text-primary">
                        {i.thread.kind === "GROUP" ? `${firstName(typer.name)} yazıyor…` : "yazıyor…"}
                      </span>
                    ) : (
                      <span className={cn("truncate text-xs", i.unread ? "text-foreground" : "text-muted-foreground")}>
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
              </motion.button>
            );
          })}
        </AnimatePresence>
        {shown.length === 0 && <p className="px-4 py-10 text-center text-sm text-muted-foreground">Eşleşen konuşma yok.</p>}
      </div>
    </div>
  );
}
