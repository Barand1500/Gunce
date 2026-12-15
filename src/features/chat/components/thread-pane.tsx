"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, CheckCheck, ChevronLeft, Headphones } from "lucide-react";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState } from "react";
import { Avatar, AvatarStack } from "@/components/ui/avatar";
import { FileTypeIcon } from "@/components/ui/file-icon";
import { useFiles } from "@/features/files/store";
import { useNow } from "@/hooks/use-now";
import { dayKey, dayLabel, firstName, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { getEngine } from "@/features/meet/engine";
import { useMeetStore } from "@/features/meet/store";
import { FocusBadge, FocusHint, FocusTag } from "@/features/focus/components";
import { useFocus } from "@/features/focus/store";
import type { ChatData } from "@/server/repo";
import type { ChatMessage } from "@/server/types";
import { chatDaysLabel, limitMb, useSettings } from "@/stores/settings";
import { useWorkspace } from "@/stores/workspace";
import { attachmentLife, isEmojiOnly, statusLine, type AttachmentLife, type ThreadInfo } from "../model";
import { AUTO_CLIP_REPLIES, AUTO_FILE_REPLIES, AUTO_REPLIES, useChat } from "../store";
import { ChatAttachment } from "./chat-attachment";
import { Composer, useAttachDraft, type Draft } from "./composer";
import { GroupMark, PresenceDot } from "./thread-list";

const sunset = { background: "linear-gradient(135deg, var(--sunset-2), var(--sunset-1))" };

/** Mesajları güne göre gruplar (sıra korunur; i: listedeki genel sıra) */
function dayGroups(messages: ChatMessage[]) {
  const out: { key: string; items: { m: ChatMessage; i: number }[] }[] = [];
  messages.forEach((m, i) => {
    const k = dayKey(m.createdAt);
    const last = out.at(-1);
    if (last && last.key === k) last.items.push({ m, i });
    else out.push({ key: k, items: [{ m, i }] });
  });
  return out;
}

export function ThreadPane({ info, data, onBack }: { info: ThreadInfo; data: ChatData; onBack?: () => void }) {
  const { thread, messages, other, presence } = info;
  const viewerId = data.viewer.id;
  const send = useChat((s) => s.send);
  const markRead = useChat((s) => s.markRead);
  const typingId = useChat((s) => s.typing[thread.id]);
  const setTyping = useChat((s) => s.setTyping);
  const scrollRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const inMeet = useMeetStore((s) => !!s.room);
  const focusOthers = useFocus((s) => s.others);
  const keep = useChat((s) => s.keep);
  const keptIds = useChat((s) => s.kept);
  const addUploads = useFiles((s) => s.addUploads);
  const toast = useWorkspace((s) => s.toast);
  const storage = useSettings((s) => s.storage);
  const now = useNow(data.now, 60_000);
  const attach = useAttachDraft();

  // Dosyalar'a kaydederken mevcut kayıtların üstüne yazılmasın
  useEffect(() => {
    void useFiles.persist.rehydrate();
  }, []);

  /* Sürükle-bırak: konuşmanın her yerine dosya bırakılabilir */
  const [dragging, setDragging] = useState(false);
  const depth = useRef(0);
  const hasFiles = (e: React.DragEvent) => e.dataTransfer.types.includes("Files");
  const dropProps = {
    onDragEnter: (e: React.DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth.current += 1;
      setDragging(true);
    },
    onDragOver: (e: React.DragEvent) => {
      if (hasFiles(e)) e.preventDefault();
    },
    onDragLeave: () => {
      depth.current = Math.max(0, depth.current - 1);
      if (!depth.current) setDragging(false);
    },
    onDrop: (e: React.DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth.current = 0;
      setDragging(false);
      attach.add(e.dataTransfer.files);
    },
  };

  /** Eki Dosyalar'a kaydet: süresi dolmaz, Dosyalar › Genel'de görünür */
  const keepFile = (m: ChatMessage) => {
    const a = m.attachment;
    if (!a) return;
    keep(a.id);
    addUploads([
      { id: `chat-${a.id}`, kind: a.kind, name: a.name, size: a.size, url: a.url, preview: a.preview, userId: m.authorId, createdAt: new Date().toISOString() },
    ]);
    toast(`${a.name} Dosyalar'a kaydedildi, artık silinmez 📌`, "success", { label: "Dosyalar", run: () => router.push("/dosyalar") });
  };
  const lifeOf = (m: ChatMessage): AttachmentLife | undefined =>
    m.attachment && attachmentLife(m.createdAt, storage.chatDays, now, !!m.attachment.kept || keptIds.includes(m.attachment.id));

  // Hızlı sesli görüşme: konuşmadaki herkesi tek dokunuşla sesli odaya çağırır
  const huddle = () => {
    if (!inMeet) void getEngine().create(info.title, thread.memberIds.filter((id) => id !== viewerId), true);
    router.push("/toplanti");
  };
  const firstPaint = useRef(true);
  const userOf = (id: string) => data.users.find((u) => u.id === id);
  const last = messages.at(-1);

  // Açık konuşma okundu sayılır
  useEffect(() => {
    if (last) markRead(thread.id, last.createdAt);
  }, [thread.id, last, markRead]);

  // Yeni mesajda en alta kay
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: firstPaint.current ? "auto" : "smooth" });
    firstPaint.current = false;
  }, [messages.length, typingId, thread.id]);

  useEffect(() => {
    firstPaint.current = true;
  }, [thread.id]);

  const onSend = (d: Draft) => {
    const at = Date.now();
    // Her ek ayrı bir mesaj; yazılan metin ilk ekin altına düşer
    const parts = d.files.length ? d.files : [undefined];
    parts.forEach((f, i) =>
      send({
        id: `local-${at}-${i}`,
        threadId: thread.id,
        authorId: viewerId,
        body: i === 0 ? d.body : "",
        createdAt: new Date(at + i).toISOString(),
        readBy: [viewerId],
        attachment: f && { id: `att-${at}-${i}`, kind: f.kind, name: f.name, size: f.size, url: f.url, clip: f.clip, poster: f.poster },
      }),
    );
    const replies = d.files.some((f) => f.clip) ? AUTO_CLIP_REPLIES : d.files.length ? AUTO_FILE_REPLIES : AUTO_REPLIES;

    // Örnek yanıt: DM'de karşı taraf, grupta çevrimiçi biri
    // Odaktaki kişi hemen yanıt vermez (mesaj sessizce iletilir)
    const online = data.presence.filter(
      (p) => p.status === "ONLINE" && p.userId !== viewerId && thread.memberIds.includes(p.userId) && !focusOthers[p.userId],
    );
    if (other && focusOthers[other.id]) return;
    const replier = other?.id ?? online[Math.floor(Math.random() * online.length)]?.userId;
    if (!replier || (thread.kind === "GROUP" && Math.random() < 0.4)) return;
    window.setTimeout(() => setTyping(thread.id, replier), 700);
    window.setTimeout(() => {
      setTyping(thread.id, undefined);
      const t = new Date();
      send({
        id: `local-${t.getTime()}-r`,
        threadId: thread.id,
        authorId: replier,
        body: replies[Math.floor(Math.random() * replies.length)],
        createdAt: t.toISOString(),
        readBy: thread.memberIds,
      });
    }, 2100);
  };

  const online = data.presence.filter((p) => p.status !== "OFFLINE" && thread.memberIds.includes(p.userId)).length;
  const typer = typingId ? userOf(typingId) : undefined;

  return (
    <div className="relative flex h-full min-h-0 flex-col" {...dropProps}>
      <AnimatePresence>
        {dragging && (
          <DropOverlay maxMb={limitMb(storage, "FILE")} days={storage.chatDays} />
        )}
      </AnimatePresence>
      {/* Başlık */}
      <header className="flex shrink-0 items-center gap-3 border-b border-border px-3 py-3 lg:px-5">
        {onBack && (
          <button onClick={onBack} aria-label="Geri" className="-ml-1 grid size-9 place-items-center rounded-full hover:bg-muted lg:hidden">
            <ChevronLeft className="size-5" />
          </button>
        )}
        <div className="relative">
          {other ? <Avatar name={other.name} size="md" /> : <GroupMark emoji={thread.emoji} color={thread.color} className="size-10 text-xl" />}
          {presence && <PresenceDot status={presence.status} />}
          {other && <FocusBadge userId={other.id} className="-top-0.5 bottom-auto" />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 font-display text-base font-semibold tracking-tight">
            <span className="truncate">{info.title}</span>
            {other && <FocusTag userId={other.id} className="shrink-0 font-sans tracking-normal" />}
          </p>
          <AnimatePresence mode="wait" initial={false}>
            <motion.p
              key={typer ? "typing" : "status"}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              className={cn("truncate text-xs", typer ? "font-medium text-primary" : "text-muted-foreground")}
            >
              {typer
                ? `${thread.kind === "GROUP" ? firstName(typer.name) + " " : ""}yazıyor…`
                : other
                  ? statusLine(presence, data.now)
                  : `${thread.memberIds.length} üye · ${online} çevrimiçi`}
            </motion.p>
          </AnimatePresence>
        </div>
        {thread.kind === "GROUP" && (
          <div className="hidden sm:block">
            <AvatarStack names={thread.memberIds.map((id) => userOf(id)?.name ?? "")} max={5} size="sm" />
          </div>
        )}
        <button
          onClick={huddle}
          title={inMeet ? "Toplantıya dön" : "Sesli görüşme başlat"}
          aria-label={inMeet ? "Toplantıya dön" : "Sesli görüşme başlat"}
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-full border border-border text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/10 hover:text-primary",
            inMeet && "border-[var(--meet-danger)]/40 bg-[var(--meet-danger)]/10 text-[var(--meet-danger)]",
          )}
        >
          <Headphones className="size-[18px]" />
        </button>
      </header>

      {/* Mesajlar */}
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-y-auto px-3 py-4 lg:px-6"
        style={{ backgroundImage: "radial-gradient(color-mix(in srgb, var(--foreground) 7%, transparent) 1px, transparent 1.2px)", backgroundSize: "22px 22px" }}
      >
        <div className="flex flex-col gap-0.5">
          {/* Her gün kendi kutusunda: yapışkan tarih etiketi yalnızca o günün mesajları boyunca durur,
              böylece etiketler üst üste binmez */}
          {dayGroups(messages).map((g) => (
            <div key={g.key} className="flex flex-col gap-0.5">
          {g.items.map(({ m, i }) => {
            const prev = messages[i - 1];
            const newDay = !prev || dayKey(prev.createdAt) !== dayKey(m.createdAt);
            const firstOfRun =
              newDay || prev.authorId !== m.authorId || Date.parse(m.createdAt) - Date.parse(prev.createdAt) > 5 * 60_000;
            const later = messages.slice(i + 1).some((x) => x.authorId !== viewerId);
            return (
              <Fragment key={m.id}>
                {newDay && (
                  <div className="sticky top-0 z-10 my-3 flex justify-center">
                    <span className="rounded-full border border-border bg-card/90 px-3 py-1 text-[11px] font-medium text-muted-foreground shadow-soft backdrop-blur-md" suppressHydrationWarning>
                      {dayLabel(m.createdAt, data.now)}
                    </span>
                  </div>
                )}
                <Bubble
                  m={m}
                  mine={m.authorId === viewerId}
                  firstOfRun={firstOfRun}
                  group={thread.kind === "GROUP"}
                  authorName={userOf(m.authorId)?.name ?? ""}
                  read={m.authorId === viewerId && (later || thread.memberIds.every((id) => m.readBy.includes(id)))}
                  animate={m.id.startsWith("local-")}
                  life={lifeOf(m)}
                  onKeep={() => keepFile(m)}
                />
              </Fragment>
            );
          })}
            </div>
          ))}

          <AnimatePresence>
            {typer && (
              <motion.div
                key="typing"
                initial={{ opacity: 0, y: 10, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ type: "spring", stiffness: 500, damping: 32 }}
                className={cn("mt-2 flex items-end gap-2", thread.kind === "GROUP" && "pl-0")}
              >
                {thread.kind === "GROUP" && <Avatar name={typer.name} size="sm" />}
                <div className="flex items-center gap-1 rounded-2xl rounded-bl-md bg-muted px-4 py-3">
                  {[0, 1, 2].map((d) => (
                    <motion.span
                      key={d}
                      className="size-1.5 rounded-full bg-muted-foreground"
                      animate={{ y: [0, -4, 0], opacity: [0.4, 1, 0.4] }}
                      transition={{ duration: 0.9, repeat: Infinity, delay: d * 0.15 }}
                    />
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {other && <FocusHint userId={other.id} name={other.name} className="shrink-0 px-3 pt-2 lg:px-6" />}
      <Composer attach={attach} onSend={onSend} placeholder={other ? `${firstName(other.name)} kişisine yaz…` : "Gruba yaz…"} />
    </div>
  );
}

function Bubble({
  m,
  mine,
  firstOfRun,
  group,
  authorName,
  read,
  animate,
  life,
  onKeep,
}: {
  m: ChatMessage;
  mine: boolean;
  firstOfRun: boolean;
  group: boolean;
  authorName: string;
  read: boolean;
  animate: boolean;
  life?: AttachmentLife;
  onKeep: () => void;
}) {
  const emoji = !m.attachment && isEmojiOnly(m.body);
  const showAuthor = group && !mine && firstOfRun;
  // Süresi dolan ek: baloncuk soluk, kesik çizgili bir ize döner
  const gone = life?.state === "expired";

  return (
    <motion.div
      initial={animate ? { opacity: 0, y: 14, scale: 0.92 } : false}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 520, damping: 32 }}
      style={{ transformOrigin: mine ? "bottom right" : "bottom left" }}
      className={cn("flex items-end gap-2", mine ? "justify-end" : "justify-start", firstOfRun && "mt-2.5")}
    >
      {group && !mine && (showAuthor ? <Avatar name={authorName} size="sm" className="mb-0.5" /> : <span className="w-8 shrink-0" />)}
      <div
        className={cn(
          "relative max-w-[82%] text-sm leading-relaxed lg:max-w-[min(68%,46rem)]",
          emoji
            ? "px-1 text-4xl leading-tight"
            : gone
              ? cn(
                  "rounded-2xl border border-dashed border-border bg-transparent text-muted-foreground",
                  firstOfRun && (mine ? "rounded-tr-md" : "rounded-tl-md"),
                )
              : cn(
                  "rounded-2xl px-3.5 py-2 shadow-[0_1px_1px_rgb(var(--shadow-color)/0.06)]",
                  mine ? "text-brand-foreground" : "bg-muted text-foreground",
                  firstOfRun && (mine ? "rounded-tr-md" : "rounded-tl-md"),
                ),
          m.attachment && "p-1.5",
        )}
        style={mine && !emoji && !gone ? sunset : undefined}
      >
        {showAuthor && <p className={cn("mb-0.5 text-xs font-semibold text-primary", m.attachment && "px-2 pt-1")}>{firstName(authorName)}</p>}
        {m.attachment && life && <ChatAttachment a={m.attachment} life={life} mine={mine} onKeep={onKeep} />}
        <span className={cn("whitespace-pre-wrap break-words", m.attachment && m.body && "block px-2 pt-1.5", gone && "opacity-60")}>{m.body}</span>
        <span
          className={cn(
            "float-right ml-2.5 inline-flex translate-y-1.5 items-center gap-0.5 text-[10px] tabular-nums",
            emoji || gone ? "text-xs text-muted-foreground" : mine ? "text-brand-foreground/75" : "text-muted-foreground",
            gone && "text-[10px]",
            m.attachment && "mr-1.5 mb-1",
          )}
          suppressHydrationWarning
        >
          {formatTime(m.createdAt)}
          {mine &&
            (read ? (
              <CheckCheck className={cn("size-3.5", emoji || gone ? "text-info" : "text-brand-foreground")} strokeWidth={2.4} />
            ) : (
              <Check className="size-3.5" />
            ))}
        </span>
      </div>
    </motion.div>
  );
}

/** Dosya sürüklenirken: kâğıtlar havada süzülür, "bırak" der. */
function DropOverlay({ maxMb, days }: { maxMb: number; days: number }) {
  const papers = [
    { name: "teklif.pdf", r: -14, x: -46, d: 0 },
    { name: "tasarim.png", kind: "IMAGE" as const, r: 2, x: 0, d: 0.15 },
    { name: "rapor.xlsx", r: 13, x: 46, d: 0.3 },
  ];
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      className="pointer-events-none absolute inset-0 z-40 grid place-items-center bg-background/80 p-3 backdrop-blur-sm"
    >
      <div className="absolute inset-3 rounded-3xl border-2 border-dashed border-primary/45" />
      <div className="relative flex flex-col items-center text-center">
        <div className="relative mb-6 h-24 w-40">
          {papers.map((p) => (
            <motion.span
              key={p.name}
              className="absolute top-2 left-1/2 -ml-[1.375rem]"
              initial={{ y: 30, opacity: 0, rotate: 0, x: 0 }}
              animate={{ y: [0, -8, 0], opacity: 1, rotate: p.r, x: p.x }}
              transition={{
                y: { duration: 1.8, repeat: Infinity, ease: "easeInOut", delay: p.d },
                default: { type: "spring", stiffness: 300, damping: 18, delay: p.d * 0.5 },
              }}
            >
              <FileTypeIcon name={p.name} kind={p.kind} size="md" className="shadow-soft" />
            </motion.span>
          ))}
        </div>
        <p className="font-display text-2xl font-semibold tracking-tight">Bırak, gönderelim</p>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Dosya başına en fazla {maxMb} MB{days ? ` · sohbette ${chatDaysLabel(days)} kalır` : ""}
        </p>
      </div>
    </motion.div>
  );
}
