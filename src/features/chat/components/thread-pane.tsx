"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, CheckCheck, ChevronLeft, Headphones, Moon, Stamp, X, Zap } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useViewOnly } from "@/components/shell/view-as";
import { MarkDecisionSheet } from "@/features/decisions/components/mark-sheet";
import { WaxSeal } from "@/features/decisions/components/wax-seal";
import { AddToHandbookButton } from "@/features/handbook/components/add-rule-sheet";
import { useDecisions, useDecisionStore } from "@/features/decisions/store";
import type { Decision } from "@/features/decisions/types";
import { QueuedBubble, QuietTag } from "@/features/quiet/components";
import { quietFor } from "@/features/quiet/model";
import { deliverQueued } from "@/features/quiet/runner";
import { useModules } from "@/components/shell/shell-context";
import { Avatar, AvatarStack } from "@/components/ui/avatar";
import { Sheet } from "@/components/ui/sheet";
import { FileTypeIcon } from "@/components/ui/file-icon";
import { useFiles } from "@/features/files/store";
import { useNow } from "@/hooks/use-now";
import { dative, dayKey, dayLabel, firstName, formatTime } from "@/lib/format";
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
import { Composer, useAttachDraft, type Draft, type SendMode } from "./composer";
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

export function ThreadPane({
  info,
  data,
  onBack,
  focusId,
}: {
  info: ThreadInfo;
  data: ChatData;
  onBack?: () => void;
  /** Karar defterinden dönüş: bu mesaja kay ve kısaca parlat */
  focusId?: string;
}) {
  const { thread, messages, other, presence } = info;
  const viewerId = data.viewer.id;
  const send = useChat((s) => s.send);
  const markRead = useChat((s) => s.markRead);
  const typingId = useChat((s) => s.typing[thread.id]);
  const setTyping = useChat((s) => s.setTyping);
  const scrollRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const inMeet = useMeetStore((s) => !!s.room);
  const modules = useModules();
  const focusOthers = useFocus((s) => s.others);
  const keep = useChat((s) => s.keep);
  const keptIds = useChat((s) => s.kept);
  const addUploads = useFiles((s) => s.addUploads);
  const toast = useWorkspace((s) => s.toast);
  const storage = useSettings((s) => s.storage);
  const now = useNow(data.now, 60_000);
  const attach = useAttachDraft();
  const viewOnly = useViewOnly();

  /* ─── Sessiz saatler ─── */
  const quiet = useMemo(
    () => quietFor(thread, viewerId, data.users, data.hours, new Date(now)),
    [thread, viewerId, data.users, data.hours, now],
  );
  const enqueue = useChat((s) => s.enqueue);
  const dequeue = useChat((s) => s.dequeue);
  const allQueued = useChat((s) => s.queued);
  const queued = allQueued.filter((q) => q.threadId === thread.id && q.authorId === viewerId);
  const [inject, setInject] = useState<{ text: string; n: number }>();

  /* ─── Karar defteri ─── */
  const decisions = useDecisions(data.decisions);
  const decisionOf = useMemo(() => {
    const m = new Map<string, Decision>();
    for (const d of decisions) if (d.messageId && d.threadId === thread.id) m.set(d.messageId, d);
    return m;
  }, [decisions, thread.id]);
  const threadDecisions = useMemo(() => [...decisionOf.values()].sort((a, b) => b.decidedAt.localeCompare(a.decidedAt)), [decisionOf]);
  const [ledger, setLedger] = useState(false);
  const markDecision = useDecisionStore((s) => s.mark);
  const unmarkDecision = useDecisionStore((s) => s.unmark);
  const restoreDecision = useDecisionStore((s) => s.restore);
  const [marking, setMarking] = useState<ChatMessage | null>(null);
  const [openedAt] = useState(() => Date.now());
  const projectName = (id?: string) => data.projects.find((p) => p.id === id)?.name;
  const canUnmark = (d: Decision) => !viewOnly.on && (d.markedBy === viewerId || data.viewer.role !== "EMPLOYEE");
  const seal = (text: string, projectId?: string) => {
    const m = marking;
    if (!m || viewOnly.guard()) return;
    const at = new Date().toISOString();
    markDecision({
      id: `karar-${Date.now().toString(36)}`,
      projectId,
      text,
      threadId: thread.id,
      messageId: m.id,
      threadMemberIds: thread.memberIds,
      authorId: m.authorId,
      markedBy: viewerId,
      decidedAt: m.createdAt,
      markedAt: at,
    });
    setMarking(null);
    const name = projectName(projectId);
    toast(name ? `Karar mühürlendi · ${name}` : "Karar mühürlendi", "success", name ? { label: "Projede gör", run: () => router.push(`/projeler/${projectId}`) } : undefined);
  };
  const unseal = (d: Decision) => {
    if (viewOnly.guard()) return;
    unmarkDecision(d.id);
    toast("Mühür kaldırıldı", "info", { label: "Geri al", run: () => restoreDecision(d) });
  };
  const startMark = (m: ChatMessage) => {
    if (viewOnly.guard()) return;
    setMarking(m);
  };

  /* ─── Karar defterinden dönüş: mesaja kay, kısaca parlat ─── */
  const [glow, setGlow] = useState<string | null>(null);
  const [jump, setJump] = useState<{ id: string; n: number } | null>(focusId ? { id: focusId, n: 0 } : null);
  // Aynı konuşmada başka bir karara dönülürse yeniden kay
  const [seenFocus, setSeenFocus] = useState(focusId);
  if (focusId !== seenFocus) {
    setSeenFocus(focusId);
    if (focusId) setJump({ id: focusId, n: (jump?.n ?? 0) + 1 });
  }
  useEffect(() => {
    if (!jump) return;
    const t = window.setTimeout(() => {
      const el = scrollRef.current?.querySelector(`[data-mid="${CSS.escape(jump.id)}"]`);
      el?.scrollIntoView({ block: "center", behavior: "smooth" });
      setGlow(jump.id);
    }, 350);
    const off = window.setTimeout(() => setGlow(null), 3200);
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(off);
    };
  }, [jump]);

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
    // Dosyalar modülü kapalıysa (Ayarlar › Modüller) bildirimde oraya giden düğme yok
    const go = modules?.dosyalar === false ? undefined : { label: "Dosyalar", run: () => router.push("/dosyalar") };
    toast(`${a.name} Dosyalar'a kaydedildi, artık silinmez 📌`, "success", go);
  };
  const lifeOf = (m: ChatMessage): AttachmentLife | undefined =>
    m.attachment && attachmentLife(m.createdAt, storage.chatDays, now, !!m.attachment.kept || keptIds.includes(m.attachment.id));

  // Hızlı sesli görüşme: konuşmadaki herkesi tek dokunuşla sesli odaya çağırır
  const huddle = () => {
    if (!inMeet) void getEngine().create(info.title, thread.memberIds.filter((id) => id !== viewerId), true);
    router.push("/toplanti");
  };
  const firstPaint = useRef(true);

  /**
   * Yapışkan gün etiketi: kaydırırken üstte kalır, kaydırma durunca solar; mesajın üstünü kapatmaz.
   * Durum DOM'a doğrudan yazılır (her kaydırmada yeniden çizim yok).
   */
  const idle = useRef<number | undefined>(undefined);
  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    el.querySelectorAll<HTMLElement>("[data-day-mark]").forEach((mark) => {
      const label = mark.nextElementSibling as HTMLElement | null;
      if (!label) return;
      const stuck = label.getBoundingClientRect().top - mark.getBoundingClientRect().top > 16;
      label.dataset.stuck = stuck ? "1" : "0";
    });
    el.dataset.scrolling = "1";
    window.clearTimeout(idle.current);
    idle.current = window.setTimeout(() => (el.dataset.scrolling = "0"), 1100);
  };
  useEffect(() => () => window.clearTimeout(idle.current), []);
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

  const onSend = (d: Draft, mode: SendMode = "normal") => {
    const at = Date.now();
    const files = d.files.map((f, i) => ({ id: `att-${at}-${i}`, kind: f.kind, name: f.name, size: f.size, url: f.url, clip: f.clip, poster: f.poster }));
    // Sessiz saatler: mesai başında iletilmek üzere sıraya
    if (mode === "queue" && quiet) {
      enqueue({
        id: `q-${at.toString(36)}`,
        threadId: thread.id,
        authorId: viewerId,
        body: d.body,
        attachments: files,
        sendAt: quiet.next.toISOString(),
        sendLabel: quiet.nextLabel,
        createdAt: new Date(at).toISOString(),
      });
      return;
    }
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
        attachment: f && files[i],
        // Mesai dışı: bildirimi mesai başına bekletildi / acil: hemen bildirildi
        quiet: mode === "quiet" || undefined,
        urgent: mode === "urgent" || undefined,
      }),
    );
    // Mesai dışındaki kişi (acil değilse) hemen yanıt vermez
    if (quiet && mode !== "urgent") return;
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
            {quiet && (
              <QuietTag
                title={`${quiet.line} ${quiet.group ? "Mesajlar" : "Mesajın"} istersen ${quiet.nextLabel} iletilir.`}
                className="shrink-0 font-sans tracking-normal"
              />
            )}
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
                  ? statusLine(presence, data.now, data.viewer.role !== "EMPLOYEE")
                  : `${thread.memberIds.length} üye · ${online} çevrimiçi`}
            </motion.p>
          </AnimatePresence>
        </div>
        {thread.kind === "GROUP" && (
          <div className="hidden sm:block">
            <AvatarStack names={thread.memberIds.map((id) => userOf(id)?.name ?? "")} max={5} size="sm" />
          </div>
        )}
        {/* Bu sohbette mühürlenen kararlar */}
        {threadDecisions.length > 0 && (
          <button
            onClick={() => setLedger(true)}
            title="Bu sohbetteki kararlar"
            aria-label={`Bu sohbetteki kararlar (${threadDecisions.length})`}
            className="flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-border px-3 text-xs font-medium text-muted-foreground tabular-nums transition-colors hover:border-[var(--seal)]/40 hover:text-foreground"
          >
            <Stamp className="size-4 text-[var(--seal)]" />
            {threadDecisions.length}
          </button>
        )}
        {/* Toplantı modülü kapalıysa (Ayarlar › Modüller) sesli görüşme yok */}
        {modules?.toplanti !== false && (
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
        )}
      </header>

      {/* Mesajlar */}
      <div
        ref={scrollRef}
        onScroll={onScroll}
        className="group/scroll min-h-0 flex-1 overflow-y-auto px-3 py-4 lg:px-6"
        style={{ backgroundImage: "radial-gradient(color-mix(in srgb, var(--foreground) 7%, transparent) 1px, transparent 1.2px)", backgroundSize: "22px 22px" }}
      >
        <div className="flex flex-col gap-0.5">
          {messages.length === 0 && queued.length === 0 && (
            <p className="mx-auto mt-[30%] max-w-64 text-center text-sm text-muted-foreground">
              Henüz mesaj yok. İlk merhabayı sen yaz 👋
            </p>
          )}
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
                {newDay && <span data-day-mark aria-hidden className="block h-0" />}
                {newDay && (
                  <div
                    data-stuck="0"
                    className="pointer-events-none sticky top-0 z-10 my-3 flex justify-center transition-opacity duration-300 data-[stuck=1]:opacity-0 group-data-[scrolling=1]/scroll:data-[stuck=1]:opacity-100"
                  >
                    <span className="rounded-full border border-border bg-card/90 px-3 py-1 text-[11px] font-medium text-muted-foreground shadow-soft backdrop-blur-md" suppressHydrationWarning>
                      {dayLabel(m.createdAt, data.now)}
                    </span>
                  </div>
                )}
                <Bubble
                  decision={decisionOf.get(m.id)}
                  projectName={projectName(decisionOf.get(m.id)?.projectId)}
                  fresh={(decisionOf.get(m.id)?.markedAt ?? "") > new Date(openedAt).toISOString()}
                  glow={glow === m.id}
                  onMark={viewOnly.on ? undefined : () => startMark(m)}
                  onUnmark={(d) => (canUnmark(d) ? unseal(d) : undefined)}
                  canUnmark={canUnmark}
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

          {/* Sessiz saatler: mesai başında iletilmeyi bekleyenler */}
          <AnimatePresence initial={false}>
            {queued.map((q) => (
              <QueuedBubble
                key={q.id}
                body={q.body}
                files={q.attachments.length}
                sendLabel={q.sendLabel}
                onNow={() => {
                  if (viewOnly.guard()) return;
                  const taken = dequeue(q.id);
                  if (taken) deliverQueued(taken, new Date());
                }}
                onEdit={() => {
                  const taken = dequeue(q.id);
                  if (taken) setInject({ text: taken.body, n: Date.now() });
                }}
                onCancel={() => {
                  const taken = dequeue(q.id);
                  if (taken) toast("Bekleyen mesaj iptal edildi", "info", { label: "Geri al", run: () => enqueue(taken) });
                }}
              />
            ))}
          </AnimatePresence>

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
      <Composer
        attach={attach}
        onSend={onSend}
        quiet={quiet}
        inject={inject}
        placeholder={other ? `${dative(firstName(other.name))} yaz…` : "Gruba yaz…"}
      />

      <Sheet open={ledger} onClose={() => setLedger(false)} title="Bu sohbetteki kararlar" className="lg:max-w-md">
        <ol className="space-y-1 px-3 pb-5">
          {threadDecisions.map((d) => {
            const name = projectName(d.projectId);
            return (
              <li key={d.id} className="flex gap-3 rounded-2xl px-2 py-2.5">
                <WaxSeal className="mt-0.5 size-7" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm leading-snug font-medium text-pretty">{d.text}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground" suppressHydrationWarning>
                    <span>{firstName(userOf(d.authorId)?.name ?? "Biri")} karar verdi</span>
                    <span>· {dayLabel(d.decidedAt, data.now)}</span>
                    {name && (
                      <Link href={`/projeler/${d.projectId}`} className="text-foreground/80 underline-offset-2 hover:text-primary hover:underline">
                        · {name}
                      </Link>
                    )}
                  </p>
                  {d.messageId && (
                    <button
                      type="button"
                      onClick={() => {
                        setLedger(false);
                        setJump({ id: d.messageId!, n: (jump?.n ?? 0) + 1 });
                      }}
                      className="mt-1.5 text-xs font-medium text-primary hover:underline"
                    >
                      Mesaja git
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </Sheet>

      <MarkDecisionSheet
        open={!!marking}
        onClose={() => setMarking(null)}
        message={marking ?? undefined}
        author={marking ? userOf(marking.authorId) : undefined}
        projects={data.projects}
        onSeal={seal}
      />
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
  decision,
  projectName,
  fresh,
  glow,
  onMark,
  onUnmark,
  canUnmark,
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
  /** Karar defteri: bu mesaj mühürlü mü */
  decision?: Decision;
  projectName?: string;
  /** Mühür az önce basıldı (bir kez basılma animasyonu) */
  fresh: boolean;
  /** Karar defterinden dönüldü: kısaca parlar */
  glow: boolean;
  onMark?: () => void;
  onUnmark: (d: Decision) => void;
  canUnmark: (d: Decision) => boolean;
}) {
  const emoji = !m.attachment && isEmojiOnly(m.body);
  const showAuthor = group && !mine && firstOfRun;
  // Süresi dolan ek: baloncuk soluk, kesik çizgili bir ize döner
  const gone = life?.state === "expired";
  // Mobil: uzun basınca "Karar olarak işaretle"
  const press = useRef<number | undefined>(undefined);
  const longPress = onMark && !decision
    ? {
        onPointerDown: (e: React.PointerEvent) => {
          if (e.pointerType !== "touch") return;
          press.current = window.setTimeout(() => {
            navigator.vibrate?.(12);
            onMark();
          }, 520);
        },
        onPointerUp: () => window.clearTimeout(press.current),
        onPointerLeave: () => window.clearTimeout(press.current),
        onPointerCancel: () => window.clearTimeout(press.current),
      }
    : {};

  const markButton = onMark && !decision && (
    <button
      type="button"
      onClick={onMark}
      aria-label="Karar olarak işaretle"
      title="Karar olarak işaretle"
      className="mb-1 hidden size-7 shrink-0 place-items-center rounded-full text-muted-foreground opacity-0 transition hover:bg-[var(--seal)]/10 hover:text-[var(--seal)] focus-visible:opacity-100 group-hover/msg:opacity-100 lg:grid"
    >
      <Stamp className="size-3.5" />
    </button>
  );

  return (
    <motion.div
      data-mid={m.id}
      initial={animate ? { opacity: 0, y: 14, scale: 0.92 } : false}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 520, damping: 32 }}
      style={{ transformOrigin: mine ? "bottom right" : "bottom left" }}
      className={cn("group/msg flex items-end gap-2", mine ? "justify-end" : "justify-start", firstOfRun && "mt-2.5", decision && "mt-3.5")}
    >
      {group && !mine && (showAuthor ? <Avatar name={authorName} size="sm" className="mb-0.5" /> : <span className="w-8 shrink-0" />)}
      {mine && markButton}
      <div className={cn("flex max-w-[82%] min-w-0 flex-col lg:max-w-[min(68%,46rem)]", mine ? "items-end" : "items-start")}>
      <div
        {...longPress}
        className={cn(
          "relative max-w-full text-sm leading-relaxed select-text",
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
        {/* Karar defterinden dönüş: kısa bir parıltı */}
        <AnimatePresence>
          {glow && (
            <motion.span
              aria-hidden
              className="pointer-events-none absolute -inset-1.5 rounded-[1.35rem] ring-2 ring-[var(--seal)]"
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 1, 0.35, 1, 0.35, 1] }}
              exit={{ opacity: 0 }}
              transition={{ duration: 2.2 }}
            />
          )}
        </AnimatePresence>
        {decision && (
          <WaxSeal
            stamp={fresh}
            title="Karar"
            className={cn("absolute -top-3 z-[1] size-7", mine ? "-left-3" : "-right-3")}
          />
        )}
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
          {/* Sessiz saatler: bildirimi mesai başına bekletildi / sabah iletildi / acil */}
          {(m.quiet || m.scheduled) && (
            <Moon
              className="mr-0.5 size-3 fill-current"
              strokeWidth={0}
              aria-label={m.scheduled ? "Mesai başında iletildi" : "Bildirimi mesai başında gider"}
            />
          )}
          {m.urgent && <Zap className="mr-0.5 size-3 fill-current" strokeWidth={0} aria-label="Acil" />}
          {formatTime(m.createdAt)}
          {mine &&
            (read ? (
              <CheckCheck className={cn("size-3.5", emoji || gone ? "text-info" : "text-brand-foreground")} strokeWidth={2.4} />
            ) : (
              <Check className="size-3.5" />
            ))}
        </span>
      </div>
      {decision && (
        <p className={cn("mt-1 flex max-w-full items-center gap-1.5 px-1 text-[11px]", mine ? "flex-row-reverse" : "")}>
          {decision.projectId && projectName ? (
            <Link href={`/projeler/${decision.projectId}`} className="truncate font-medium text-[var(--seal)] hover:underline dark:text-[var(--seal-ink)]">
              Karar · {projectName}
            </Link>
          ) : (
            <span className="font-medium text-[var(--seal)] dark:text-[var(--seal-ink)]">Karar</span>
          )}
          <AddToHandbookButton
            decision={decision}
            compact
            className="lg:opacity-0 lg:group-hover/msg:opacity-100 lg:focus-visible:opacity-100"
          />
          {canUnmark(decision) && (
            <button
              type="button"
              onClick={() => onUnmark(decision)}
              aria-label="Mührü kaldır"
              title="Mührü kaldır"
              className="grid size-5 shrink-0 place-items-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground lg:opacity-0 lg:group-hover/msg:opacity-100"
            >
              <X className="size-3" />
            </button>
          )}
        </p>
      )}
      </div>
      {!mine && markButton}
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
