"use client";

import { motion } from "motion/react";
import { Loader2 } from "lucide-react";
import { useState, useTransition } from "react";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { quickLogin } from "../actions";

export type QuickPerson = { id: string; name: string; label: string; avatar?: string };

/**
 * Yalnızca yerelde (veritabanı yokken) görünür: tek dokunuşla örnek bir kişi olarak gir.
 * Sunucu da aynı koşulu ayrıca kontrol eder; canlıda bu eylem hiçbir şey yapmaz.
 */
export function QuickLogin({ people, onSuccess }: { people: QuickPerson[]; onSuccess: (email?: string) => void }) {
  const [busy, setBusy] = useState<string>();
  const [error, setError] = useState<string>();
  const [, startTransition] = useTransition();
  if (!people.length) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 0.6 }}
      className="mt-6 border-t border-dashed border-border pt-4"
    >
      <p className="text-xs text-muted-foreground">Deneme modu · tek dokunuşla gir</p>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {people.map((p) => (
          <button
            key={p.id}
            type="button"
            disabled={!!busy}
            onClick={() => {
              setBusy(p.id);
              setError(undefined);
              startTransition(async () => {
                const res = await quickLogin(p.id);
                if (res.ok) onSuccess();
                else {
                  setBusy(undefined);
                  setError(res.error);
                }
              });
            }}
            className={cn(
              "group flex h-10 items-center gap-2 rounded-full border border-border bg-card/60 pr-3.5 pl-1 text-sm transition-colors hover:border-primary/40 hover:bg-card disabled:opacity-60",
              busy === p.id && "border-primary/50",
            )}
          >
            <span className="relative">
              <Avatar name={p.name} avatar={p.avatar} size="sm" />
              {busy === p.id && (
                <span className="absolute inset-0 grid place-items-center rounded-full bg-card/70">
                  <Loader2 className="size-3.5 animate-spin text-primary" />
                </span>
              )}
            </span>
            <span className="font-medium">{p.name.split(" ")[0]}</span>
            <span className="text-xs text-muted-foreground">{p.label}</span>
          </button>
        ))}
      </div>
      {error && <p className="mt-2 text-xs font-medium text-destructive">{error}</p>}
    </motion.div>
  );
}
