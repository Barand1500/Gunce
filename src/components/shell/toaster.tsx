"use client";

import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, Info } from "lucide-react";
import { useWorkspace } from "@/stores/workspace";

export function Toaster() {
  const toasts = useWorkspace((s) => s.toasts);
  const dismiss = useWorkspace((s) => s.dismiss);
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[max(env(safe-area-inset-top),1rem)] z-[80] flex flex-col items-center gap-2 px-4 lg:top-auto lg:right-6 lg:bottom-6 lg:left-auto lg:items-end">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: -16, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.15 } }}
            transition={{ type: "spring", stiffness: 420, damping: 30 }}
            className="shadow-soft pointer-events-auto flex items-center gap-2.5 rounded-full border border-border bg-popover py-2.5 pr-5 pl-3 text-sm font-medium"
          >
            {t.tone === "info" ? (
              <Info className="size-[18px] text-info" />
            ) : (
              <CheckCircle2 className="size-[18px] text-success" />
            )}
            {t.text}
            {(t.count ?? 1) > 1 && (
              <motion.span
                key={t.count}
                initial={{ scale: 1.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 520, damping: 22 }}
                className="-my-1 rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground tabular-nums"
              >
                ×{t.count}
              </motion.span>
            )}
            {t.action && (
              <button
                onClick={() => {
                  t.action!.run();
                  dismiss(t.id);
                }}
                className="-my-1 ml-1 rounded-full bg-foreground px-3 py-1 text-xs font-semibold text-background transition-opacity hover:opacity-85"
              >
                {t.action.label}
              </button>
            )}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
