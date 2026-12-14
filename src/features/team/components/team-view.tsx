"use client";

import { motion } from "motion/react";
import { Flame } from "lucide-react";
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import type { TeamData } from "@/server/repo";
import { cn } from "@/lib/utils";
import { YearHeat } from "./heatmap";

const DOT = { ONLINE: "bg-success", IDLE: "bg-warning", OFFLINE: "bg-muted-foreground/40" } as const;

/** Ekip: herkesin kartı ve son 12 haftalık izi. */
export function TeamView({ data }: { data: TeamData }) {
  return (
    <div className="space-y-5">
      <div className="pt-2 lg:pt-0">
        <h1 className="font-display text-3xl font-semibold tracking-tight lg:text-4xl">Ekip</h1>
        <p className="mt-1 text-sm text-muted-foreground">Her gün, bir iz. Kim ne kadar iz bıraktı?</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {data.members.map((m, i) => {
          const p = data.presence.find((x) => x.userId === m.user.id);
          return (
            <motion.div key={m.user.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
              <Link href={`/ekip/${m.user.id}`} className="group block">
                <Card className="p-5 transition-[transform,box-shadow] duration-300 group-hover:-translate-y-1 group-hover:shadow-[0_20px_40px_-18px_rgb(var(--shadow-color)/0.35)]">
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <Avatar name={m.user.name} size="lg" />
                      {p && <span className={cn("absolute right-0 bottom-0 size-3.5 rounded-full ring-[3px] ring-card", DOT[p.status])} />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{m.user.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{m.user.title}</p>
                    </div>
                    {m.streak > 0 && (
                      <span className="flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary" title="Üst üste iz bırakılan iş günü">
                        <Flame className="size-3.5" />
                        {m.streak}
                      </span>
                    )}
                  </div>
                  <div className="mt-4">
                    <YearHeat days={m.days} size={10} gap={3} animate={false} />
                  </div>
                </Card>
              </Link>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
