"use client";

import { BookOpen, Check, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useModule } from "@/components/shell/shell-context";
import { useViewOnly } from "@/components/shell/view-as";
import { Sheet } from "@/components/ui/sheet";
import type { Decision } from "@/features/decisions/types";
import { cn } from "@/lib/utils";
import { audit } from "@/stores/audit";
import { useWorkspace } from "@/stores/workspace";
import { addDecisionRule, handbookTargets } from "../actions";

type Targets = {
  sections: { id: string; title: string; emoji: string }[];
  pages: { id: string; title: string; sectionId: string }[];
};

/** Karar kartlarındaki küçük "El kitabına ekle" düğmesi (modül kapalıysa / bakış modunda görünmez) */
export function AddToHandbookButton({
  decision,
  className,
  compact = false,
}: {
  decision: Decision;
  className?: string;
  compact?: boolean;
}) {
  const on = useModule("elkitabi");
  const viewOnly = useViewOnly();
  const [open, setOpen] = useState(false);
  if (!on || viewOnly.on) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="El kitabına ekle"
        title="El kitabına kural olarak ekle"
        className={cn(
          "inline-flex shrink-0 items-center gap-1 rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground",
          compact ? "size-5 justify-center" : "h-7 px-2 text-xs font-medium",
          className,
        )}
      >
        <BookOpen className={compact ? "size-3" : "size-3.5"} />
        {!compact && "El kitabına ekle"}
      </button>
      <AddRuleSheet decision={open ? decision : null} onClose={() => setOpen(false)} />
    </>
  );
}

/** Kararı el kitabında bir sayfaya kural olarak ekler: sayfa seç, ekle */
export function AddRuleSheet({ decision, onClose }: { decision: Decision | null; onClose: () => void }) {
  const router = useRouter();
  const toast = useWorkspace((s) => s.toast);
  const [targets, setTargets] = useState<Targets | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const open = !!decision;

  useEffect(() => {
    if (!open) return;
    let live = true;
    void handbookTargets()
      .then((r) => {
        if (!live) return;
        if (r.ok) setTargets({ sections: r.sections, pages: r.pages });
        else toast(r.error, "info");
      })
      .catch(() => live && toast("Bağlantı koptu, tekrar dene", "info"));
    return () => {
      live = false;
    };
  }, [open, toast]);

  const close = () => {
    setPick(null);
    onClose();
  };

  const submit = async () => {
    if (!decision || !pick || busy) return;
    setBusy(true);
    const r = await addDecisionRule({
      pageId: pick,
      decision: {
        id: decision.id,
        text: decision.text,
        threadId: decision.threadId,
        messageId: decision.messageId,
        memberIds: decision.threadMemberIds,
        authorId: decision.authorId,
        decidedAt: decision.decidedAt,
      },
    }).catch(() => null);
    setBusy(false);
    if (!r) return toast("Bağlantı koptu, tekrar dene", "info");
    if (!r.ok) return toast(r.error, "info");
    audit("handbook.decision", { type: "handbook", id: pick, name: r.title }, [decision.text.slice(0, 120)]);
    const target = pick;
    close();
    toast(`Karar “${r.title}” sayfasına eklendi`, "success", {
      label: "Aç",
      run: () => router.push(`/el-kitabi?sayfa=${encodeURIComponent(target)}`),
    });
  };

  return (
    <Sheet open={open} onClose={close} title="El kitabına ekle">
      <div className="px-5 pb-6">
        {decision && (
          <p className="border-l-2 border-[var(--seal)] pl-3 text-sm leading-relaxed font-medium text-pretty">
            {decision.text}
          </p>
        )}
        <p className="mt-3 text-sm text-muted-foreground">
          Bu karar hangi sayfaya kural olarak eklensin? Kaynağıyla birlikte görünür.
        </p>
        {!targets ? (
          <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Sayfalar yükleniyor…
          </p>
        ) : (
          <div role="radiogroup" aria-label="Sayfa" className="mt-3 space-y-3">
            {targets.sections.map((s) => {
              const list = targets.pages.filter((p) => p.sectionId === s.id);
              if (!list.length) return null;
              return (
                <div key={s.id}>
                  <p className="text-xs text-muted-foreground">
                    {s.emoji} {s.title}
                  </p>
                  <ul className="mt-0.5">
                    {list.map((p) => (
                      <li key={p.id}>
                        <button
                          type="button"
                          role="radio"
                          aria-checked={pick === p.id}
                          onClick={() => setPick(p.id)}
                          className={cn(
                            "flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm transition-colors",
                            pick === p.id ? "bg-primary/10 font-medium" : "hover:bg-muted",
                          )}
                        >
                          <span className="min-w-0 flex-1 truncate">{p.title}</span>
                          {pick === p.id && <Check className="size-4 text-primary" />}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
        <div className="sticky bottom-0 mt-5 flex justify-end border-t border-border bg-card/95 pt-3 backdrop-blur">
          <button
            type="button"
            onClick={() => void submit()}
            disabled={!pick || busy}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            {busy && <Loader2 className="size-4 animate-spin" />}
            Kural olarak ekle
          </button>
        </div>
      </div>
    </Sheet>
  );
}
