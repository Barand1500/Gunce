"use client";

import { animate, AnimatePresence, motion, useMotionValue, useTransform, type MotionValue } from "motion/react";
import {
  ArrowUp,
  Check,
  FileText,
  Info,
  ListChecks,
  MessageCircle,
  Paperclip,
  Receipt,
  RotateCcw,
  TreePalm,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { Confetti } from "@/components/motion/confetti";
import { Avatar } from "@/components/ui/avatar";
import { ColorDot } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { decideExpense } from "@/features/expenses/actions";
import { Money } from "@/features/expenses/components/bits";
import { formatTRY } from "@/features/expenses/types";
import { decideLeave } from "@/features/leave/actions";
import { PAPER_BG, petitionText } from "@/features/leave/components/petition";
import { daysLabel, kindOf, rangeLabel } from "@/features/leave/types";
import { AttachmentPreview } from "@/features/reports/components/attachment-preview";
import { firstName, relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ReviewData } from "@/server/repo";
import { audit } from "@/stores/audit";
import { useWorkspace } from "@/stores/workspace";
import type { DeskKind } from "../kinds";

/*
 * Onay masası (Hızlı onay): karar bekleyen her şey tek destede.
 *   Sağa → onayla · sola → düzeltme / geri çevir · yukarı → sonra bak.
 * Rapor ve görev kararı tarayıcıda tutulur (Akış ve Görevler gibi) ve geri alınabilir; harcama ve izin kararı
 * sunucuya gider, kişiye bildirim düşer: bunlar geri alınamaz.
 */

type Dir = "right" | "left" | "up";
type CardHandle = { fling: (d: Dir) => void };
type Item = { key: string; kind: DeskKind; id: string; at: string };

const THRESHOLD = 110;

const KIND: Record<
  DeskKind,
  { label: string; plural: string; icon: LucideIcon; param: string; back: { href: string; label: string } }
> = {
  report: {
    label: "Rapor",
    plural: "rapor",
    icon: FileText,
    param: "rapor",
    back: { href: "/akis", label: "Akışa dön" },
  },
  leave: {
    label: "İzin dilekçesi",
    plural: "izin dilekçesi",
    icon: TreePalm,
    param: "izin",
    back: { href: "/izinler", label: "İzinlere dön" },
  },
  expense: {
    label: "Harcama",
    plural: "harcama",
    icon: Receipt,
    param: "harcama",
    back: { href: "/harcamalar", label: "Harcamalara dön" },
  },
  task: {
    label: "Görev teslimi",
    plural: "görev teslimi",
    icon: ListChecks,
    param: "gorev",
    back: { href: "/gorevler", label: "Görevlere dön" },
  },
};
const ORDER: DeskKind[] = ["report", "leave", "expense", "task"];

/** Sola kaydırınca ne olur */
const LEFT: Record<DeskKind, { stamp: string; title: string; quick: string[]; required: boolean; send: string }> = {
  report: {
    stamp: "DÜZELT",
    title: "Düzeltme iste",
    quick: [
      "Ekran görüntüsü ekler misin?",
      "Biraz daha detaylı yazar mısın?",
      "Hangi projede çalıştın?",
      "Yarın konuşalım",
    ],
    required: false,
    send: "Gönder",
  },
  task: {
    stamp: "GERİ GÖNDER",
    title: "Göreve geri gönder",
    quick: ["Bir kez daha test eder misin?", "Kontrol listesi bitmemiş", "Ekran görüntüsü ekler misin?", "Konuşalım"],
    required: false,
    send: "Gönder",
  },
  expense: {
    stamp: "GERİ ÇEVİR",
    title: "Harcamayı geri çevir",
    quick: ["Fiş okunmuyor, yeniden çekebilir misin?", "Şirket kartıyla ödenmeliydi", "Bu harcama kapsam dışı"],
    required: true,
    send: "Geri çevir",
  },
  leave: {
    stamp: "GERİ ÇEVİR",
    title: "İzni geri çevir",
    quick: ["O hafta teslim var", "Bir hafta sonrasına alabilir miyiz?", "Konuşalım"],
    required: true,
    send: "Geri çevir",
  },
};

/* ─── Kart ──────────────────────────────────────────────── */

const FACE =
  "absolute inset-0 flex flex-col overflow-hidden rounded-[1.75rem] border shadow-[0_30px_60px_-24px_rgb(var(--shadow-color)/0.45)] [backface-visibility:hidden]";

function SwipeCard({
  kind,
  front,
  back,
  faceClass,
  faceStyle,
  onDecide,
  handle,
}: {
  kind: DeskKind;
  front: (flip: () => void) => React.ReactNode;
  back: React.ReactNode;
  faceClass?: string;
  faceStyle?: React.CSSProperties;
  onDecide: (d: Dir) => void;
  handle: React.Ref<CardHandle>;
}) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotate = useTransform(x, [-240, 240], [-16, 16]);
  const approve = useTransform(x, [24, THRESHOLD], [0, 1]);
  const reject = useTransform(x, [-THRESHOLD, -24], [1, 0]);
  const later = useTransform(y, [-THRESHOLD, -24], [1, 0]);
  const [flipped, setFlipped] = useState(false);
  const leaving = useRef(false);

  const fling = useCallback(
    (d: Dir) => {
      if (leaving.current) return;
      leaving.current = true;
      const opts = { type: "spring", stiffness: 260, damping: 30 } as const;
      if (d === "up") animate(y, -900, opts);
      else animate(x, d === "right" ? 700 : -700, opts);
      setTimeout(() => onDecide(d), 220);
    },
    [x, y, onDecide],
  );
  useImperativeHandle(handle, () => ({ fling }), [fling]);

  return (
    <motion.div
      className="absolute inset-0 cursor-grab touch-none active:cursor-grabbing"
      style={{ x, y, rotate }}
      drag={!flipped}
      dragSnapToOrigin
      dragElastic={0.9}
      onDragEnd={(_, info) => {
        if (info.offset.x > THRESHOLD || info.velocity.x > 700) fling("right");
        else if (info.offset.x < -THRESHOLD || info.velocity.x < -700) fling("left");
        else if (info.offset.y < -THRESHOLD || info.velocity.y < -700) fling("up");
      }}
      initial={{ scale: 0.94, y: 16, opacity: 0 }}
      animate={{ scale: 1, y: 0, opacity: 1 }}
      transition={{ type: "spring", stiffness: 320, damping: 28 }}
    >
      <motion.div
        className="relative size-full"
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ type: "spring", stiffness: 200, damping: 24 }}
        style={{ transformStyle: "preserve-3d" }}
      >
        {/* Ön yüz */}
        <div className={cn(FACE, "border-border bg-card", faceClass)} style={faceStyle}>
          {front(() => setFlipped(true))}
          <Stamps kind={kind} approve={approve} reject={reject} later={later} />
        </div>

        {/* Arka yüz */}
        <div className={cn(FACE, "shadow-soft [transform:rotateY(180deg)] border-border bg-card")}>
          <div className="flex items-center justify-between p-5 pb-2">
            <p className="font-display text-lg font-semibold">Detay</p>
            <button onClick={() => setFlipped(false)} className="text-sm font-medium text-primary">
              Karta dön
            </button>
          </div>
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 pb-5">{back}</div>
        </div>
      </motion.div>
    </motion.div>
  );
}

/** Damgalar — kartın ortasında, içeriği kapatmadan okunur */
function Stamps({
  kind,
  approve,
  reject,
  later,
}: {
  kind: DeskKind;
  approve: MotionValue<number>;
  reject: MotionValue<number>;
  later: MotionValue<number>;
}) {
  return (
    <>
      <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center">
        {(
          [
            { o: approve, label: "ONAYLA", cls: "-rotate-12 border-success text-success" },
            { o: reject, label: LEFT[kind].stamp, cls: "rotate-12 border-destructive text-destructive" },
            { o: later, label: "SONRA", cls: "-rotate-3 border-info text-info" },
          ] as const
        ).map((st) => (
          <motion.span
            key={st.label}
            style={{ opacity: st.o, scale: st.o }}
            className={cn(
              "shadow-soft col-start-1 row-start-1 rounded-2xl border-4 bg-card/90 px-5 py-1.5 text-center font-display text-4xl font-bold tracking-[0.08em] backdrop-blur-sm",
              st.label.length > 8 && "text-3xl",
              st.cls,
            )}
          >
            {st.label}
          </motion.span>
        ))}
      </div>
      <motion.div style={{ opacity: approve }} className="pointer-events-none absolute inset-0 bg-success/8" />
      <motion.div style={{ opacity: reject }} className="pointer-events-none absolute inset-0 bg-destructive/8" />
    </>
  );
}

/** Kartın üstündeki kişi satırı + tür etiketi */
function Who({ name, sub, kind }: { name: string; sub: React.ReactNode; kind: DeskKind }) {
  const K = KIND[kind];
  return (
    <div className="flex items-center gap-3 p-5 pb-3">
      <Avatar name={name} size="lg" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-display text-lg font-semibold tracking-tight">{name}</p>
        <p className="truncate text-xs opacity-70" suppressHydrationWarning>
          {sub}
        </p>
      </div>
      <span className="flex shrink-0 items-center gap-1 self-start rounded-full bg-[color-mix(in_oklab,currentColor_8%,transparent)] px-2.5 py-1 text-[11px] font-medium">
        <K.icon className="size-3.5" /> {K.label}
      </span>
    </div>
  );
}

function DetailButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      onPointerDown={(e) => e.stopPropagation()}
      onClick={onClick}
      className="flex items-center gap-1 font-medium text-primary"
    >
      <Info className="size-3.5" /> Detay
    </button>
  );
}

/* ─── Masa ──────────────────────────────────────────────── */

type Done = { key: string; dir: Dir; final?: boolean };

function ActionButton({
  label,
  icon: Icon,
  big,
  tone,
  disabled,
  title,
  onClick,
}: {
  label: string;
  icon: typeof X;
  big?: boolean;
  tone: string;
  disabled?: boolean;
  title?: string;
  onClick: () => void;
}) {
  return (
    <motion.button
      whileTap={{ scale: 0.85 }}
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={title ?? label}
      className={cn(
        "shadow-soft grid place-items-center rounded-full border border-border bg-card transition-colors disabled:opacity-35",
        big ? "size-16" : "size-12",
        tone,
      )}
    >
      <Icon className={big ? "size-7" : "size-5"} strokeWidth={2.4} />
    </motion.button>
  );
}

export function ReviewView({ data, initialKind }: { data: ReviewData; initialKind?: DeskKind | null }) {
  const setStatus = useWorkspace((s) => s.setReportStatus);
  const addComment = useWorkspace((s) => s.addComment);
  const moveTask = useWorkspace((s) => s.moveTask);
  const updateTask = useWorkspace((s) => s.updateTask);
  const toast = useWorkspace((s) => s.toast);

  const userName = (id: string) => data.users.find((u) => u.id === id)?.name ?? "";
  const userTitle = (id: string) => data.users.find((u) => u.id === id)?.title ?? "";

  // Tüm kalemler, en eskisi önce (bir gelen kutusu gibi). Tarayıcıda zaten karar verilmiş rapor/görev düşer.
  const [items] = useState<Item[]>(() => {
    const ws = useWorkspace.getState();
    const list: Item[] = [
      ...data.reports
        .filter((r) => !ws.reportPatches[r.id]?.status)
        .map((r) => ({ key: `report:${r.id}`, kind: "report" as const, id: r.id, at: r.createdAt })),
      ...data.tasks
        .filter((t) => (ws.taskStatus[t.id] ?? t.status) === "REVIEW" && !ws.deletedTaskIds.includes(t.id))
        .map((t) => ({ key: `task:${t.id}`, kind: "task" as const, id: t.id, at: t.dueDate ?? t.createdAt })),
      ...data.expenses.map((e) => ({ key: `expense:${e.id}`, kind: "expense" as const, id: e.id, at: e.createdAt })),
      ...data.leaves.map(({ leave: l }) => ({
        key: `leave:${l.id}`,
        kind: "leave" as const,
        id: l.id,
        at: l.createdAt,
      })),
    ];
    return list.sort((a, b) => a.at.localeCompare(b.at));
  });
  const byKey = useMemo(() => new Map(items.map((i) => [i.key, i])), [items]);
  const counts = useMemo(() => {
    const c: Record<DeskKind, number> = { report: 0, task: 0, expense: 0, leave: 0 };
    for (const i of items) c[i.kind]++;
    return c;
  }, [items]);

  const [filter, setFilter] = useState<DeskKind | null>(initialKind && counts[initialKind] ? initialKind : null);
  const [queue, setQueue] = useState<string[]>(() => items.map((i) => i.key));
  const [history, setHistory] = useState<Done[]>([]);
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const handles = useRef<Record<string, CardHandle>>({});

  const inView = useCallback((k: string) => !filter || byKey.get(k)?.kind === filter, [filter, byKey]);
  const visible = queue.filter(inView);
  // Not penceresi açıkken o kart henüz karar verilmemiş sayılır (vazgeçilirse desteye döner)
  const holding = noteFor && inView(noteFor) ? 1 : 0;
  const waitingCount = visible.length + holding;
  const topKey = visible[0];
  const top = topKey ? byKey.get(topKey) : undefined;
  const topRef = useRef(topKey);
  useEffect(() => {
    topRef.current = topKey;
  }, [topKey]);

  const total = filter ? counts[filter] : items.length;
  const finished = total - waitingCount;
  const noteItem = noteFor ? byKey.get(noteFor) : undefined;

  const remove = (key: string) => setQueue((q) => q.filter((k) => k !== key));
  const putBack = (key: string) => setQueue((q) => [key, ...q.filter((k) => k !== key)]);

  /* ─── Kararlar ─── */

  const approveItem = async (it: Item) => {
    if (it.kind === "report") {
      setStatus(it.id, "APPROVED");
      const r = data.reports.find((x) => x.id === it.id);
      toast(`${firstName(userName(r?.userId ?? ""))} onaylandı`);
      return true;
    }
    if (it.kind === "task") {
      const t = data.tasks.find((x) => x.id === it.id);
      moveTask(it.id, "DONE");
      toast(`“${t?.title ?? "Görev"}” tamamlandı 🎉`);
      return true;
    }
    return serverDecide(it, "APPROVED");
  };

  const serverDecide = async (it: Item, decision: "APPROVED" | "REJECTED", text?: string) => {
    if (it.kind === "expense") {
      const e = data.expenses.find((x) => x.id === it.id)!;
      const r = await decideExpense({ id: it.id, decision, note: text }).catch(() => null);
      if (!r || !r.ok) {
        toast(r ? r.error : "Bağlantı koptu, tekrar dene", "info");
        return false;
      }
      audit(
        decision === "APPROVED" ? "expense.approve" : "expense.reject",
        { type: "expense", id: e.id, name: e.merchant },
        [`${userName(e.userId)} · ${formatTRY(e.amount)}`, ...(text ? [`Not: “${text}”`] : [])],
      );
      toast(
        decision === "APPROVED" ? `${firstName(userName(e.userId))} için masraf onaylandı` : "Masraf geri çevrildi",
        decision === "APPROVED" ? "success" : "info",
      );
      return true;
    }
    const d = data.leaves.find((x) => x.leave.id === it.id)!;
    const l = d.leave;
    const r = await decideLeave({ id: it.id, decision, note: text }).catch(() => null);
    if (!r || !r.ok) {
      toast(r ? r.error : "Bağlantı koptu, tekrar dene", "info");
      return false;
    }
    audit(
      decision === "APPROVED" ? "leave.approve" : "leave.reject",
      { type: "leave", id: l.id, name: userName(l.userId) },
      [`${kindOf(l.kind).label} · ${rangeLabel(l)} · ${daysLabel(l.days)}`, ...(text ? [`Not: “${text}”`] : [])],
    );
    toast(
      decision === "APPROVED" ? `${firstName(userName(l.userId))} için izin onaylandı 🌴` : "İzin geri çevrildi",
      decision === "APPROVED" ? "success" : "info",
    );
    return true;
  };

  const decide = useCallback(
    (dir: Dir) => {
      const key = topRef.current;
      const it = key ? byKey.get(key) : undefined;
      if (!key || !it) return;
      if (dir === "up") {
        setQueue((q) => [...q.filter((k) => k !== key), key]);
        setHistory((h) => [...h, { key, dir }]);
        return;
      }
      remove(key);
      if (dir === "left") {
        // Not penceresi açılır; kapatılırsa kart desteye geri döner (karar verilmemiş sayılır)
        setNoteFor(key);
        return;
      }
      const final = it.kind === "expense" || it.kind === "leave";
      setHistory((h) => [...h, { key, dir, final }]);
      void approveItem(it).then((ok) => {
        if (ok) return;
        putBack(key);
        setHistory((h) => h.filter((x) => x.key !== key));
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [byKey],
  );

  const cancelNote = () => {
    if (!noteFor || busy) return;
    putBack(noteFor);
    setNoteFor(null);
    setNote("");
  };

  const sendNote = async (withNote: boolean) => {
    if (!noteFor || !noteItem || busy) return;
    const text = withNote ? note.trim() : "";
    const it = noteItem;
    if (LEFT[it.kind].required && !text) return;
    if (it.kind === "report") {
      setStatus(it.id, "CHANGES_REQUESTED");
      if (text)
        addComment(it.id, {
          id: `c-${Date.now()}`,
          authorId: data.viewer.id,
          body: text,
          createdAt: new Date().toISOString(),
        });
      const r = data.reports.find((x) => x.id === it.id);
      toast(`${firstName(userName(r?.userId ?? ""))} için düzeltme istendi`, "info");
    } else if (it.kind === "task") {
      const t = data.tasks.find((x) => x.id === it.id)!;
      moveTask(it.id, "IN_PROGRESS");
      if (text) {
        const ws = useWorkspace.getState();
        const prev = ws.taskPatches[it.id]?.comments ?? t.comments ?? [];
        updateTask(it.id, {
          comments: [
            ...prev,
            { id: `tc-${Date.now()}`, authorId: data.viewer.id, text, createdAt: new Date().toISOString() },
          ],
        });
      }
      toast(`“${t.title}” geri gönderildi`, "info");
    } else {
      setBusy(true);
      const ok = await serverDecide(it, "REJECTED", text);
      setBusy(false);
      if (!ok) return;
    }
    setHistory((h) => [...h, { key: it.key, dir: "left", final: it.kind === "expense" || it.kind === "leave" }]);
    setNoteFor(null);
    setNote("");
  };

  function flingTop(d: Dir) {
    const k = topRef.current;
    if (k) handles.current[k]?.fling(d);
  }

  const last = history.at(-1);
  const undo = useCallback(() => {
    const l = history.at(-1);
    if (!l || l.final) return;
    const it = byKey.get(l.key);
    setHistory((h) => h.slice(0, -1));
    putBack(l.key);
    if (l.dir === "up" || !it) return;
    if (it.kind === "report") setStatus(it.id, "SUBMITTED");
    if (it.kind === "task") moveTask(it.id, "REVIEW");
  }, [history, byKey, setStatus, moveTask]);

  // Klavye: ← düzelt, → onayla, ↑ sonra, Z/Backspace geri al
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (noteFor || (e.target as HTMLElement).closest("input,textarea")) return;
      if (e.key === "ArrowRight") flingTop("right");
      else if (e.key === "ArrowLeft") flingTop("left");
      else if (e.key === "ArrowUp") {
        e.preventDefault();
        flingTop("up");
      } else if (e.key === "Backspace" || e.key.toLowerCase() === "z") undo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [noteFor, undo]);

  const decided = history.filter((h) => h.dir !== "up" && (!filter || byKey.get(h.key)?.kind === filter));
  const approved = decided.filter((h) => h.dir === "right").length;
  const changes = decided.filter((h) => h.dir === "left").length;
  const kinds = ORDER.filter((k) => counts[k] > 0);
  const remainingOf = (k: DeskKind) => queue.filter((q) => byKey.get(q)?.kind === k).length;

  /* ─── Kart içerikleri ─── */

  const card = (it: Item): Omit<React.ComponentProps<typeof SwipeCard>, "onDecide" | "handle" | "kind"> => {
    if (it.kind === "report") {
      const report = data.reports.find((r) => r.id === it.id)!;
      const projects = data.projects.filter((p) => report.projectIds.includes(p.id));
      return {
        front: (flip) => (
          <>
            <Who
              name={userName(report.userId)}
              kind="report"
              sub={
                <>
                  {userTitle(report.userId)} · {relativeTime(report.createdAt, data.now)}
                </>
              }
            />
            {projects.length > 0 && (
              <div className="flex flex-wrap gap-1.5 px-5">
                {projects.map((p) => (
                  <span
                    key={p.id}
                    className="flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium"
                  >
                    <ColorDot color={p.color} custom={p.customColor} /> {p.name}
                  </span>
                ))}
              </div>
            )}
            <p className="line-clamp-[6] px-5 pt-3 text-[15px] leading-relaxed">{report.content}</p>
            <div className="min-h-0 flex-1" />
            {report.attachments.length > 0 && (
              <div className="grid grid-cols-2 gap-2 px-5 pt-3">
                {report.attachments.slice(0, 2).map((a) => (
                  <AttachmentPreview key={a.id} a={a} className="h-28 rounded-xl" />
                ))}
              </div>
            )}
            <div className="flex items-center gap-3 p-5 pt-4 text-xs text-muted-foreground">
              {report.attachments.length > 0 && (
                <span className="flex items-center gap-1">
                  <Paperclip className="size-3.5" /> {report.attachments.length}
                </span>
              )}
              <span className="flex items-center gap-1">
                <MessageCircle className="size-3.5" /> {report.comments.length}
              </span>
              <span className="flex-1" />
              <DetailButton onClick={flip} />
            </div>
          </>
        ),
        back: (
          <>
            <p className="text-sm leading-relaxed">{report.content}</p>
            {report.attachments.map((a) => (
              <AttachmentPreview key={a.id} a={a} className="h-40 rounded-xl" />
            ))}
            <div>
              <p className="mb-2 text-xs font-medium text-muted-foreground">Yorumlar</p>
              {report.comments.length ? (
                report.comments.map((c) => (
                  <div key={c.id} className="mb-2 flex gap-2">
                    <Avatar name={userName(c.authorId)} size="xs" />
                    <p className="rounded-xl bg-muted px-3 py-2 text-sm">{c.body}</p>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">Yorum yok.</p>
              )}
            </div>
          </>
        ),
      };
    }

    if (it.kind === "task") {
      const t = data.tasks.find((x) => x.id === it.id)!;
      const project = data.projects.find((p) => p.id === t.projectId);
      const list = t.checklist ?? [];
      const doneItems = list.filter((c) => c.done).length;
      const others = (t.assigneeIds ?? []).filter((id) => id !== t.assigneeId);
      return {
        front: (flip) => (
          <>
            <Who
              name={userName(t.assigneeId)}
              kind="task"
              sub={others.length ? `${userTitle(t.assigneeId)} · +${others.length} kişi` : userTitle(t.assigneeId)}
            />
            {project && (
              <div className="flex px-5">
                <span className="flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium">
                  <ColorDot color={project.color} custom={project.customColor} /> {project.name}
                </span>
              </div>
            )}
            <p className="px-5 pt-4 font-display text-2xl leading-snug font-semibold tracking-tight text-balance">
              {t.title}
            </p>
            {t.description && (
              <p className="line-clamp-4 px-5 pt-2 text-[15px] leading-relaxed text-muted-foreground">
                {t.description}
              </p>
            )}
            <div className="min-h-0 flex-1" />
            {list.length > 0 && (
              <div className="px-5">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Kontrol listesi</span>
                  <span className="tabular-nums">
                    {doneItems}/{list.length}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn("h-full rounded-full", doneItems === list.length ? "bg-success" : "bg-primary")}
                    style={{ width: `${((doneItems / list.length) * 100).toFixed(3)}%` }}
                  />
                </div>
              </div>
            )}
            <div className="flex items-center gap-3 p-5 pt-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <MessageCircle className="size-3.5" /> {t.comments?.length ?? 0}
              </span>
              {(t.files?.length ?? 0) > 0 && (
                <span className="flex items-center gap-1">
                  <Paperclip className="size-3.5" /> {t.files!.length}
                </span>
              )}
              {t.dueDate && (
                <span suppressHydrationWarning>
                  Teslim {new Date(t.dueDate).toLocaleDateString("tr-TR", { day: "numeric", month: "long" })}
                </span>
              )}
              <span className="flex-1" />
              <DetailButton onClick={flip} />
            </div>
          </>
        ),
        back: (
          <>
            <p className="font-medium">{t.title}</p>
            {t.description && <p className="text-sm leading-relaxed text-muted-foreground">{t.description}</p>}
            {list.length > 0 && (
              <ul className="space-y-1.5">
                {list.map((c) => (
                  <li key={c.id} className="flex items-start gap-2 text-sm">
                    <span
                      className={cn(
                        "mt-0.5 grid size-4 shrink-0 place-items-center rounded border",
                        c.done ? "text-success-foreground border-success bg-success" : "border-border",
                      )}
                    >
                      {c.done && <Check className="size-3" strokeWidth={3} />}
                    </span>
                    <span className={cn(c.done && "text-muted-foreground line-through")}>{c.text}</span>
                  </li>
                ))}
              </ul>
            )}
            <div>
              <p className="mb-2 text-xs font-medium text-muted-foreground">Yorumlar</p>
              {t.comments?.length ? (
                t.comments.map((c) => (
                  <div key={c.id} className="mb-2 flex gap-2">
                    <Avatar name={userName(c.authorId)} size="xs" />
                    <p className="rounded-xl bg-muted px-3 py-2 text-sm">{c.text}</p>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">Yorum yok.</p>
              )}
            </div>
          </>
        ),
      };
    }

    if (it.kind === "expense") {
      const e = data.expenses.find((x) => x.id === it.id)!;
      const cat = data.categories.find((c) => c.id === e.category);
      return {
        faceClass:
          "border-[color-mix(in_oklab,var(--thermal-ink)_14%,transparent)] bg-[var(--thermal)] text-[var(--thermal-ink)]",
        front: (flip) => (
          <>
            <Who
              name={userName(e.userId)}
              kind="expense"
              sub={<>Cebinden ödedi · {relativeTime(e.createdAt, data.now)}</>}
            />
            <div className="mx-5 border-t border-dashed border-[color-mix(in_oklab,var(--thermal-ink)_30%,transparent)]" />
            <div className="space-y-1 px-5 pt-3 font-mono text-[13px]">
              <p className="truncate font-sans text-lg font-semibold">{e.merchant}</p>
              <p className="flex justify-between gap-3">
                <span className="opacity-60">Tarih</span>
                <span suppressHydrationWarning>
                  {new Date(`${e.date}T12:00:00`).toLocaleDateString("tr-TR", {
                    day: "numeric",
                    month: "long",
                    weekday: "short",
                  })}
                </span>
              </p>
              <p className="flex justify-between gap-3">
                <span className="opacity-60">Kategori</span>
                <span className="font-sans">{cat ? `${cat.emoji} ${cat.label}` : e.category}</span>
              </p>
              {e.note && <p className="line-clamp-2 pt-1 font-sans text-sm opacity-80">“{e.note}”</p>}
            </div>
            <div className="min-h-0 flex-1" />
            {e.receipt ? (
              <div className="px-5 pt-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/harcamalar/fis/${e.id}`}
                  alt="Fiş"
                  draggable={false}
                  className="h-28 w-full rounded-xl object-cover object-top"
                />
              </div>
            ) : (
              <p className="mx-5 mt-3 rounded-xl border border-dashed border-warning/60 px-3 py-2 text-center text-xs text-warning">
                Fiş eklenmemiş
              </p>
            )}
            <div className="mx-5 mt-3 border-t border-dashed border-[color-mix(in_oklab,var(--thermal-ink)_30%,transparent)]" />
            <div className="flex items-center gap-3 p-5 pt-3">
              <span className="font-mono text-xs font-semibold">TOPLAM</span>
              <span className="flex-1" />
              <Money kurus={e.amount} thermal className="font-mono text-2xl font-semibold" />
            </div>
            <div className="-mt-3 flex justify-end px-5 pb-4 text-xs">
              {e.receipt && <DetailButton onClick={flip} />}
            </div>
          </>
        ),
        back: e.receipt ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/harcamalar/fis/${e.id}`} alt="Fiş" className="w-full rounded-xl" />
        ) : (
          <p className="text-sm text-muted-foreground">Fiş yok.</p>
        ),
      };
    }

    // İzin dilekçesi
    const d = data.leaves.find((x) => x.leave.id === it.id)!;
    const l = d.leave;
    const k = kindOf(l.kind);
    // Bu dilekçe dışındaki bekleyenler düşülmüş kumbara → bu dilekçe onaylanırsa kalan
    const before = d.piggy ? d.piggy.left - Math.max(0, d.piggy.pending - l.days) : null;
    return {
      faceClass: "border-[var(--paper-edge)]",
      // Çizgiler kişi satırının altından başlasın: metin satırları çizgilere otursun
      faceStyle: { ...PAPER_BG, backgroundPosition: "0 0, 0 5rem" },
      front: () => (
        <>
          <Who
            name={userName(l.userId)}
            kind="leave"
            sub={
              <>
                {userTitle(l.userId)} · {relativeTime(l.createdAt, data.now)}
              </>
            }
          />
          <div className="space-y-0 pr-5 pl-12">
            <p className="flex h-7 items-center gap-1.5 text-[13px] font-medium">
              <span aria-hidden>{k.emoji}</span> {k.label} · {daysLabel(l.days)}
            </p>
            <p className="leading-7">Sayın {data.viewer.name},</p>
            <p className="leading-7 text-pretty">{petitionText(l)}</p>
            {l.note && <p className="line-clamp-3 leading-7 opacity-80">{l.note}</p>}
          </div>
          <div className="min-h-0 flex-1" />
          <div className="pr-5 pb-4 pl-12 text-[13px] leading-7">
            {before !== null && (
              <p>
                <span className="opacity-60">Kumbarası: </span>
                {String(before).replace(".", ",")} gün →{" "}
                <span className={cn("font-medium", before - l.days < 0 && "text-warning")}>
                  {String(before - l.days).replace(".", ",")} gün kalır
                </span>
              </p>
            )}
            <p>
              <span className="opacity-60">O günlerde: </span>
              {d.alsoAway.length
                ? `${d.alsoAway.map((id) => firstName(userName(id))).join(", ")} de izinde`
                : "başka kimse izinde değil"}
            </p>
          </div>
        </>
      ),
      back: null,
    };
  };

  return (
    <div className="mx-auto flex max-w-md flex-col">
      {/* Başlık */}
      <div className="text-center">
        <p className="text-sm text-muted-foreground">
          {waitingCount
            ? `${waitingCount} ${filter ? KIND[filter].plural : "iş"} seni bekliyor`
            : filter
              ? `Bekleyen ${KIND[filter].plural} yok`
              : "Bekleyen bir şey yok"}
        </p>
        {kinds.length > 1 && (
          <div className="-mx-4 mt-3 scrollbar-none overflow-x-auto px-4 py-0.5">
            <div className="mx-auto flex w-max gap-1.5" role="group" aria-label="Türe göre süz">
              {[null, ...kinds].map((k) => {
                const on = filter === k;
                const n =
                  (k ? remainingOf(k) : queue.length) + (noteFor && (!k || byKey.get(noteFor)?.kind === k) ? 1 : 0);
                const Icon = k ? KIND[k].icon : null;
                return (
                  <button
                    key={k ?? "all"}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setFilter(k)}
                    className={cn(
                      "flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition-colors",
                      on
                        ? "shadow-soft border-border bg-card text-foreground"
                        : "border-transparent text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {Icon && <Icon className="size-3.5" />}
                    {k ? KIND[k].label.replace(" dilekçesi", "").replace(" teslimi", "") : "Hepsi"}
                    <span className="text-xs tabular-nums opacity-70">{n}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
        <div className="mx-auto mt-3 flex max-w-[14rem] gap-1">
          {Array.from({ length: Math.min(total, 24) }, (_, i) => (
            <motion.span
              key={i}
              className="h-1 flex-1 rounded-full"
              animate={{
                backgroundColor:
                  i < Math.round((finished / Math.max(total, 1)) * Math.min(total, 24))
                    ? "var(--primary)"
                    : "var(--muted)",
              }}
            />
          ))}
        </div>
      </div>

      {/* Deste */}
      <div className="relative mt-5 h-[min(46dvh,28rem)] [perspective:1400px] lg:h-[min(62dvh,33rem)]">
        {visible.slice(1, 3).map((k, i) => (
          <motion.div
            key={k}
            className="absolute inset-0 rounded-[1.75rem] border border-border bg-card"
            animate={{ scale: 1 - (i + 1) * 0.05, y: (i + 1) * 16, opacity: 1 - (i + 1) * 0.25 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            style={{ zIndex: -i - 1 }}
          />
        ))}
        <AnimatePresence>
          {top ? (
            <SwipeCard
              key={`${top.key}-${history.length}`}
              kind={top.kind}
              handle={(h: CardHandle | null) => {
                if (h) handles.current[top.key] = h;
              }}
              onDecide={decide}
              {...card(top)}
            />
          ) : noteFor ? null : (
            <motion.div
              key="done"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 260, damping: 20 }}
              className="absolute inset-0 flex flex-col items-center justify-center rounded-[1.75rem] border border-dashed border-border p-8 text-center"
            >
              {decided.length > 0 && <Confetti seed={history.length} count={36} />}
              <span className="grid size-20 place-items-center rounded-full bg-success/15 text-4xl">🎉</span>
              <p className="mt-5 font-display text-2xl font-semibold tracking-tight">Hepsi bitti!</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {decided.length
                  ? `${approved} onay · ${changes} ${filter === "expense" || filter === "leave" ? "geri çevirme" : "düzeltme"}`
                  : "Şimdilik masanda bekleyen bir şey yok."}
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                {filter && queue.length > 0 && (
                  <Button variant="outline" onClick={() => setFilter(null)}>
                    Kalanlara bak ({queue.length})
                  </Button>
                )}
                <Link href={filter ? KIND[filter].back.href : "/panel"}>
                  <Button variant="outline">{filter ? KIND[filter].back.label : "Genel bakışa dön"}</Button>
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Düğmeler */}
      <div className="mt-7 flex items-center justify-center gap-4 lg:mt-9">
        <ActionButton
          label={top ? LEFT[top.kind].title : "Düzeltme iste"}
          icon={X}
          big
          tone="text-destructive hover:bg-destructive/10"
          disabled={!top}
          onClick={() => flingTop("left")}
        />
        <ActionButton
          label="Geri al"
          icon={RotateCcw}
          tone="text-muted-foreground hover:bg-muted"
          disabled={!last || !!last.final}
          title={last?.final ? "Harcama ve izin kararları kişiye bildirildi; geri alınamaz" : "Geri al"}
          onClick={undo}
        />
        <ActionButton
          label="Sonra bak"
          icon={ArrowUp}
          tone="text-info hover:bg-info/10"
          disabled={!top}
          onClick={() => flingTop("up")}
        />
        <ActionButton
          label="Onayla"
          icon={Check}
          big
          tone="text-success hover:bg-success/10"
          disabled={!top}
          onClick={() => flingTop("right")}
        />
      </div>
      <p className="mt-4 hidden text-center text-xs text-muted-foreground lg:block">
        Klavye: ← {top ? LEFT[top.kind].stamp.toLocaleLowerCase("tr") : "düzelt"} · → onayla · ↑ sonra · Z geri al
      </p>

      {/* Sola kaydırınca: not (rapor/görevde isteğe bağlı, harcama/izinde zorunlu). Kapatmak = vazgeç. */}
      <Sheet open={!!noteItem} onClose={cancelNote} title={noteItem ? LEFT[noteItem.kind].title : ""}>
        {noteItem && (
          <div className="space-y-4 px-5 pb-6">
            <p className="text-sm text-muted-foreground">
              {(() => {
                const who =
                  noteItem.kind === "report"
                    ? userName(data.reports.find((r) => r.id === noteItem.id)?.userId ?? "")
                    : noteItem.kind === "task"
                      ? userName(data.tasks.find((t) => t.id === noteItem.id)?.assigneeId ?? "")
                      : noteItem.kind === "expense"
                        ? userName(data.expenses.find((e) => e.id === noteItem.id)?.userId ?? "")
                        : userName(data.leaves.find((x) => x.leave.id === noteItem.id)?.leave.userId ?? "");
                return LEFT[noteItem.kind].required
                  ? `${firstName(who)} neden geri çevrildiğini görecek. Kısa bir not yaz.`
                  : `${firstName(who)} için bir not bırakmak ister misin? (İsteğe bağlı)`;
              })()}
            </p>
            <div className="flex flex-wrap gap-2">
              {LEFT[noteItem.kind].quick.map((q) => (
                <button
                  key={q}
                  onClick={() => setNote(q)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-xs transition-colors",
                    note === q ? "border-primary bg-primary/10" : "border-border hover:bg-muted",
                  )}
                >
                  {q}
                </button>
              ))}
            </div>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              maxLength={300}
              placeholder="Notun…"
              className="w-full resize-none rounded-xl border border-input bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
            />
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="ghost" onClick={cancelNote} disabled={busy}>
                Vazgeç
              </Button>
              {!LEFT[noteItem.kind].required && (
                <Button variant="outline" onClick={() => sendNote(false)} disabled={busy}>
                  Notsuz gönder
                </Button>
              )}
              <Button onClick={() => sendNote(true)} disabled={!note.trim() || busy}>
                {LEFT[noteItem.kind].send}
              </Button>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}
