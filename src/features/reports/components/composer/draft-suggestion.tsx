"use client";

import { motion } from "motion/react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import {
  CalendarRange,
  Check,
  Flag,
  ListChecks,
  MessageSquare,
  NotebookPen,
  Paperclip,
  PencilLine,
  Rocket,
  Stamp,
  Video,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { draftText, SECTION_LABEL, type DraftSource, type ReportDraft, type SuggestLine } from "../../draft";

/** Defter satır yüksekliği — rapor defteriyle aynı ritim */
const LINE = 28;

const SOURCE: Record<DraftSource, { icon: LucideIcon; label: string }> = {
  task: { icon: ListChecks, label: "Görevlerden" },
  milestone: { icon: Flag, label: "Proje aşamasından" },
  comment: { icon: MessageSquare, label: "Yorumlarından" },
  file: { icon: Paperclip, label: "Paylaştığın dosyalardan" },
  meeting: { icon: Video, label: "Toplantıdan" },
  schedule: { icon: CalendarRange, label: "Çizelgenden" },
  desk: { icon: NotebookPen, label: "Masam'dan · kişisel" },
  release: { icon: Rocket, label: "Sürüm notlarından" },
  review: { icon: Stamp, label: "Rapor incelemelerinden" },
};

/**
 * Defterin üstüne kurşun kalemle düşülmüş taslak. Satıra dokununca çıkar/girer;
 * "Taslağı kullan" deyince seçilen satırlar mürekkeplenip deftere geçer (sonra istediğin gibi düzenlenir).
 */
export function DraftSuggestion({
  draft,
  remember,
  onUse,
  onDismiss,
  onRemember,
}: {
  draft: ReportDraft;
  /** "Her gün öner" tercihi: true açık, false kapalı, null gösterme (bakış modu) */
  remember: boolean | null;
  onUse: (text: string, projectIds: string[]) => void;
  onDismiss: () => void;
  onRemember: (on: boolean) => void;
}) {
  const reduce = useReducedMotion();
  const [choice, setChoice] = useState<Record<string, boolean>>({});
  const [inking, setInking] = useState(false);
  const on = (l: SuggestLine) => choice[l.id] ?? !l.personal;
  const chosen = draft.lines.filter(on);

  const sections = [...new Set(draft.lines.map((l) => l.section))];
  const grouped = sections.length > 1;

  const use = () => {
    if (!chosen.length || inking) return;
    const text = draftText(chosen);
    if (reduce) return onUse(text, draft.projectIds);
    setInking(true);
    // Satırlar sırayla mürekkeplenir, sonra deftere geçer
    window.setTimeout(() => onUse(text, draft.projectIds), Math.min(chosen.length, 10) * 45 + 320);
  };

  let row = 0;
  return (
    <motion.section
      aria-label="Günce'nin taslağı"
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0, transition: { duration: 0.2 } }}
      transition={{ type: "spring", stiffness: 260, damping: 30 }}
      className="overflow-hidden"
    >
      <div className="mt-4 flex items-center gap-2 text-paper-ink/55" style={{ minHeight: LINE }}>
        <motion.span
          aria-hidden
          initial={{ rotate: -30, x: -6, opacity: 0 }}
          animate={{ rotate: 0, x: 0, opacity: 1 }}
          transition={{ type: "spring", stiffness: 300, damping: 16, delay: 0.1 }}
        >
          <PencilLine className="size-4" />
        </motion.span>
        <p className="min-w-0 flex-1 truncate text-[13px] font-medium">
          Günce bugününden bir taslak çıkardı
          <span className="hidden text-paper-ink/40 lg:inline"> · istemediğin satıra dokun</span>
        </p>
        {remember !== null && (
          <button
            type="button"
            onClick={() => onRemember(!remember)}
            className="-mr-2 h-7 shrink-0 rounded-full px-2 text-xs text-paper-ink/45 underline-offset-4 transition-colors hover:text-paper-ink hover:underline"
          >
            {remember ? "Her gün önerme" : "Her gün öner"}
          </button>
        )}
      </div>

      <ul
        className="max-h-[252px] overflow-y-auto overscroll-contain"
        style={{
          backgroundImage: `linear-gradient(to bottom, transparent ${LINE - 1}px, var(--paper-line) ${LINE - 1}px)`,
          backgroundSize: `100% ${LINE}px`,
          backgroundAttachment: "local",
        }}
      >
        {sections.map((section) => (
          <li key={section}>
            {grouped && (
              <p className="text-xs font-semibold text-paper-ink/45" style={{ lineHeight: `${LINE}px` }}>
                {SECTION_LABEL[section]}
              </p>
            )}
            <ul>
              {draft.lines
                .filter((l) => l.section === section)
                .map((l) => {
                  const active = on(l);
                  const src = SOURCE[l.source];
                  const Icon = src.icon;
                  const i = row++;
                  return (
                    <li key={l.id}>
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={active}
                        disabled={inking}
                        onClick={() => setChoice((c) => ({ ...c, [l.id]: !active }))}
                        className="group flex w-full items-start gap-2.5 text-left outline-none focus-visible:bg-paper-line/50"
                        style={{ lineHeight: `${LINE}px` }}
                      >
                        <span
                          aria-hidden
                          className={cn(
                            "mt-[6px] grid size-4 shrink-0 place-items-center rounded-full border transition-colors",
                            active ? "border-paper-ink/45 bg-paper-ink/10" : "border-dashed border-paper-ink/25",
                          )}
                        >
                          {active && <Check className="size-2.5 text-paper-ink/70" strokeWidth={3} />}
                        </span>
                        <motion.span
                          className={cn(
                            "min-w-0 flex-1 text-[15px] text-paper-ink decoration-paper-ink/40",
                            !active && "line-through",
                          )}
                          initial={false}
                          // Kurşun kalem soluk; mürekkeplenince koyulaşır
                          animate={{ opacity: !active ? 0.3 : inking ? 1 : 0.58 }}
                          transition={{ duration: 0.25, delay: inking && active ? Math.min(i, 10) * 0.045 : 0 }}
                        >
                          {l.text}
                        </motion.span>
                        {l.personal && (
                          <span className="shrink-0 text-[11px] font-medium whitespace-nowrap text-paper-ink/40">
                            Masam · kişisel
                          </span>
                        )}
                        <span title={src.label} aria-label={src.label} className="mt-[7px] shrink-0 text-paper-ink/30 group-hover:text-paper-ink/50">
                          <Icon className="size-3.5" />
                        </span>
                      </button>
                    </li>
                  );
                })}
            </ul>
          </li>
        ))}
      </ul>

      <div className="mt-2 flex flex-wrap items-center gap-x-1 gap-y-2" style={{ minHeight: LINE }}>
        <motion.button
          type="button"
          whileTap={{ scale: 0.95 }}
          onClick={use}
          disabled={!chosen.length || inking}
          className="flex h-8 items-center gap-1.5 rounded-full bg-paper-ink px-3.5 text-[13px] font-semibold text-paper transition-opacity hover:opacity-90 disabled:opacity-35"
        >
          <Check className="size-3.5" strokeWidth={2.6} />
          Taslağı kullan
          <span className="-mr-1 ml-0.5 min-w-5 rounded-full bg-paper/20 px-1.5 text-center text-[11px] tabular-nums" aria-label={`${chosen.length} satır`}>
            {chosen.length}
          </span>
        </motion.button>
        <button
          type="button"
          onClick={onDismiss}
          disabled={inking}
          className="h-8 rounded-full px-3 text-[13px] font-medium text-paper-ink/60 transition-colors hover:bg-paper-line/60 hover:text-paper-ink"
        >
          Kendim yazacağım
        </button>
      </div>
    </motion.section>
  );
}
