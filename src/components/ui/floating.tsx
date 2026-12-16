"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

/**
 * Bir alana bağlı açılır panel (takvim, renk seçici…).
 * Sheet gibi kaydırılan kapsayıcıların içinde kırpılmaması için body'ye portal ile çizilir.
 * Masaüstünde alanın altında (yer yoksa üstünde) açılır; dar ekranda alttan panel olur.
 */
export function Floating({
  anchor,
  open,
  onClose,
  width = 304,
  align = "start",
  label,
  className,
  children,
}: {
  anchor: React.RefObject<HTMLElement | null>;
  open: boolean;
  onClose: () => void;
  width?: number;
  /** end: panelin sağ kenarı alanın sağ kenarına hizalanır (sağdaki "⋯" menüleri) */
  align?: "start" | "end";
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number; up: boolean } | null>(null);
  // Dar ekranda alttan panel. Yalnızca açıkken (istemcide) hesaplanır; boyut değişince
  // place() → setPos yeniden çizdirir.
  const mobile = open && typeof window !== "undefined" && window.innerWidth < 640;

  // Konum: açılınca ve kaydırma/boyut değişince yeniden hesaplanır
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const a = anchor.current?.getBoundingClientRect();
      if (!a) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const h = panel.current?.offsetHeight ?? 360;
      const up = a.bottom + 8 + h > vh - 8 && a.top - 8 - h > 8;
      const left = Math.min(Math.max(8, align === "end" ? a.right - width : a.left), vw - width - 8);
      setPos({ top: up ? a.top - 8 - h : a.bottom + 8, left, up });
    };
    place();
    const raf = requestAnimationFrame(place); // panel ölçüldükten sonra bir kez daha
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, anchor, width, align]);

  // Dışarı tıklayınca / Esc ile kapanır
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (panel.current?.contains(t) || anchor.current?.contains(t)) return;
      onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
        anchor.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open, onClose, anchor]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          {mobile && (
            <motion.div
              key="backdrop"
              className="fixed inset-0 z-[80] bg-foreground/20 backdrop-blur-[2px] dark:bg-black/50"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            />
          )}
          <motion.div
            key="panel"
            ref={panel}
            role="dialog"
            aria-label={label}
            initial={mobile ? { y: "100%" } : { opacity: 0, y: pos?.up ? 6 : -6, scale: 0.98 }}
            animate={mobile ? { y: 0, opacity: 1, scale: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={mobile ? { y: "100%" } : { opacity: 0, scale: 0.98, transition: { duration: 0.12 } }}
            transition={{ type: "spring", stiffness: 460, damping: 36 }}
            style={mobile ? undefined : { top: pos?.top ?? -9999, left: pos?.left ?? -9999, width }}
            className={cn(
              "fixed z-[81] border border-border bg-popover text-popover-foreground",
              mobile
                ? "inset-x-0 bottom-0 rounded-t-[1.75rem] px-4 pt-2 pb-[max(env(safe-area-inset-bottom),1rem)] shadow-[0_-20px_60px_-20px_rgb(var(--shadow-color)/0.4)]"
                : "rounded-2xl p-3 shadow-[0_24px_60px_-18px_rgb(var(--shadow-color)/0.4)]",
              className,
            )}
          >
            {mobile && <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-muted-foreground/25" />}
            {children}
          </motion.div>
        </>
      )}
    </AnimatePresence>,
    document.body,
  );
}
