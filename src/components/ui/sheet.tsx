"use client";

import { AnimatePresence, motion, useDragControls } from "motion/react";
import { X } from "lucide-react";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { useMounted } from "@/components/brand/intro";
import { useIsDesktop } from "@/hooks/use-media";
import { cn } from "@/lib/utils";
import { ease } from "@/theme/motion";

/**
 * Duyarlı panel: masaüstünde ortada modal, mobilde alttan açılan ve
 * aşağı sürüklenerek kapatılabilen "bottom sheet".
 */
export function Sheet({
  open,
  onClose,
  title,
  actions,
  children,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  /** Başlıkta kapat düğmesinin solunda duran simge düğmeleri (ör. düzenle, sil) */
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  const mounted = useMounted();
  const desktop = useIsDesktop();
  const drag = useDragControls();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center lg:items-center lg:p-6">
          <motion.div
            className="absolute inset-0 bg-foreground/25 backdrop-blur-[3px] dark:bg-black/50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal
            aria-label={title}
            className={cn(
              "shadow-soft relative flex max-h-[92dvh] w-full flex-col overflow-hidden border border-border bg-card",
              "rounded-t-[1.75rem] pb-[env(safe-area-inset-bottom)] lg:max-w-xl lg:rounded-2xl lg:pb-0",
              className,
            )}
            initial={desktop ? { opacity: 0, scale: 0.96, y: 12 } : { y: "100%" }}
            animate={desktop ? { opacity: 1, scale: 1, y: 0 } : { y: 0 }}
            exit={desktop ? { opacity: 0, scale: 0.97, y: 8 } : { y: "100%" }}
            transition={desktop ? { duration: 0.25, ease: ease.out } : { type: "spring", stiffness: 380, damping: 38 }}
            drag={desktop ? false : "y"}
            dragListener={false}
            dragControls={drag}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 120 || info.velocity.y > 600) onClose();
            }}
          >
            {/* Mobil tutamaç */}
            <div
              className="flex shrink-0 cursor-grab touch-none justify-center pt-3 pb-1 lg:hidden"
              onPointerDown={(e) => drag.start(e)}
            >
              <span className="h-1.5 w-10 rounded-full bg-muted-foreground/30" />
            </div>
            {title && (
              <div className="flex shrink-0 items-center justify-between px-5 pt-2 pb-3 lg:pt-5">
                <h2 className="min-w-0 truncate font-display text-xl font-semibold tracking-tight">{title}</h2>
                <div className="flex shrink-0 items-center gap-1">
                  {actions}
                  <button
                    onClick={onClose}
                    aria-label="Kapat"
                    className="grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <X className="size-[18px]" />
                  </button>
                </div>
              </div>
            )}
            <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
