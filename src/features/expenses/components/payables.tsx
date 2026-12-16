"use client";

import { AnimatePresence, motion } from "motion/react";
import { Banknote, Check, ImageIcon, RotateCcw } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { shortDay, type Category, type ExpenseView } from "../types";
import { Money, Stamp } from "./bits";

/**
 * Ödenecekler: cepten yapılan masrafların onay ve ödeme sırası. Akış'taki onay diliyle:
 * "Düzeltme iste" yerine burada "Geri çevir" (kısa not zorunlu), yeşil "Onayla", sonra "Ödendi".
 * Kendi masraflarını gören çalışan yalnızca durumlarını görür.
 */
export function Payables({
  items,
  viewerId,
  names,
  categories,
  canDecide,
  readOnly,
  onDecide,
  onPaid,
  onOpen,
  onReceipt,
}: {
  items: ExpenseView[];
  viewerId: string;
  names: Record<string, string>;
  categories: Category[];
  canDecide: (e: ExpenseView) => boolean;
  readOnly: boolean;
  onDecide: (e: ExpenseView, decision: "APPROVED" | "REJECTED", note?: string) => Promise<boolean>;
  onPaid: (e: ExpenseView) => Promise<boolean>;
  onOpen: (e: ExpenseView) => void;
  onReceipt: (e: ExpenseView) => void;
}) {
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const toPay = items.filter((e) => e.status === "APPROVED").reduce((s, e) => s + e.amount, 0);
  const waiting = items.filter((e) => e.status === "SUBMITTED").length;

  const run = async (id: string, fn: () => Promise<boolean>) => {
    setBusy(id);
    const ok = await fn();
    setBusy(null);
    return ok;
  };

  return (
    <section aria-labelledby="odenecek-baslik">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="odenecek-baslik" className="font-display text-xl font-semibold tracking-tight">
          Ödenecekler
        </h2>
        <p className="text-xs text-muted-foreground">
          {waiting > 0 && <>{waiting} onay bekliyor · </>}
          <Money kurus={toPay} round /> ödenecek
        </p>
      </div>
      {!items.length ? (
        <p className="mt-3 text-sm text-muted-foreground">Bekleyen masraf yok. Herkesin cebi rahat. ☕</p>
      ) : (
        <ul className="mt-2 divide-y divide-border">
          <AnimatePresence initial={false}>
            {items.map((e) => {
              const mine = e.userId === viewerId;
              const decide = !readOnly && canDecide(e);
              const cat = categories.find((c) => c.id === e.category);
              return (
                <motion.li
                  key={e.id}
                  layout
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: 40, transition: { duration: 0.25 } }}
                  className="py-3"
                >
                  <div className="flex items-start gap-3">
                    <Avatar name={names[e.userId] ?? "?"} size="sm" />
                    <button type="button" onClick={() => onOpen(e)} className="min-w-0 flex-1 text-left">
                      <p className="flex items-baseline gap-2">
                        <span className="truncate text-sm font-medium">
                          {mine ? "Senin masrafın" : (names[e.userId] ?? "—")}
                        </span>
                        <span className="shrink-0 text-xs text-muted-foreground">{shortDay(e.date)}</span>
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {cat?.emoji} {e.merchant}
                        {e.note ? ` · ${e.note}` : ""}
                      </p>
                    </button>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <Money kurus={e.amount} className="text-sm font-semibold" />
                      {e.receipt ? (
                        <button
                          type="button"
                          onClick={() => onReceipt(e)}
                          className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
                        >
                          <ImageIcon className="size-3" /> Fiş
                        </button>
                      ) : (
                        <span className="text-[11px] font-medium text-destructive">Fiş yok</span>
                      )}
                    </div>
                  </div>

                  {decide && e.status === "SUBMITTED" && rejecting !== e.id && (
                    <div className="mt-2.5 flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setRejecting(e.id);
                          setNote("");
                        }}
                        className="flex h-9 items-center gap-1.5 rounded-full border border-border px-3.5 text-sm font-medium text-muted-foreground transition-colors hover:border-warning hover:text-warning"
                      >
                        <RotateCcw className="size-3.5" /> Geri çevir
                      </button>
                      <motion.button
                        whileTap={{ scale: 0.95 }}
                        type="button"
                        disabled={busy === e.id}
                        onClick={() => run(e.id, () => onDecide(e, "APPROVED"))}
                        className="flex h-9 items-center gap-1.5 rounded-full bg-success px-4 text-sm font-medium text-white shadow-[0_6px_16px_-6px_var(--success)] disabled:opacity-60"
                      >
                        <Check className="size-4" /> Onayla
                      </motion.button>
                    </div>
                  )}
                  {decide && rejecting === e.id && (
                    <form
                      className="mt-2.5 flex gap-2"
                      onSubmit={async (ev) => {
                        ev.preventDefault();
                        if (!note.trim()) return;
                        if (await run(e.id, () => onDecide(e, "REJECTED", note.trim()))) setRejecting(null);
                      }}
                    >
                      <input
                        autoFocus
                        value={note}
                        onChange={(ev) => setNote(ev.target.value)}
                        maxLength={300}
                        placeholder="Kısa bir not: neden?"
                        aria-label="Geri çevirme notu"
                        className="h-9 min-w-0 flex-1 rounded-full border border-input bg-card px-3.5 text-sm outline-none focus:border-warning"
                      />
                      <button
                        type="button"
                        onClick={() => setRejecting(null)}
                        className="h-9 rounded-full px-3 text-sm text-muted-foreground hover:bg-muted"
                      >
                        Vazgeç
                      </button>
                      <button
                        type="submit"
                        disabled={!note.trim() || busy === e.id}
                        className="h-9 rounded-full bg-warning px-3.5 text-sm font-medium text-white disabled:opacity-50"
                      >
                        Gönder
                      </button>
                    </form>
                  )}
                  {decide && e.status === "APPROVED" && (
                    <div className="mt-2.5 flex items-center justify-end gap-2">
                      <Stamp status="APPROVED" />
                      <motion.button
                        whileTap={{ scale: 0.95 }}
                        type="button"
                        disabled={busy === e.id}
                        onClick={() => run(e.id, () => onPaid(e))}
                        className="flex h-9 items-center gap-1.5 rounded-full border border-success/50 px-3.5 text-sm font-medium text-success transition-colors hover:bg-success/10 disabled:opacity-60"
                      >
                        <Banknote className="size-4" /> Ödendi
                      </motion.button>
                    </div>
                  )}
                  {!decide && (
                    <div className={cn("mt-1.5 flex justify-end")}>
                      <Stamp status={e.status} />
                    </div>
                  )}
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}
    </section>
  );
}
