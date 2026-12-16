"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { celebrationLine, firstName } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { DashboardData } from "@/server/repo";

/**
 * Genel bakışta tek sakin satır: "🎂 Bugün Elif'in doğum günü · 🎉 Emre'nin Günce'deki 3. yılı".
 * Yalnızca kişinin açtığı kutlamalar gelir (sunucu süzer); yoksa hiç görünmez.
 */
export function CelebrationLine({
  items,
  viewerId,
  className,
}: {
  items: DashboardData["celebrations"];
  viewerId: string;
  className?: string;
}) {
  if (!items.length) return null;
  return (
    <p className={cn("flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-muted-foreground", className)}>
      {items.map((c, i) => {
        const self = c.userId === viewerId;
        const text = celebrationLine(c, self ? null : firstName(c.name));
        return (
          <span key={c.userId + c.kind} className="flex items-center gap-1.5">
            {i > 0 && <span aria-hidden>·</span>}
            <motion.span
              aria-hidden
              className="inline-block"
              initial={{ rotate: 0 }}
              animate={{ rotate: [0, -14, 10, 0] }}
              transition={{ duration: 0.9, delay: 0.6 + i * 0.25 }}
            >
              {c.kind === "birthday" ? "🎂" : "🎉"}
            </motion.span>
            {self ? (
              <span className="text-foreground">{text}</span>
            ) : (
              <Link
                href={`/sohbet?k=dm-${c.userId}`}
                title="Bir mesajla kutla"
                className="text-foreground decoration-primary/40 underline-offset-4 hover:text-primary hover:underline"
              >
                {text}
              </Link>
            )}
          </span>
        );
      })}
    </p>
  );
}
