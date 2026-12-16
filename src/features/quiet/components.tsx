"use client";

import { AnimatePresence, motion } from "motion/react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { Moon, Pencil, SendHorizontal, X, Zap } from "lucide-react";
import { cn } from "@/lib/utils";

const nightSky = {
  background: "radial-gradient(circle at 30% 25%, var(--night-3), var(--night-2) 55%, var(--night-1))",
};

/** Küçük gece penceresi: hilal ve göz kırpan iki yıldız */
export function NightWindow({ className, still = false }: { className?: string; still?: boolean }) {
  const reduce = useReducedMotion();
  const twinkle = !still && !reduce;
  return (
    <span
      aria-hidden
      className={cn("relative grid shrink-0 place-items-center overflow-hidden rounded-full", className)}
      style={nightSky}
    >
      <svg viewBox="0 0 40 40" className="size-full">
        {[
          [11, 12, 0.9, 0],
          [30, 9, 0.7, 0.8],
          [27, 30, 0.6, 1.6],
        ].map(([x, y, r, d]) => (
          <motion.circle
            key={`${x}-${y}`}
            cx={x}
            cy={y}
            r={r}
            fill="var(--star)"
            animate={twinkle ? { opacity: [0.25, 1, 0.25] } : { opacity: 0.8 }}
            transition={twinkle ? { duration: 2.4, repeat: Infinity, delay: d, ease: "easeInOut" } : undefined}
          />
        ))}
        <motion.g
          initial={twinkle ? { rotate: -18, y: 3 } : false}
          animate={{ rotate: 0, y: 0 }}
          transition={{ type: "spring", stiffness: 160, damping: 14 }}
          style={{ transformOrigin: "20px 21px" }}
        >
          {/* Hilal: dolu daire, üstüne gök renginde kaydırılmış daire */}
          <circle cx="20" cy="21" r="8.5" fill="var(--moon)" />
          <circle cx="24.5" cy="17.5" r="7.6" fill="var(--night-2)" />
        </motion.g>
      </svg>
    </span>
  );
}

/** Avatar köşesinde: mesai dışında 🌙 */
export function MoonBadge({ title, className }: { title: string; className?: string }) {
  return (
    <span
      title={title}
      aria-label={title}
      className={cn(
        "absolute -top-0.5 -left-0.5 z-[1] grid size-[1.05rem] place-items-center rounded-full text-[var(--moon)] ring-2 ring-card",
        className,
      )}
      style={nightSky}
    >
      <Moon className="size-2.5 fill-current" strokeWidth={0} />
    </span>
  );
}

/** Başlıkta adın yanında: sakin bir "mesai dışında" etiketi */
export function QuietTag({ title, className }: { title: string; className?: string }) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex h-5 items-center gap-1 rounded-full bg-muted px-2 text-[11px] font-medium text-muted-foreground",
        className,
      )}
    >
      <Moon className="size-3 fill-current text-[var(--sunset-2)] dark:text-[var(--moon)]" strokeWidth={0} />
      mesai dışında
    </span>
  );
}

/**
 * Gönderirken: "Elif'in mesaisi 10:00'da bitti. Mesajın yarın sabah 09:00'da iletilsin mi?"
 * Sabah ilet (önerilen) · Şimdi gönder (bildirimi sabah gider) · Acil (hemen bildirir)
 */
export function QuietPrompt({
  open,
  line,
  nextLabel,
  group,
  onQueue,
  onNow,
  onUrgent,
  onCancel,
}: {
  open: boolean;
  line: string;
  nextLabel: string;
  group: boolean;
  onQueue: () => void;
  onNow: () => void;
  onUrgent: () => void;
  onCancel: () => void;
}) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          key="quiet"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ type: "spring", stiffness: 420, damping: 38 }}
          className="overflow-hidden"
          role="dialog"
          aria-label="Mesai dışı"
          onKeyDown={(e) => e.key === "Escape" && onCancel()}
        >
          <div className="flex items-start gap-3 px-1 pt-1 pb-3">
            <NightWindow className="mt-0.5 size-11" />
            <div className="min-w-0 flex-1">
              <p className="text-sm leading-snug">
                <span className="font-medium">{line}</span>{" "}
                <span className="text-muted-foreground">
                  Mesajın {nextLabel} iletilsin mi? {group ? "Ekibin akşamı bölünmesin." : "Akşamı bölünmesin."}
                </span>
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <motion.button
                  type="button"
                  autoFocus
                  whileTap={{ scale: 0.95 }}
                  onClick={onQueue}
                  className="shadow-soft flex h-9 items-center gap-1.5 rounded-full px-4 text-sm font-semibold text-[var(--night-ink)]"
                  style={nightSky}
                >
                  <Moon className="size-3.5 fill-[var(--moon)] text-[var(--moon)]" strokeWidth={0} />
                  {nextLabel.startsWith("yarın sabah") || nextLabel.startsWith("bu sabah")
                    ? "Sabah ilet"
                    : "Mesai başında ilet"}
                </motion.button>
                <button
                  type="button"
                  onClick={onNow}
                  title="Mesaj şimdi gider; bildirimi mesai başlayınca gelir"
                  className="flex h-9 items-center gap-1.5 rounded-full border border-border px-3.5 text-sm font-medium transition-colors hover:bg-muted"
                >
                  <SendHorizontal className="size-3.5" />
                  Şimdi gönder
                  <span className="hidden text-xs font-normal text-muted-foreground sm:inline">· bildirimi sabah</span>
                </button>
                <button
                  type="button"
                  onClick={onUrgent}
                  title="Acil: hemen bildirilir"
                  className="flex h-9 items-center gap-1 rounded-full px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                >
                  <Zap className="size-3.5" />
                  Acil
                </button>
                <button
                  type="button"
                  onClick={onCancel}
                  aria-label="Vazgeç"
                  className="ml-auto grid size-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Seçim hatırlandıysa yazma alanının altında: "Bu akşam yazdıkların yarın sabah 09:00'da iletilecek · değiştir" */
export function QuietRemembered({
  mode,
  nextLabel,
  onReset,
}: {
  mode: "queue" | "now";
  nextLabel: string;
  onReset: () => void;
}) {
  return (
    <motion.p
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex items-center gap-1.5 px-1 pb-2 text-[11px] text-muted-foreground"
    >
      <Moon className="size-3 fill-current text-[var(--sunset-2)] dark:text-[var(--moon)]" strokeWidth={0} />
      {mode === "queue" ? `Yazdıkların ${nextLabel} iletilecek` : `Mesajların şimdi gider, bildirimleri ${nextLabel}`}
      <button type="button" onClick={onReset} className="font-medium text-primary hover:underline">
        değiştir
      </button>
    </motion.p>
  );
}

/** Sırada bekleyen mesaj: kesik çizgili, gece rengi bir baloncuk; şimdi gönder / düzenle / iptal */
export function QueuedBubble({
  body,
  files,
  sendLabel,
  onNow,
  onEdit,
  onCancel,
}: {
  body: string;
  files: number;
  sendLabel: string;
  onNow: () => void;
  onEdit: () => void;
  onCancel: () => void;
}) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 14, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.18 } }}
      transition={{ type: "spring", stiffness: 480, damping: 32 }}
      style={{ transformOrigin: "bottom right" }}
      className="group/q mt-2.5 flex flex-col items-end"
      data-queued
    >
      <div className="relative max-w-[82%] rounded-2xl rounded-tr-md border border-dashed border-[var(--sunset-2)]/55 bg-[var(--sunset-2)]/6 px-3.5 py-2 text-sm leading-relaxed lg:max-w-[min(68%,46rem)] dark:border-[var(--moon)]/35 dark:bg-[var(--moon)]/5">
        {body && <span className="break-words whitespace-pre-wrap">{body}</span>}
        {files > 0 && <span className="block text-xs text-muted-foreground">📎 {files} ek</span>}
      </div>
      {/* Telde iki satır: önce ne zaman, altında eylemler (dağınık sarmasın) */}
      <div className="mt-1 flex flex-col items-end gap-1 text-[11px] text-muted-foreground sm:flex-row sm:items-center sm:gap-2.5">
        <span className="inline-flex items-center gap-1">
          <Moon className="size-3 fill-current text-[var(--sunset-2)] dark:text-[var(--moon)]" strokeWidth={0} />
          {sendLabel} iletilecek
        </span>
        <span className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onNow}
            className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
          >
            <SendHorizontal className="size-3" /> Şimdi gönder
          </button>
          <button type="button" onClick={onEdit} className="inline-flex items-center gap-1 hover:text-foreground">
            <Pencil className="size-3" /> Düzenle
          </button>
          <button type="button" onClick={onCancel} className="inline-flex items-center gap-1 hover:text-destructive">
            <X className="size-3" /> İptal
          </button>
        </span>
      </div>
    </motion.div>
  );
}
