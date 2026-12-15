"use client";

import { motion } from "motion/react";
import { useRef, useState } from "react";
import { Floating } from "@/components/ui/floating";
import { ProgressRing } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { ease } from "@/theme/motion";
import { doneSentence, type ProjectProgress } from "../progress";

/**
 * Proje halkası + "bu yüzde neye göre?" paneli.
 * Masaüstünde üzerine gelince, dokunmatikte dokununca açılır. Panel sayının
 * nereden geldiğini tek cümleyle söyler, durumları ve aşamaları tek tek gösterir.
 */
export function ProgressExplain({
  pr,
  delivered,
  vars,
}: {
  pr: ProjectProgress;
  delivered: boolean;
  /** Proje rengi (--pc): panel body'ye çizildiği için ayrıca verilir */
  vars: React.CSSProperties;
}) {
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const hover = (v: boolean) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(v), v ? 120 : 220);
  };

  return (
    <div className="flex shrink-0 flex-col items-center gap-2">
      <button
        ref={anchor}
        type="button"
        aria-expanded={open}
        aria-label={`İlerleme: ${pr.percent === null ? "henüz görev yok" : `yüzde ${pr.percent}`}. Ayrıntı için aç`}
        onClick={() => setOpen((o) => !o)}
        onPointerEnter={(e) => e.pointerType === "mouse" && hover(true)}
        onPointerLeave={(e) => e.pointerType === "mouse" && hover(false)}
        className="group/ring rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-4 focus-visible:ring-offset-card"
      >
        <ProgressRing value={pr.percent ?? 0} size={148} stroke={10} colorClassName="text-(--pc)">
          <div className="text-center">
            {pr.percent === null ? (
              <>
                <p className="font-display text-3xl font-semibold tracking-tight text-muted-foreground">—</p>
                <p className="text-xs text-muted-foreground">görev yok</p>
              </>
            ) : (
              <>
                <p className="font-display text-4xl font-semibold tracking-tight tabular-nums">%{pr.percent}</p>
                <p className="text-xs text-muted-foreground">tamamlandı</p>
              </>
            )}
          </div>
        </ProgressRing>
      </button>
      {/* Halkanın altında hep görünen kısa cümle; ayrıntısı panelde */}
      <p className="max-w-40 text-center text-xs text-muted-foreground">
        {delivered ? "Teslim edildi" : pr.total ? doneSentence(pr.done, pr.total) : "Görev eklenince hesaplanır"}
      </p>

      <Floating
        anchor={anchor}
        open={open}
        onClose={() => setOpen(false)}
        width={336}
        label="İlerleme nasıl hesaplanıyor"
      >
        <div
          onPointerEnter={(e) => e.pointerType === "mouse" && hover(true)}
          onPointerLeave={(e) => e.pointerType === "mouse" && hover(false)}
          className="-m-3 p-4"
          style={vars}
        >
          <Breakdown pr={pr} delivered={delivered} />
        </div>
      </Floating>
    </div>
  );
}

const PARTS = [
  { key: "done", label: "Bitti", className: "bg-(--pc)" },
  { key: "review", label: "İncelemede", className: "bg-(--pc) opacity-55" },
  { key: "inProgress", label: "Yapılıyor", className: "bg-(--pc) opacity-25" },
  { key: "todo", label: "Yapılacak", className: "bg-muted-foreground/25" },
] as const;

function Breakdown({ pr, delivered }: { pr: ProjectProgress; delivered: boolean }) {
  if (!pr.total) {
    return (
      <div className="space-y-1.5">
        <p className="font-display text-lg font-semibold tracking-tight">
          {delivered ? "Proje teslim edildi" : "Henüz görev yok"}
        </p>
        <p className="text-sm text-muted-foreground">
          {delivered
            ? "Teslim edilen proje %100 sayılır."
            : "Yüzde, projenin görevlerinden hesaplanır. İlk görev eklendiğinde halka dolmaya başlar."}
        </p>
      </div>
    );
  }

  return (
    <div>
      <p className="font-display text-lg leading-snug font-semibold tracking-tight">
        {doneSentence(pr.done, pr.total)}
        {pr.review > 0 && <span className="text-muted-foreground"> · {pr.review} incelemede</span>}
      </p>

      {/* Durumlara göre tek şerit */}
      <div className="mt-3 flex h-2 gap-0.5 overflow-hidden rounded-full">
        {PARTS.map((part, i) =>
          pr[part.key] ? (
            <motion.span
              key={part.key}
              className={cn("h-full first:rounded-l-full last:rounded-r-full", part.className)}
              initial={{ flexGrow: 0 }}
              animate={{ flexGrow: pr[part.key] }}
              transition={{ delay: 0.05 * i, duration: 0.6, ease: ease.out }}
              style={{ flexBasis: 0 }}
            />
          ) : null,
        )}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {PARTS.filter((part) => pr[part.key]).map((part) => (
          <li key={part.key} className="flex items-center gap-1.5">
            <span className={cn("size-2 rounded-full", part.className)} />
            {part.label} <span className="font-mono text-foreground">{pr[part.key]}</span>
          </li>
        ))}
      </ul>

      {pr.milestones.length > 0 && (
        <ul className="mt-4 space-y-2.5 border-t border-border pt-3.5">
          {pr.milestones.map((m) => (
            <li key={m.milestone.id} className="grid grid-cols-[1fr_4.5rem_2.75rem] items-center gap-3 text-sm">
              <span
                className={cn(
                  "truncate",
                  m.state === "overdue" && "text-warning",
                  !m.completed && m.state === "upcoming" && "text-muted-foreground",
                )}
              >
                {m.milestone.title}
              </span>
              <span className="h-1.5 overflow-hidden rounded-full bg-muted">
                <motion.span
                  className={cn("block h-full rounded-full", m.state === "overdue" ? "bg-warning" : "bg-(--pc)")}
                  initial={{ width: 0 }}
                  animate={{ width: `${m.completed ? 100 : (m.percent ?? 0)}%` }}
                  transition={{ duration: 0.6, ease: ease.out }}
                />
              </span>
              <span className="text-right font-mono text-xs text-muted-foreground tabular-nums">
                {m.total ? `${m.done}/${m.total}` : m.completed ? "✓" : "—"}
              </span>
            </li>
          ))}
          {pr.loose.total > 0 && (
            <li className="grid grid-cols-[1fr_4.5rem_2.75rem] items-center gap-3 text-sm text-muted-foreground">
              <span className="truncate">Aşamasız</span>
              <span />
              <span className="text-right font-mono text-xs tabular-nums">
                {pr.loose.done}/{pr.loose.total}
              </span>
            </li>
          )}
        </ul>
      )}

      <p className="mt-3.5 text-xs leading-relaxed text-muted-foreground">
        {delivered && "Proje teslim edildiği için %100 sayılır. "}
        Yalnızca biten görevler sayılır; incelemedekiler onaylanınca eklenir. Aşama, görevlerinin hepsi bitince
        kendiliğinden tamamlanır.
      </p>
    </div>
  );
}
