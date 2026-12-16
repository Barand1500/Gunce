"use client";

import { ArrowLeft, Lock, Plus, Users, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useMounted } from "@/components/brand/intro";
import { cn } from "@/lib/utils";
import type { CalendarData } from "@/server/repo";
import { MONTHS, parseYmd, WEEKDAYS, weekdayIdx } from "../dates";
import type { CalEvent, CalItem } from "../types";
import { ItemRow, PayStamp } from "./bits";
import { draftOf, Editor, newDraft, type Draft } from "./editor";

export type DayOpen = { day: string; rect?: DOMRect; focus?: CalItem; create?: boolean; time?: string };

/** Kişi kaydı düzenleyebilir mi (sunucudaki canEdit ile aynı kural) */
export function editable(data: CalendarData, e?: CalEvent) {
  if (!e || data.viewOnly) return false;
  return e.createdById === data.viewer.id || (e.audience !== "SELF" && data.viewer.role === "OWNER");
}

function audienceText(data: CalendarData, e: CalEvent) {
  if (e.audience === "ALL") return "Herkesin takviminde";
  if (e.audience === "BRANCH")
    return `${data.branches.find((b) => b.id === e.branchId)?.name ?? "Şube"} şubesinin takviminde`;
  if (e.audience === "PEOPLE") {
    const names = (e.peopleIds ?? [])
      .map((id) => data.people.find((p) => p.id === id)?.name.split(" ")[0])
      .filter(Boolean);
    return names.length > 3 ? `${names.slice(0, 3).join(", ")} ve ${names.length - 3} kişi` : names.join(", ");
  }
  return "Yalnızca sen";
}

/** Günün içeriği: liste ⇄ düzenleyici. Masaüstünde yakınlaşan kartın, mobilde alt panelin gövdesi. */
export function DayDetail({
  data,
  open,
  items,
  onSaved,
  onDeleted,
  onClose,
}: {
  data: CalendarData;
  open: DayOpen;
  items: CalItem[];
  onSaved: (e: CalEvent) => void;
  onDeleted: (id: string) => void;
  onClose: () => void;
}) {
  const list = items.filter((i) => i.layer !== "holidays" && i.layer !== "payday");
  const start = (): Draft | null => {
    if (open.focus?.event && editable(data, open.focus.event)) return draftOf(open.focus.event);
    if (data.viewOnly) return null;
    if (open.create || (!list.length && !open.focus)) return newDraft(open.day, { time: open.time });
    return null;
  };
  const [draft, setDraft] = useState<Draft | null>(start);
  const [peek, setPeek] = useState<string | null>(open.focus && !draft ? open.focus.id : null);

  if (draft) {
    return (
      <div>
        {list.length > 0 && (
          <button
            type="button"
            onClick={() => setDraft(null)}
            className="mb-3 flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" /> Günün listesi
          </button>
        )}
        <Editor
          key={draft.id ?? "new"}
          data={data}
          initial={draft}
          onCancel={list.length ? () => setDraft(null) : onClose}
          onDone={(r) => {
            if (r.saved) onSaved(r.saved);
            if (r.deleted) onDeleted(r.deleted);
            onClose();
          }}
        />
      </div>
    );
  }

  return (
    <div>
      <ul className="-mx-2 space-y-0.5">
        {list.map((i) => {
          const canEdit = editable(data, i.event);
          const open = peek === i.id;
          return (
            <li key={i.id}>
              <ItemRow
                item={i}
                onOpen={() => (canEdit && i.event ? setDraft(draftOf(i.event)) : setPeek(open ? null : i.id))}
              />
              <AnimatePresence initial={false}>
                {open && !canEdit && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="space-y-1 pt-0.5 pr-2 pb-2 pl-[4.6rem] text-sm text-muted-foreground">
                      {i.note && <p className="whitespace-pre-line text-foreground/85">{i.note}</p>}
                      {i.event && (
                        <p className="flex items-center gap-1.5 text-xs">
                          {i.event.audience === "SELF" ? <Lock className="size-3" /> : <Users className="size-3" />}
                          {audienceText(data, i.event)}
                        </p>
                      )}
                      {!i.note && !i.event && <p className="text-xs">Kendiliğinden geldi; değiştirilemez.</p>}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </li>
          );
        })}
      </ul>
      {!data.viewOnly && (
        <button
          type="button"
          onClick={() => setDraft(newDraft(open.day))}
          className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border text-sm font-medium text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary"
        >
          <Plus className="size-4" /> Bu güne not ya da etkinlik ekle
        </button>
      )}
    </div>
  );
}

/**
 * Masaüstü: tıklanan gün hücresinden büyüyerek açılan gün kartı (FLIP: yalnızca transform).
 * Kapanırken aynı hücreye geri küçülür.
 */
export function DayCard({
  data,
  open,
  items,
  onClose,
  onSaved,
  onDeleted,
}: {
  data: CalendarData;
  open: DayOpen | null;
  items: CalItem[];
  onClose: () => void;
  onSaved: (e: CalEvent) => void;
  onDeleted: (id: string) => void;
}) {
  const reduce = useReducedMotion();
  const mounted = useMounted();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!mounted) return null;

  const from = (r?: DOMRect) => {
    if (!r || reduce) return { opacity: 0, scale: 0.97 };
    const W = Math.min(600, innerWidth - 48);
    const H = Math.min(560, innerHeight - 48);
    return {
      opacity: 0.4,
      x: r.left + r.width / 2 - innerWidth / 2,
      y: r.top + r.height / 2 - innerHeight / 2,
      scaleX: Math.max(0.1, r.width / W),
      scaleY: Math.max(0.1, r.height / H),
    };
  };

  return createPortal(
    <AnimatePresence>
      {open && (
        <div key="daycard" className="fixed inset-0 z-[60] grid place-items-center p-6">
          <motion.div
            className="absolute inset-0 bg-foreground/20 backdrop-blur-[2px] dark:bg-black/50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal
            aria-label={`${parseYmd(open.day).getDate()} ${MONTHS[parseYmd(open.day).getMonth()]}`}
            className="shadow-soft relative z-[1] flex max-h-[calc(100dvh-3rem)] w-full max-w-[600px] flex-col overflow-hidden rounded-[1.4rem] border border-paper-edge bg-paper text-paper-ink"
            initial={from(open.rect)}
            animate={{ opacity: 1, x: 0, y: 0, scaleX: 1, scaleY: 1, scale: 1 }}
            exit={{ ...from(open.rect), opacity: 0 }}
            transition={{ type: "spring", stiffness: 340, damping: 34, mass: 0.9 }}
          >
            <motion.div
              className="flex min-h-0 flex-1 flex-col"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { delay: reduce ? 0 : 0.12, duration: 0.2 } }}
              exit={{ opacity: 0, transition: { duration: 0.08 } }}
            >
              <DayHeader day={open.day} items={items} onClose={onClose} />
              <div className="min-h-0 flex-1 overflow-y-auto px-6 pt-1 pb-6">
                <DayDetail
                  key={`${open.day}:${open.focus?.id ?? ""}:${open.create ? 1 : 0}`}
                  data={data}
                  open={open}
                  items={items}
                  onSaved={onSaved}
                  onDeleted={onDeleted}
                  onClose={onClose}
                />
              </div>
            </motion.div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

export function DayHeader({ day, items, onClose }: { day: string; items: CalItem[]; onClose?: () => void }) {
  const d = parseYmd(day);
  const holiday = items.find((i) => i.layer === "holidays");
  const pay = items.some((i) => i.layer === "payday");
  return (
    <div className="flex items-start gap-4 px-6 pt-5 pb-3">
      <span className="font-display text-[4rem] leading-[0.85] font-semibold tracking-[-0.05em] tabular-nums">
        {d.getDate()}
      </span>
      <div className="min-w-0 flex-1 pt-1">
        <p className="font-display text-lg leading-tight font-semibold">{WEEKDAYS[weekdayIdx(d)]}</p>
        <p className="text-sm text-muted-foreground">
          {MONTHS[d.getMonth()]} {d.getFullYear()}
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          {holiday && (
            <span className="rounded-full bg-warning/15 px-2 py-0.5 text-xs font-medium text-warning">
              🎈 {holiday.title}
            </span>
          )}
          {pay && <PayStamp className="rotate-[-4deg]" />}
        </div>
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Kapat"
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
          )}
        >
          <X className="size-[18px]" />
        </button>
      )}
    </div>
  );
}
