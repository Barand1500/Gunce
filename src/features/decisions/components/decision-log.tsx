"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, MessagesSquare, Stamp, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useViewOnly } from "@/components/shell/view-as";
import { Card, CardHeader } from "@/components/ui/card";
import { firstName, relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { User } from "@/server/types";
import { useWorkspace } from "@/stores/workspace";
import { useDecisions, useDecisionStore } from "../store";
import type { Decision } from "../types";
import { AddToHandbookButton } from "@/features/handbook/components/add-rule-sheet";
import { WaxSeal } from "./wax-seal";

/**
 * Proje sayfasında Kararlar: sohbetten mühürlenen ya da burada yazılan kararların zaman çizelgesi.
 * Kim karar verdi, kim mühürledi, ne zaman; sohbetten geldiyse konuşmaya dönüş.
 */
export function DecisionLog({
  projectId,
  seeds,
  users,
  viewer,
  now,
  canWrite,
  canManage,
  className,
}: {
  projectId: string;
  seeds: Decision[];
  users: User[];
  viewer: User;
  now: string;
  /** Doğrudan karar yazabilir mi (proje üyesi ya da yöneten) */
  canWrite: boolean;
  /** Başkasının mühürlediği kararı kaldırabilir mi */
  canManage: boolean;
  className?: string;
}) {
  const all = useDecisions(seeds).filter((d) => d.projectId === projectId);
  const mark = useDecisionStore((s) => s.mark);
  const unmark = useDecisionStore((s) => s.unmark);
  const restore = useDecisionStore((s) => s.restore);
  const toast = useWorkspace((s) => s.toast);
  const viewOnly = useViewOnly();
  const [draft, setDraft] = useState("");
  // Yeni eklenenler mühürle basılır; sayfa açılırken var olanlar sessizce durur
  const [openedAt] = useState(() => Date.now());
  const nameOf = (id: string) => firstName(users.find((u) => u.id === id)?.name ?? "Biri");

  const write = () => {
    const text = draft.trim();
    if (text.length < 3 || viewOnly.guard()) return;
    const at = new Date().toISOString();
    mark({ id: `karar-${Date.now().toString(36)}`, projectId, text: text.slice(0, 400), authorId: viewer.id, markedBy: viewer.id, decidedAt: at, markedAt: at });
    setDraft("");
    toast("Karar mühürlendi");
  };

  const remove = (d: Decision) => {
    if (viewOnly.guard()) return;
    unmark(d.id);
    toast("Karar kaldırıldı", "info", { label: "Geri al", run: () => restore(d) });
  };

  return (
    <Card className={className}>
      <CardHeader
        title="Kararlar"
        action={all.length > 0 ? <span className="text-xs text-muted-foreground tabular-nums">{all.length} karar</span> : undefined}
      />
      <div className="p-5 pt-3">
        {canWrite && !viewOnly.on && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              write();
            }}
            className="mb-4 flex items-center gap-2"
          >
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={400}
              placeholder="Bir karar yaz…"
              aria-label="Yeni karar"
              className="h-10 min-w-0 flex-1 rounded-full border border-border bg-background px-4 text-sm outline-none placeholder:text-muted-foreground focus:border-primary/50"
            />
            <motion.button
              type="submit"
              whileTap={{ scale: 0.88, rotate: -12 }}
              disabled={draft.trim().length < 3}
              aria-label="Kararı mühürle"
              title="Mühürle"
              className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--seal)] text-[var(--seal-ink)] transition-opacity disabled:opacity-30"
            >
              <Stamp className="size-[18px]" />
            </motion.button>
          </form>
        )}

        {!all.length ? (
          <p className="py-3 text-sm leading-relaxed text-muted-foreground">
            Henüz mühürlenmiş karar yok. Sohbette bir mesajın yanındaki mühre dokun, karar buraya düşsün.
          </p>
        ) : (
          <ol className="relative">
            <span aria-hidden className="absolute top-3 bottom-3 left-[0.9rem] w-px bg-border" />
            <AnimatePresence initial={false}>
              {all.map((d) => {
                const fresh = Date.parse(d.markedAt) > openedAt;
                const member = !d.threadId || (d.threadMemberIds ?? []).includes(viewer.id);
                const canRemove = !viewOnly.on && (canManage || d.markedBy === viewer.id);
                return (
                  <motion.li
                    key={d.id}
                    layout
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    className="group/dec relative flex gap-3.5 pb-5 last:pb-0"
                  >
                    <WaxSeal className="relative z-[1] mt-0.5 size-7" stamp={fresh} />
                    <div className="min-w-0 flex-1">
                      <p className="text-[0.95rem] leading-snug font-medium text-pretty">{d.text}</p>
                      <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground" suppressHydrationWarning>
                        <span>
                          <span className="text-foreground/80">{nameOf(d.authorId)}</span> karar verdi
                        </span>
                        {d.markedBy !== d.authorId && <span>· {nameOf(d.markedBy)} mühürledi</span>}
                        <span>· {relativeTime(d.decidedAt, now)}</span>
                      </p>
                      {d.threadId && d.messageId && (
                        <p className="mt-1.5 text-xs">
                          {member ? (
                            <Link
                              href={`/sohbet?k=${d.threadId}&m=${encodeURIComponent(d.messageId)}`}
                              className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                            >
                              <MessagesSquare className="size-3.5" /> Konuşmada gör <ArrowUpRight className="size-3" />
                            </Link>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-muted-foreground">
                              <MessagesSquare className="size-3.5" /> Özel bir konuşmadan
                            </span>
                          )}
                        </p>
                      )}
                    </div>
                    <AddToHandbookButton
                      decision={d}
                      compact
                      className="size-8 lg:opacity-0 lg:group-hover/dec:opacity-100 lg:focus-visible:opacity-100"
                    />
                    {canRemove && (
                      <button
                        type="button"
                        onClick={() => remove(d)}
                        aria-label="Kararı kaldır"
                        title="Kararı kaldır"
                        className={cn(
                          "grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground",
                          "lg:opacity-0 lg:group-hover/dec:opacity-100 lg:focus-visible:opacity-100",
                        )}
                      >
                        <X className="size-4" />
                      </button>
                    )}
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ol>
        )}
      </div>
    </Card>
  );
}
