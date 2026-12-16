"use client";

import { AnimatePresence, motion } from "motion/react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { BookmarkPlus, Download, Hourglass, Pin } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useModule } from "@/components/shell/shell-context";
import { FileTypeIcon, fileBadge } from "@/components/ui/file-icon";
import { AttachmentPreview } from "@/features/reports/components/attachment-preview";
import { formatBytes } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Attachment } from "@/server/types";
import { lifeLabel, type AttachmentLife } from "../model";
import { ClipPlayer } from "./screen-recorder";

/** Son günlerdeki uyarı rengi: sarının okunur, koyulaştırılmış hali (token'dan) */
const WARN = "text-[color-mix(in_srgb,var(--warning)_62%,var(--foreground))]";

/**
 * Sohbet eki: görsel / video / dosya. Altında kalan ömrü ve "Dosyalar'a kaydet" durur.
 * Süresi dolan ek, mezar taşı gibi soluk bir iz olarak kalır.
 */
export function ChatAttachment({
  a,
  life,
  mine,
  onKeep,
}: {
  a: Attachment;
  life: AttachmentLife;
  mine: boolean;
  onKeep: () => void;
}) {
  // Kaydedilince dosya simgesi bir kez zıplar, iğne düşer
  const [hop, setHop] = useState(0);
  const kept = life.state === "kept";

  if (life.state === "expired") return <Tombstone a={a} />;

  return (
    <div>
      {a.kind === "FILE" ? (
        <FileRow a={a} mine={mine} kept={kept} hop={hop} />
      ) : (
        <Media a={a} kept={kept} hop={hop} />
      )}
      <LifeLine
        life={life}
        mine={mine}
        onKeep={() => {
          setHop((h) => h + 1);
          onKeep();
        }}
      />
    </div>
  );
}

/* ─── Parçalar ───────────────────────────────────────────── */

const hopAnim = { y: [0, -12, 0, -3, 0], rotate: [0, -8, 5, -2, 0] };

function DropPin({ className }: { className?: string }) {
  return (
    <motion.span
      initial={{ y: -18, rotate: -40, scale: 0.4, opacity: 0 }}
      animate={{ y: 0, rotate: 0, scale: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 520, damping: 14, delay: 0.18 }}
      className={cn(
        "absolute z-10 grid size-6 place-items-center rounded-full bg-primary text-primary-foreground shadow-soft",
        className,
      )}
    >
      <Pin className="size-3.5 fill-current" />
    </motion.span>
  );
}

function FileRow({ a, mine, kept, hop }: { a: Attachment; mine: boolean; kept: boolean; hop: number }) {
  const reduce = useReducedMotion();
  return (
    <div className="flex min-w-[min(15rem,62vw)] items-center gap-3 px-1.5 pt-1.5 pb-0.5">
      <motion.span
        key={hop}
        className="relative"
        animate={hop && !reduce ? hopAnim : undefined}
        transition={{ duration: 0.7, ease: "easeOut" }}
      >
        <FileTypeIcon name={a.name} kind={a.kind} size="md" className={cn(mine && "border-brand-foreground/25")} />
        <AnimatePresence>{kept && <DropPin className="-top-2 -left-2" />}</AnimatePresence>
      </motion.span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm leading-snug font-medium" title={a.name}>
          {a.name}
        </p>
        <p className={cn("mt-0.5 font-mono text-[11px]", mine ? "text-brand-foreground/75" : "text-muted-foreground")}>
          {formatBytes(a.size)} · {fileBadge(a.name, a.kind)}
        </p>
      </div>
      {a.url && (
        <a
          href={a.url}
          download={a.name}
          aria-label={`${a.name} indir`}
          title="İndir"
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-full transition-colors",
            mine ? "hover:bg-brand-foreground/15" : "text-muted-foreground hover:bg-foreground/8 hover:text-foreground",
          )}
        >
          <Download className="size-4" />
        </a>
      )}
    </div>
  );
}

function Media({ a, kept, hop }: { a: Attachment; kept: boolean; hop: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      key={hop}
      className="relative"
      animate={hop && !reduce ? { scale: [1, 0.96, 1.02, 1], rotate: [0, -1.2, 0.6, 0] } : undefined}
      transition={{ duration: 0.6, ease: "easeOut" }}
    >
      {a.clip ? (
        <ClipPlayer a={a} />
      ) : a.url && a.kind === "IMAGE" ? (
        <a href={a.url} target="_blank" rel="noreferrer" title="Tam boy aç">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={a.url} alt={a.name} className="max-h-72 w-full rounded-xl object-cover" />
        </a>
      ) : a.url && a.kind === "VIDEO" ? (
        <video src={a.url} controls playsInline className="max-h-72 w-full rounded-xl bg-foreground" />
      ) : (
        <div className="aspect-[16/10] w-72 max-w-full overflow-hidden rounded-xl">
          <AttachmentPreview a={a} />
        </div>
      )}
      <AnimatePresence>{kept && <DropPin className="top-2 left-2" />}</AnimatePresence>
    </motion.div>
  );
}

function LifeLine({ life, mine, onKeep }: { life: AttachmentLife; mine: boolean; onKeep: () => void }) {
  const reduce = useReducedMotion();
  // Dosyalar modülü kapalıysa (Ayarlar › Modüller) ek oraya kaydedilemez, bağlantı da yok
  const filesOn = useModule("dosyalar");
  if (life.state === "forever" || life.state === "expired") return null;
  const tone = mine ? "text-brand-foreground/80" : "text-muted-foreground";

  if (life.state === "kept" && !filesOn)
    return (
      <p className={cn("inline-flex items-center gap-1.5 px-2 pt-1.5 text-[11px] font-medium", tone)}>
        <Pin className="size-3" />
        {lifeLabel(life)}
      </p>
    );
  if (life.state === "kept")
    return (
      <Link
        href="/dosyalar"
        className={cn("inline-flex items-center gap-1.5 px-2 pt-1.5 text-[11px] font-medium hover:underline", tone)}
      >
        <Pin className="size-3" />
        {lifeLabel(life)}
      </Link>
    );

  const soon = life.state === "soon";
  return (
    <p className={cn("flex flex-wrap items-center gap-x-1.5 px-2 pt-1.5 text-[11px]", tone, soon && !mine && WARN, soon && "font-medium")}>
      <motion.span
        className="inline-grid"
        animate={soon && !reduce ? { rotate: [0, 0, 180, 180] } : undefined}
        transition={soon ? { duration: 2.4, repeat: Infinity, times: [0, 0.6, 0.8, 1], ease: "easeInOut" } : undefined}
      >
        <Hourglass className="size-3" />
      </motion.span>
      <span suppressHydrationWarning>{lifeLabel(life)}</span>
      {filesOn && (
        <>
          <span aria-hidden className="opacity-50">
            ·
          </span>
          <button
            type="button"
            onClick={onKeep}
            className={cn(
              "inline-flex items-center gap-1 underline decoration-current/30 underline-offset-2 transition-colors hover:decoration-current",
              mine ? "text-brand-foreground" : "text-foreground",
            )}
          >
            <BookmarkPlus className="size-3" />
            Dosyalar&apos;a kaydet
          </button>
        </>
      )}
    </p>
  );
}

function Tombstone({ a }: { a: Attachment }) {
  return (
    <p className="flex items-center gap-2.5 px-1 py-0.5 text-sm text-muted-foreground">
      <FileTypeIcon name={a.name} kind={a.kind} size="sm" className="opacity-45 grayscale" />
      <span className="min-w-0">
        <span className="block truncate line-through decoration-muted-foreground/40">{a.name}</span>
        <span className="block font-serif text-xs italic">süresi doldu, sohbetten silindi</span>
      </span>
    </p>
  );
}
