"use client";

import { animate, AnimatePresence, motion, useMotionValue, useTransform } from "motion/react";
import { ArrowUp, Check, Info, MessageCircle, Paperclip, RotateCcw, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Confetti } from "@/components/motion/confetti";
import { Avatar } from "@/components/ui/avatar";
import { ColorDot } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { AttachmentPreview } from "@/features/reports/components/attachment-preview";
import { firstName, relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ReviewData } from "@/server/repo";
import type { DailyReport } from "@/server/types";
import { useWorkspace } from "@/stores/workspace";

type Dir = "right" | "left" | "up";
type CardHandle = { fling: (d: Dir) => void };

const THRESHOLD = 110;
const QUICK_NOTES = ["Ekran görüntüsü ekler misin?", "Biraz daha detaylı yazar mısın?", "Hangi projede çalıştın?", "Yarın konuşalım"];

/** Kaydırılabilir rapor kartı. Sağ = onay, sol = düzeltme, yukarı = sonra. */
function SwipeCard({
  report,
  data,
  onDecide,
  handle,
}: {
  report: DailyReport;
  data: ReviewData;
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
  const author = data.users.find((u) => u.id === report.userId)!;
  const projects = data.projects.filter((p) => report.projectIds.includes(p.id));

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
        <div className="absolute inset-0 flex flex-col overflow-hidden rounded-[1.75rem] border border-border bg-card shadow-[0_30px_60px_-24px_rgb(var(--shadow-color)/0.45)] [backface-visibility:hidden]">
          <div className="flex items-center gap-3 p-5 pb-3">
            <Avatar name={author.name} size="lg" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-lg font-semibold tracking-tight">{author.name}</p>
              <p className="truncate text-xs text-muted-foreground">
                {author.title} · <span suppressHydrationWarning>{relativeTime(report.createdAt, data.now)}</span>
              </p>
            </div>
          </div>
          {projects.length > 0 && (
            <div className="flex flex-wrap gap-1.5 px-5">
              {projects.map((p) => (
                <span key={p.id} className="flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium">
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
            <button onPointerDown={(e) => e.stopPropagation()} onClick={() => setFlipped(true)} className="flex items-center gap-1 font-medium text-primary">
              <Info className="size-3.5" /> Detay
            </button>
          </div>

          {/* Damgalar — kartın ortasında, içeriği kapatmadan okunur */}
          <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center">
            {(
              [
                { o: approve, label: "ONAYLA", cls: "-rotate-12 border-success text-success" },
                { o: reject, label: "DÜZELT", cls: "rotate-12 border-destructive text-destructive" },
                { o: later, label: "SONRA", cls: "-rotate-3 border-info text-info" },
              ] as const
            ).map((st) => (
              <motion.span
                key={st.label}
                style={{ opacity: st.o, scale: st.o }}
                className={cn(
                  "col-start-1 row-start-1 rounded-2xl border-4 bg-card/90 px-5 py-1.5 font-display text-4xl font-bold tracking-[0.12em] shadow-soft backdrop-blur-sm",
                  st.cls,
                )}
              >
                {st.label}
              </motion.span>
            ))}
          </div>
          <motion.div style={{ opacity: approve }} className="pointer-events-none absolute inset-0 bg-success/8" />
          <motion.div style={{ opacity: reject }} className="pointer-events-none absolute inset-0 bg-destructive/8" />
        </div>

        {/* Arka yüz */}
        <div className="absolute inset-0 flex flex-col overflow-hidden rounded-[1.75rem] border border-border bg-card shadow-soft [backface-visibility:hidden] [transform:rotateY(180deg)]">
          <div className="flex items-center justify-between p-5 pb-2">
            <p className="font-display text-lg font-semibold">Detay</p>
            <button onClick={() => setFlipped(false)} className="text-sm font-medium text-primary">
              Karta dön
            </button>
          </div>
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 pb-5">
            <p className="text-sm leading-relaxed">{report.content}</p>
            {report.attachments.map((a) => (
              <AttachmentPreview key={a.id} a={a} className="h-40 rounded-xl" />
            ))}
            <div>
              <p className="mb-2 text-xs font-medium text-muted-foreground">Yorumlar</p>
              {report.comments.length ? (
                report.comments.map((c) => {
                  const u = data.users.find((x) => x.id === c.authorId);
                  return (
                    <div key={c.id} className="mb-2 flex gap-2">
                      <Avatar name={u?.name ?? ""} size="xs" />
                      <p className="rounded-xl bg-muted px-3 py-2 text-sm">{c.body}</p>
                    </div>
                  );
                })
              ) : (
                <p className="text-sm text-muted-foreground">Yorum yok.</p>
              )}
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

type Done = { id: string; dir: Dir };

function ActionButton({ label, icon: Icon, big, tone, disabled, onClick }: { label: string; icon: typeof X; big?: boolean; tone: string; disabled?: boolean; onClick: () => void }) {
  return (
    <motion.button
      whileTap={{ scale: 0.85 }}
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={cn("grid place-items-center rounded-full border border-border bg-card shadow-soft transition-colors disabled:opacity-35", big ? "size-16" : "size-12", tone)}
    >
      <Icon className={big ? "size-7" : "size-5"} strokeWidth={2.4} />
    </motion.button>
  );
}

export function ReviewView({ data }: { data: ReviewData }) {
  const setStatus = useWorkspace((s) => s.setReportStatus);
  const addComment = useWorkspace((s) => s.addComment);
  const toast = useWorkspace((s) => s.toast);
  const [queue, setQueue] = useState<string[]>(() => {
    const patches = useWorkspace.getState().reportPatches;
    return data.reports.filter((r) => !patches[r.id]?.status).map((r) => r.id);
  });
  const [history, setHistory] = useState<Done[]>([]);
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const [note, setNote] = useState("");
  // Kart tutamaçları kimliğe göre: çıkan kartın temizliği yeni kartınkini silmesin
  const handles = useRef<Record<string, CardHandle>>({});
  const queueRef = useRef(queue);
  useEffect(() => {
    queueRef.current = queue;
  }, [queue]);
  const total = data.reports.length;
  const top = data.reports.find((r) => r.id === queue[0]);
  const authorOf = (id: string) => data.users.find((u) => u.id === data.reports.find((r) => r.id === id)?.userId);

  const decide = useCallback(
    (dir: Dir) => {
      const id = queue[0];
      if (!id) return;
      if (dir === "up") {
        setQueue((q) => [...q.slice(1), id]);
      } else {
        setQueue((q) => q.slice(1));
        if (dir === "right") {
          setStatus(id, "APPROVED");
          toast(`${firstName(authorOf(id)?.name ?? "")} onaylandı`);
        } else {
          setNoteFor(id);
        }
      }
      setHistory((h) => [...h, { id, dir }]);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [queue, setStatus, toast],
  );

  const sendChanges = (withNote: boolean) => {
    if (!noteFor) return;
    setStatus(noteFor, "CHANGES_REQUESTED");
    if (withNote && note.trim()) {
      addComment(noteFor, { id: `c-${Date.now()}`, authorId: data.viewer.id, body: note.trim(), createdAt: new Date().toISOString() });
    }
    toast(`${firstName(authorOf(noteFor)?.name ?? "")} için düzeltme istendi`, "info");
    setNoteFor(null);
    setNote("");
  };

  function flingTop(d: Dir) {
    handles.current[queueRef.current[0]]?.fling(d);
  }

  const undo = useCallback(() => {
    const last = history.at(-1);
    if (!last) return;
    setHistory((h) => h.slice(0, -1));
    setQueue((q) => [last.id, ...q.filter((x) => x !== last.id)]);
    if (last.dir !== "up") setStatus(last.id, "SUBMITTED");
  }, [history, setStatus]);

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


  const approved = history.filter((h) => h.dir === "right").length;
  const changes = history.filter((h) => h.dir === "left").length;
  const finished = total - queue.length;

  return (
    <div className="mx-auto flex max-w-md flex-col">
      {/* Başlık */}
      <div className="text-center">
        <p className="text-sm text-muted-foreground">
          {queue.length ? `${queue.length} rapor seni bekliyor` : "Bekleyen rapor yok"}
        </p>
        <div className="mx-auto mt-3 flex max-w-[14rem] gap-1">
          {Array.from({ length: total }, (_, i) => (
            <motion.span
              key={i}
              className="h-1 flex-1 rounded-full"
              animate={{ backgroundColor: i < finished ? "var(--primary)" : "var(--muted)" }}
            />
          ))}
        </div>
      </div>

      {/* Deste */}
      <div className="relative mt-5 h-[min(50dvh,30rem)] [perspective:1400px] lg:h-[min(60dvh,32rem)]">
        {queue.slice(1, 3).map((id, i) => (
          <motion.div
            key={id}
            className="absolute inset-0 rounded-[1.75rem] border border-border bg-card"
            animate={{ scale: 1 - (i + 1) * 0.05, y: (i + 1) * 16, opacity: 1 - (i + 1) * 0.25 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            style={{ zIndex: -i - 1 }}
          />
        ))}
        <AnimatePresence>
          {top ? (
            <SwipeCard key={`${top.id}-${history.length}`} handle={(h: CardHandle | null) => {
                if (h) handles.current[top.id] = h;
              }} report={top} data={data} onDecide={decide} />
          ) : (
            <motion.div
              key="done"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 260, damping: 20 }}
              className="absolute inset-0 flex flex-col items-center justify-center rounded-[1.75rem] border border-dashed border-border p-8 text-center"
            >
              {history.length > 0 && <Confetti seed={history.length} count={36} />}
              <span className="grid size-20 place-items-center rounded-full bg-success/15 text-4xl">🎉</span>
              <p className="mt-5 font-display text-2xl font-semibold tracking-tight">Hepsi bitti!</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {history.length ? `${approved} onay · ${changes} düzeltme` : "Şimdilik onay bekleyen rapor yok."}
              </p>
              <Link href="/akis" className="mt-6">
                <Button variant="outline">Akışa dön</Button>
              </Link>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Butonlar */}
      <div className="mt-9 flex items-center justify-center gap-4">
        <ActionButton label="Düzeltme iste" icon={X} big tone="text-destructive hover:bg-destructive/10" disabled={!top} onClick={() => flingTop("left")} />
        <ActionButton label="Geri al" icon={RotateCcw} tone="text-muted-foreground hover:bg-muted" disabled={!history.length} onClick={undo} />
        <ActionButton label="Sonra bak" icon={ArrowUp} tone="text-info hover:bg-info/10" disabled={!top} onClick={() => flingTop("up")} />
        <ActionButton label="Onayla" icon={Check} big tone="text-success hover:bg-success/10" disabled={!top} onClick={() => flingTop("right")} />
      </div>
      <p className="mt-4 hidden text-center text-xs text-muted-foreground lg:block">
        Klavye: ← düzelt · → onayla · ↑ sonra · Z geri al
      </p>

      {/* Düzeltme notu (isteğe bağlı) */}
      <Sheet open={!!noteFor} onClose={() => sendChanges(false)} title="Düzeltme iste">
        <div className="space-y-4 px-5 pb-6">
          <p className="text-sm text-muted-foreground">
            {firstName(noteFor ? (authorOf(noteFor)?.name ?? "") : "")} için bir not bırakmak ister misin? (İsteğe bağlı)
          </p>
          <div className="flex flex-wrap gap-2">
            {QUICK_NOTES.map((q) => (
              <button
                key={q}
                onClick={() => setNote(q)}
                className={cn("rounded-full border px-3 py-1.5 text-xs transition-colors", note === q ? "border-primary bg-primary/10" : "border-border hover:bg-muted")}
              >
                {q}
              </button>
            ))}
          </div>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            placeholder="Notun…"
            className="w-full resize-none rounded-xl border border-input bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => sendChanges(false)}>
              Notsuz gönder
            </Button>
            <Button onClick={() => sendChanges(true)} disabled={!note.trim()}>
              Gönder
            </Button>
          </div>
        </div>
      </Sheet>
    </div>
  );
}
