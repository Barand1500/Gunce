"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, Heart, MessageCircle, RotateCcw, Send } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Badge, ColorDot } from "@/components/ui/badge";
import { Sheet } from "@/components/ui/sheet";
import { formatBytes, formatTime, relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Attachment, Project, User } from "@/server/types";
import { useWorkspace, type MergedReport } from "@/stores/workspace";
import { ease } from "@/theme/motion";
import { AttachmentPreview } from "./attachment-preview";

const STATUS = {
  SUBMITTED: { label: "Onay bekliyor", tone: "primary" },
  APPROVED: { label: "Onaylandı", tone: "success" },
  CHANGES_REQUESTED: { label: "Düzeltme istendi", tone: "warning" },
} as const;

export function ReportCard({
  report: r,
  users,
  projects,
  viewer,
  now,
  index = 0,
}: {
  report: MergedReport;
  users: User[];
  projects: Project[];
  viewer: User;
  now: string;
  index?: number;
}) {
  const author = users.find((u) => u.id === r.userId)!;
  const { setReportStatus, toggleReaction, addComment, toast } = useWorkspace();
  const [showComments, setShowComments] = useState(r.comments.length > 0 && r.status !== "APPROVED");
  const [comment, setComment] = useState("");
  const [lightbox, setLightbox] = useState<Attachment | null>(null);
  const canReview = viewer.role !== "EMPLOYEE" && viewer.id !== r.userId;
  const linked = projects.filter((p) => r.projectIds.includes(p.id));

  const sendComment = () => {
    if (!comment.trim()) return;
    addComment(r.id, {
      id: crypto.randomUUID(),
      authorId: viewer.id,
      body: comment.trim(),
      createdAt: new Date().toISOString(),
    });
    setComment("");
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index, 6) * 0.05, duration: 0.5, ease: ease.out }}
      className="shadow-soft rounded-2xl border border-border bg-card"
    >
      <div className="p-4 sm:p-5">
        {/* Başlık */}
        <div className="flex items-start gap-3">
          <Avatar name={author.name} size="md" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2">
              <p className="font-medium">{author.name}</p>
              <span className="text-xs text-muted-foreground">{author.title}</span>
            </div>
            <p className="text-xs text-muted-foreground" suppressHydrationWarning>
              {formatTime(r.createdAt)} · {relativeTime(r.createdAt, now)}
            </p>
          </div>
          <AnimatePresence mode="popLayout" initial={false}>
            {/* Başkasının raporunda onay durumu çalışana gösterilmez (sunucu da gizler) */}
            {!r.statusHidden && (
              <motion.span
                key={r.status}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={{ type: "spring", stiffness: 500, damping: 25 }}
              >
                <Badge tone={STATUS[r.status].tone}>
                  {r.status === "APPROVED" && <Check />}
                  {r.status === "CHANGES_REQUESTED" && <RotateCcw />}
                  {STATUS[r.status].label}
                </Badge>
              </motion.span>
            )}
          </AnimatePresence>
        </div>

        {/* İçerik */}
        <p className="mt-3.5 text-[0.95rem] leading-relaxed whitespace-pre-line">{r.content}</p>

        {linked.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {linked.map((p) => (
              <Link
                key={p.id}
                href={`/projeler/${p.id}`}
                className="flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                <ColorDot color={p.color} custom={p.customColor} />
                {p.name}
              </Link>
            ))}
          </div>
        )}

        {/* Ekler */}
        {r.attachments.length > 0 && (
          <div
            className={cn(
              "mt-4 grid gap-2",
              r.attachments.length === 1 ? "grid-cols-1 sm:max-w-md" : "grid-cols-2 sm:max-w-xl",
            )}
          >
            {r.attachments.map((a) => (
              <button
                key={a.id}
                onClick={() => setLightbox(a)}
                className="group relative aspect-video overflow-hidden rounded-xl border border-border"
              >
                <div className="size-full transition-transform duration-500 group-hover:scale-[1.04]">
                  <AttachmentPreview a={a} />
                </div>
                <span className="absolute right-2 bottom-2 rounded-md bg-black/55 px-1.5 py-0.5 font-mono text-[10px] text-white backdrop-blur">
                  {formatBytes(a.size)}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Eylemler */}
        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={() => toggleReaction(r.id)}
            className={cn(
              "flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors",
              r.reacted ? "bg-primary/12 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <motion.span
              key={String(r.reacted)}
              initial={{ scale: r.reacted ? 0.4 : 1 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 500, damping: 12 }}
            >
              <Heart className={cn("size-4", r.reacted && "fill-current")} />
            </motion.span>
            {r.reactions > 0 && <span className="font-mono text-xs tabular-nums">{r.reactions}</span>}
          </motion.button>
          <button
            onClick={() => setShowComments((v) => !v)}
            className="flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <MessageCircle className="size-4" />
            {r.comments.length > 0 && <span className="font-mono text-xs tabular-nums">{r.comments.length}</span>}
          </button>

          {canReview && r.status === "SUBMITTED" && (
            <div className="ml-auto flex gap-2">
              <button
                onClick={() => {
                  setReportStatus(r.id, "CHANGES_REQUESTED");
                  setShowComments(true);
                  toast(`${author.name.split(" ")[0]} için düzeltme istendi`, "info");
                }}
                className="flex h-9 items-center gap-1.5 rounded-full border border-border px-3.5 text-sm font-medium text-muted-foreground transition-colors hover:border-warning hover:text-warning"
              >
                <RotateCcw className="size-3.5" />
                <span className="hidden sm:inline">Düzeltme iste</span>
              </button>
              <motion.button
                whileTap={{ scale: 0.95 }}
                onClick={() => {
                  setReportStatus(r.id, "APPROVED");
                  toast("Rapor onaylandı");
                }}
                className="flex h-9 items-center gap-1.5 rounded-full bg-success px-4 text-sm font-medium text-white shadow-[0_6px_16px_-6px_var(--success)] transition-transform"
              >
                <Check className="size-4" />
                Onayla
              </motion.button>
            </div>
          )}
        </div>
      </div>

      {/* Yorumlar */}
      <AnimatePresence initial={false}>
        {showComments && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: ease.out }}
            className="overflow-hidden"
          >
            <div className="space-y-3 border-t border-border bg-muted/30 px-4 py-4 sm:px-5">
              {r.comments.map((c) => {
                const u = users.find((x) => x.id === c.authorId)!;
                return (
                  <motion.div
                    key={c.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex gap-2.5"
                  >
                    <Avatar name={u.name} size="xs" className="mt-0.5" />
                    <div className="shadow-soft rounded-2xl rounded-tl-sm bg-card px-3.5 py-2 text-sm">
                      <p className="text-xs font-medium">{u.name}</p>
                      <p className="mt-0.5">{c.body}</p>
                    </div>
                  </motion.div>
                );
              })}
              <div className="flex items-center gap-2">
                <Avatar name={viewer.name} size="xs" />
                <div className="flex h-10 flex-1 items-center rounded-full border border-input bg-card pr-1 pl-4 focus-within:border-primary">
                  <input
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && sendComment()}
                    placeholder="Yorum yaz…"
                    className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                  />
                  <button
                    onClick={sendComment}
                    disabled={!comment.trim()}
                    aria-label="Gönder"
                    className="grid size-8 place-items-center rounded-full bg-primary text-primary-foreground transition-opacity disabled:opacity-30"
                  >
                    <Send className="size-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <Sheet open={!!lightbox} onClose={() => setLightbox(null)} title={lightbox?.name} className="lg:max-w-4xl">
        {lightbox && (
          <div className="px-5 pb-5">
            <div className="aspect-video overflow-hidden rounded-xl border border-border">
              {lightbox.url && lightbox.kind === "VIDEO" ? (
                <video src={lightbox.url} controls autoPlay className="size-full bg-black object-contain" />
              ) : (
                <AttachmentPreview a={lightbox} />
              )}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              {author.name} · {formatBytes(lightbox.size)}
            </p>
          </div>
        )}
      </Sheet>
    </motion.article>
  );
}
