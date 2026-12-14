"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, Heart, MessageCircle, RotateCcw, Send } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { ColorDot } from "@/components/ui/badge";
import { Sheet } from "@/components/ui/sheet";
import { formatBytes, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Attachment, Project, User } from "@/server/types";
import { useWorkspace, type MergedReport } from "@/stores/workspace";
import { ease } from "@/theme/motion";
import { AttachmentPreview } from "./attachment-preview";
import { splitArticle } from "./gazette";

/** Onaylı / düzeltme raporlar köşede mürekkep damgası taşır; bekleyen küçük bir not. */
function Stamp({ status }: { status: MergedReport["status"] }) {
  if (status === "SUBMITTED") {
    return (
      <span className="font-mono text-[10px] font-semibold tracking-[0.18em] text-primary uppercase">
        Onay bekliyor
      </span>
    );
  }
  const ok = status === "APPROVED";
  return (
    <motion.span
      key={status}
      initial={{ scale: 1.6, opacity: 0, rotate: -14 }}
      animate={{ scale: 1, opacity: 1, rotate: -8 }}
      transition={{ type: "spring", stiffness: 420, damping: 18 }}
      className={cn(
        "inline-flex items-center gap-1 rounded-[3px] border-[1.5px] px-1.5 py-0.5 font-mono text-[9.5px] font-bold tracking-[0.16em] uppercase mix-blend-multiply dark:mix-blend-normal",
        ok ? "border-success/70 text-success" : "border-warning/80 text-warning",
      )}
    >
      {ok ? <Check className="size-3" strokeWidth={3} /> : <RotateCcw className="size-3" strokeWidth={3} />}
      {ok ? "Onaylandı" : "Düzeltme"}
    </motion.span>
  );
}

/**
 * Akış (gazete) için rapor: başlık + künye + metin + "fotoğraflar".
 * ReportCard'ın tüm etkileşimleri burada da var: beğeni, yorum, onay/düzeltme, büyük önizleme.
 */
export function FeedArticle({
  report: r,
  users,
  projects,
  viewer,
  now,
  lead = false,
  index = 0,
}: {
  report: MergedReport;
  users: User[];
  projects: Project[];
  viewer: User;
  now: string;
  lead?: boolean;
  index?: number;
}) {
  const author = users.find((u) => u.id === r.userId)!;
  const { setReportStatus, toggleReaction, addComment, toast } = useWorkspace();
  const [showComments, setShowComments] = useState(r.comments.length > 0 && r.status !== "APPROVED");
  const [comment, setComment] = useState("");
  const [lightbox, setLightbox] = useState<Attachment | null>(null);
  const canReview = viewer.role !== "EMPLOYEE" && viewer.id !== r.userId;
  const linked = projects.filter((p) => r.projectIds.includes(p.id));
  const { title, body } = splitArticle(r.content);
  const first = author.name.split(" ")[0];
  void now;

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

  const photos = r.attachments.length > 0 && (
    <div className={cn("grid gap-2", r.attachments.length > 1 && "grid-cols-2")}>
      {r.attachments.map((a, i) => (
        <figure key={a.id} className={cn(lead && i === 0 && r.attachments.length > 1 && "col-span-2")}>
          <button
            onClick={() => setLightbox(a)}
            className={cn(
              "group relative block w-full overflow-hidden rounded-[3px] ring-1 ring-foreground/10",
              lead ? "aspect-[4/3]" : "aspect-[16/10]",
            )}
          >
            <div className="size-full grayscale-[40%] sepia-[12%] transition-[filter,transform] duration-500 group-hover:scale-[1.03] group-hover:grayscale-0 group-hover:sepia-0">
              <AttachmentPreview a={a} />
            </div>
          </button>
          {i === r.attachments.length - 1 && (
            <figcaption className="mt-1.5 font-serif text-[13px] leading-snug text-muted-foreground italic">
              {first}&apos;in ekranından · {formatBytes(r.attachments.reduce((n, x) => n + x.size, 0))}
            </figcaption>
          )}
        </figure>
      ))}
    </div>
  );

  return (
    <motion.article
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index, 6) * 0.05, duration: 0.5, ease: ease.out }}
      className={cn("relative break-inside-avoid", lead ? "pb-2" : "mb-7 pb-1")}
    >
      <div
        className={cn(
          lead &&
            r.attachments.length > 0 &&
            "gap-10 lg:grid lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] 2xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]",
        )}
      >
        <div className="min-w-0">
          {/* Üst çizgi: proje kategorileri + damga */}
          <div className="flex items-center gap-3">
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
              {linked.length > 0 ? (
                linked.map((p) => (
                  <Link
                    key={p.id}
                    href={`/projeler/${p.id}`}
                    className="flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-[0.16em] text-muted-foreground uppercase transition-colors hover:text-foreground"
                  >
                    <ColorDot color={p.color} custom={p.customColor} />
                    {p.name}
                  </Link>
                ))
              ) : (
                <span className="font-mono text-[10px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">
                  Ekipten
                </span>
              )}
            </div>
            <AnimatePresence mode="popLayout" initial={false}>
              <Stamp key={r.status} status={r.status} />
            </AnimatePresence>
          </div>

          {/* Başlık */}
          <h3
            className={cn(
              "mt-2 font-serif tracking-tight text-balance text-foreground",
              lead ? "text-[2rem] leading-[1.05] sm:text-[2.6rem]" : "text-[1.45rem] leading-[1.12]",
            )}
          >
            {title}
          </h3>

          {/* Künye */}
          <div className="mt-2.5 flex items-center gap-2 text-xs text-muted-foreground">
            <Avatar name={author.name} size="xs" />
            <span>
              <span className="font-medium text-foreground">{author.name}</span>
              <span className="hidden sm:inline"> · {author.title}</span>
            </span>
            <span className="text-border">|</span>
            <span className="font-mono tabular-nums" suppressHydrationWarning>
              {formatTime(r.createdAt)}
            </span>
          </div>

          {/* Metin */}
          {body && (
            <p
              className={cn(
                "mt-3 text-[0.95rem] leading-relaxed text-pretty hyphens-auto whitespace-pre-line text-foreground/85",
                // Manşet: uzun metinde büyük ilk harf, kısa metinde italik spot
                lead &&
                  body.length >= 140 &&
                  "text-[1.02rem] first-letter:float-left first-letter:mt-1 first-letter:mr-2 first-letter:font-serif first-letter:text-[3.6rem] first-letter:leading-[0.8] first-letter:text-primary",
                lead &&
                  body.length < 140 &&
                  "border-l-2 border-primary/60 pl-3.5 font-serif text-[1.3rem] leading-snug text-foreground/80 italic",
              )}
            >
              {body}
            </p>
          )}

          {!lead && photos && <div className="mt-3.5">{photos}</div>}
        </div>

        {lead && photos && <div className="mt-4 lg:mt-1 lg:ml-auto lg:w-full lg:max-w-[30rem]">{photos}</div>}
      </div>

      {/* Eylemler */}
      <div className="mt-3 flex flex-wrap items-center gap-1 border-t border-dashed border-border pt-2">
        <motion.button
          whileTap={{ scale: 0.9 }}
          onClick={() => toggleReaction(r.id)}
          className={cn(
            "flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium transition-colors",
            r.reacted ? "text-primary" : "text-muted-foreground hover:text-foreground",
          )}
          aria-label="Beğen"
        >
          <motion.span
            key={String(r.reacted)}
            initial={{ scale: r.reacted ? 0.4 : 1 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 500, damping: 12 }}
          >
            <Heart className={cn("size-3.5", r.reacted && "fill-current")} />
          </motion.span>
          {r.reactions > 0 && <span className="font-mono tabular-nums">{r.reactions}</span>}
        </motion.button>
        <button
          onClick={() => setShowComments((v) => !v)}
          className="flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <MessageCircle className="size-3.5" />
          {r.comments.length > 0 ? `${r.comments.length} yorum` : "Yorum yaz"}
        </button>

        {canReview && r.status === "SUBMITTED" && (
          <div className="ml-auto flex gap-1.5">
            <button
              onClick={() => {
                setReportStatus(r.id, "CHANGES_REQUESTED");
                setShowComments(true);
                toast(`${first} için düzeltme istendi`, "info");
              }}
              className="flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-warning/10 hover:text-warning"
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
              className="flex h-8 items-center gap-1.5 rounded-full border border-success/40 px-3 text-xs font-semibold text-success transition-colors hover:bg-success hover:text-white"
            >
              <Check className="size-3.5" />
              Onayla
            </motion.button>
          </div>
        )}
      </div>

      {/* Okur notları (yorumlar) */}
      <AnimatePresence initial={false}>
        {showComments && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: ease.out }}
            className="overflow-hidden"
          >
            <div className="mt-2 space-y-2.5 border-l-2 border-primary/25 pl-3.5">
              {r.comments.map((c) => {
                const u = users.find((x) => x.id === c.authorId)!;
                return (
                  <motion.div
                    key={c.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-sm"
                  >
                    <p className="flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                      <Avatar name={u.name} size="xs" className="size-4" />
                      {u.name}
                    </p>
                    <p className="mt-0.5 font-serif text-[15px] leading-snug italic">“{c.body}”</p>
                  </motion.div>
                );
              })}
              <div className="flex items-center gap-2 pt-0.5">
                <div className="flex h-9 flex-1 items-center border-b border-input pr-0.5 focus-within:border-primary">
                  <input
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && sendComment()}
                    placeholder="Okur notu yaz…"
                    className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                  />
                  <button
                    onClick={sendComment}
                    disabled={!comment.trim()}
                    aria-label="Gönder"
                    className="grid size-7 place-items-center rounded-full bg-primary text-primary-foreground transition-opacity disabled:opacity-25"
                  >
                    <Send className="size-3" />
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
