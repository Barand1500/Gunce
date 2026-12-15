"use client";

import { Lock, Pin } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { Confetti } from "@/components/motion/confetti";
import { cn } from "@/lib/utils";
import { dativeOf, dayDiff, MONTHS, parseYmd, shortDay, WEEKDAYS, weekdayIdx } from "../dates";
import type { CalItem } from "../types";
import { ItemRow } from "./bits";

/**
 * Sol kahraman: duvar takviminin koparılan yaprağı gibi kocaman bugün, maaşa kalan gün,
 * bugünün listesi, iğnelenmiş notlar ve "15'ine not iğnele" hızlı alanı.
 */
export function TodayPanel({
  today,
  target,
  todays,
  pinned,
  payday,
  onOpen,
  onQuickAdd,
  compact,
  readOnly,
}: {
  today: string;
  /** Hızlı notun düşeceği gün (seçili gün) */
  target: string;
  todays: CalItem[];
  pinned: CalItem[];
  payday: string | null;
  onOpen: (i: CalItem, rect?: DOMRect) => void;
  onQuickAdd: (title: string) => Promise<boolean>;
  compact?: boolean;
  readOnly?: boolean;
}) {
  const d = parseYmd(today);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const toPay = payday ? dayDiff(today, payday) : null;
  const t = parseYmd(target);
  const targetLabel = target === today ? "Bugüne" : `${dativeOf(t.getDate())}`;
  const weekNo = isoWeek(d);

  const submit = async () => {
    const v = text.trim();
    if (!v || busy) return;
    setBusy(true);
    const ok = await onQuickAdd(v);
    setBusy(false);
    if (ok) setText("");
  };

  return (
    <aside
      className={cn(
        "relative isolate overflow-hidden rounded-[1.75rem] bg-primary text-primary-foreground",
        compact ? "px-5 pt-4 pb-4" : "px-6 pt-6 pb-5",
      )}
    >
      {/* Sıcak bir güneş: köşeden süzülen ışık */}
      <span
        aria-hidden
        className="pointer-events-none absolute -top-24 -right-20 -z-10 size-72 rounded-full opacity-60 blur-2xl"
        style={{ background: "radial-gradient(circle, var(--sunset-3), transparent 65%)" }}
      />
      <span
        aria-hidden
        className="pointer-events-none absolute -bottom-28 -left-16 -z-10 size-64 rounded-full opacity-40 blur-2xl"
        style={{ background: "radial-gradient(circle, var(--sunset-4), transparent 70%)" }}
      />

      <div className={cn("flex", compact ? "items-center gap-4" : "flex-col")}>
        <div className={cn(compact && "flex items-end gap-3")}>
          <p className={cn("font-serif italic", compact ? "order-2 pb-2 text-xl" : "text-[1.75rem] leading-none")}>
            {WEEKDAYS[weekdayIdx(d)]}
          </p>
          <motion.div
            key={today}
            initial={{ y: 8, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className={cn(
              "font-display font-semibold tracking-[-0.06em] tabular-nums",
              compact ? "text-[4.25rem] leading-[0.85]" : "-ml-1 text-[9.5rem] leading-[0.82]",
            )}
          >
            {d.getDate()}
          </motion.div>
        </div>
        <div className={cn(compact ? "ml-auto text-right" : "mt-2")}>
          <p className="text-sm font-medium opacity-85">
            {MONTHS[d.getMonth()]} {d.getFullYear()}
            {!compact && <span className="opacity-70"> · {weekNo}. hafta</span>}
          </p>
          {toPay !== null && (
            <div
              className={cn(
                "relative mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[13px] font-semibold",
                toPay === 0 && "bg-white/25",
              )}
            >
              {toPay === 0 ? "Bugün maaş günü 💸" : toPay === 1 ? "Maaş yarın 💸" : `Maaşa ${toPay} gün`}
              {toPay === 0 && <Confetti seed={d.getMonth() + 1} count={22} />}
            </div>
          )}
        </div>
      </div>

      {!compact && (
        <>
          <section className="mt-6 border-t border-white/20 pt-4">
            <h2 className="mb-1.5 text-sm font-semibold">Bugün</h2>
            {todays.length ? (
              <div className="-mx-2 space-y-0.5">
                {todays.slice(0, 6).map((i) => (
                  <ItemRow key={i.id} item={i} onOpen={onOpen} tone="onPrimary" />
                ))}
                {todays.length > 6 && <p className="px-2 text-xs opacity-75">+{todays.length - 6} kayıt daha</p>}
              </div>
            ) : (
              <p className="text-sm opacity-80">Takvim bugün boş. Keyfine bak ☕</p>
            )}
          </section>

          {pinned.length > 0 && (
            <section className="mt-4 border-t border-white/20 pt-4">
              <h2 className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
                <Pin className="size-3.5" /> İğnelenenler
              </h2>
              <ul className="space-y-1.5">
                {pinned.slice(0, 4).map((i) => (
                  <li key={i.id}>
                    <button
                      type="button"
                      onClick={(e) => onOpen(i, e.currentTarget.getBoundingClientRect())}
                      className="flex w-full items-baseline gap-2 text-left text-sm hover:underline"
                    >
                      <span className="w-12 shrink-0 text-xs tabular-nums opacity-75">
                        {i.day === today ? "bugün" : shortDay(i.day)}
                      </span>
                      <span className="truncate">{i.title}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      {!readOnly && (
        <form
          className={compact ? "mt-3" : "mt-5"}
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          {/* Raptiye yalnızca alanın içinde ortalanır (alttaki "Yalnızca sen görürsün" satırı hesaba girmez) */}
          <div className="relative">
            <Pin className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 opacity-70" />
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={160}
              disabled={busy}
              aria-label={`${targetLabel} not iğnele`}
              placeholder={`${targetLabel} not iğnele…`}
              className="h-11 w-full rounded-full bg-white/15 pr-4 pl-10 text-sm text-primary-foreground outline-none placeholder:text-primary-foreground/70 focus:bg-white/22 focus:ring-2 focus:ring-white/40"
            />
          </div>
          <p className="mt-1.5 flex items-center gap-1 pl-1 text-[11px] opacity-75">
            <Lock className="size-3" /> Yalnızca sen görürsün
          </p>
        </form>
      )}
    </aside>
  );
}

function isoWeek(d: Date) {
  const x = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = x.getUTCDay() || 7;
  x.setUTCDate(x.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(x.getUTCFullYear(), 0, 1));
  return Math.ceil(((x.getTime() - y0.getTime()) / 86_400_000 + 1) / 7);
}
