"use client";

import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { forgetAccount, type KnownAccount } from "../known-accounts";

/**
 * Giriş ekranında "Kaldığın yerden devam et": bu cihazdan daha önce girenler.
 * Dokununca e-posta dolar ve şifre alanına geçilir; küçük × ile kişi bu cihazdan unutulur.
 */
export function KnownAccounts({
  accounts,
  selected,
  onPick,
}: {
  accounts: KnownAccount[];
  selected?: string;
  onPick: (a: KnownAccount) => void;
}) {
  if (!accounts.length) return null;
  return (
    <div className="mt-6">
      <p className="text-xs font-medium text-muted-foreground">Kaldığın yerden devam et</p>
      <ul className="-mx-1 mt-2.5 flex scrollbar-none gap-1 overflow-x-auto px-1 pt-1 pb-1">
        <AnimatePresence initial={false}>
          {accounts.map((a, i) => {
            const on = a.email === selected;
            const first = a.name.split(" ")[0];
            return (
              <motion.li
                key={a.email}
                layout
                initial={{ opacity: 0, y: 8, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.6, transition: { duration: 0.18 } }}
                transition={{ type: "spring", stiffness: 380, damping: 26, delay: i * 0.04 }}
                className="group relative shrink-0"
              >
                <button
                  type="button"
                  onClick={() => onPick(a)}
                  aria-pressed={on}
                  aria-label={`${a.name} olarak devam et`}
                  className="flex w-[4.5rem] flex-col items-center gap-1.5 rounded-2xl px-1 py-2 transition-colors outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <motion.span
                    animate={{ y: on ? -2 : 0 }}
                    transition={{ type: "spring", stiffness: 420, damping: 22 }}
                    className={cn(
                      // grid: satır içi kutu taban çizgisine oturup halkayı aşağı kaydırmasın
                      "grid place-items-center rounded-full transition-shadow",
                      on ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : "ring-1 ring-border",
                    )}
                  >
                    <Avatar name={a.name} avatar={a.avatar} size="lg" />
                  </motion.span>
                  <span className={cn("max-w-full truncate text-xs", on ? "font-semibold text-foreground" : "text-muted-foreground")}>
                    {first}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => forgetAccount(a.email)}
                  aria-label={`${first} bu cihazdan unutulsun`}
                  title="Bu cihazdan unut"
                  className={cn(
                    "absolute top-0.5 right-1.5 grid size-5 place-items-center rounded-full bg-card text-muted-foreground shadow-soft ring-1 ring-border transition-opacity hover:text-destructive focus-visible:opacity-100",
                    on ? "opacity-100" : "opacity-0 group-hover:opacity-100",
                  )}
                >
                  <X className="size-3" />
                </button>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
    </div>
  );
}
