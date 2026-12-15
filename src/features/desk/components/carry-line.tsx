"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Check, NotebookPen } from "lucide-react";
import { useState } from "react";
import { useShell } from "@/components/shell/shell-context";
import { useNow } from "@/hooks/use-now";
import { addDays, keyOf } from "../parse";
import { useDesk } from "../store";

/**
 * Günü kapat penceresinde: Masam'da bugünden yarım kalan işler varsa tek dokunuşla yarına taşır.
 * Masam özeldir; bu satır yalnızca sahibine (günü kapatan kişiye) görünür.
 */
export function DeskCarryLine() {
  const ready = useDesk((s) => s.ready);
  const todos = useDesk((s) => s.todos);
  const carryOver = useDesk((s) => s.carryOver);
  const [moved, setMoved] = useState(0);
  const now = useNow(useShell().now, 60_000);
  const today = keyOf(now);
  const left = todos.filter((t) => !t.doneAt && t.due && t.due <= today);

  if (!ready || (!left.length && !moved)) return null;

  return (
    <AnimatePresence mode="wait" initial={false}>
      {moved ? (
        <motion.p
          key="done"
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-2 rounded-xl bg-success/10 px-3 py-2.5 text-sm text-success"
        >
          <Check className="size-4" />
          {moved} iş yarına taşındı. Masan yarın seni bekliyor.
        </motion.p>
      ) : (
        <motion.div
          key="ask"
          exit={{ opacity: 0, y: -4 }}
          className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-muted/60 px-3 py-2.5 text-sm"
        >
          <NotebookPen className="size-4 shrink-0 text-primary" />
          <span className="min-w-0 flex-1">
            Masanda <span className="font-semibold">{left.length} iş</span> yarım kaldı — yarına taşıyayım mı?
          </span>
          <button
            type="button"
            onClick={() => {
              carryOver(
                left.map((t) => t.id),
                addDays(today, 1),
              );
              setMoved(left.length);
            }}
            className="flex h-8 items-center gap-1 rounded-full bg-foreground px-3 text-xs font-semibold text-background transition-opacity hover:opacity-85"
          >
            Yarına taşı <ArrowRight className="size-3.5" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
