"use client";

import { motion } from "motion/react";
import { ArrowUpRight, Flame, Footprints, Users } from "lucide-react";
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import type { TeamData } from "@/server/repo";
import { cn } from "@/lib/utils";
import { Legend, YearHeat } from "./heatmap";

const DOT = { ONLINE: "bg-success", IDLE: "bg-warning", OFFLINE: "bg-muted-foreground/40" } as const;
const STATUS = { ONLINE: "Çevrimiçi", IDLE: "Uzakta", OFFLINE: "Çevrimdışı" } as const;

/** Bu ayın (son günün ayı) toplam izi */
function thisMonth(days: { date: string; count: number }[]) {
  const last = new Date(days[days.length - 1].date);
  return days
    .filter((d) => {
      const dt = new Date(d.date);
      return dt.getMonth() === last.getMonth() && dt.getFullYear() === last.getFullYear();
    })
    .reduce((a, d) => a + d.count, 0);
}

/** Ekip: herkesin kartı ve son aylardaki izi. */
export function TeamView({ data }: { data: TeamData }) {
  const online = data.presence.filter(
    (p) => p.status !== "OFFLINE" && data.members.some((m) => m.user.id === p.userId),
  ).length;
  const monthAll = data.members.reduce((a, m) => a + thisMonth(m.days), 0);
  const top = [...data.members].sort((a, b) => b.streak - a.streak)[0];

  return (
    <div className="space-y-5">
      {/* Araç satırı: ekip özeti */}
      <div className="flex flex-wrap items-center gap-2">
        <Chip icon={Users}>
          <b className="font-semibold text-foreground">{data.members.length}</b> kişi ·{" "}
          <b className="font-semibold text-success">{online}</b> çevrimiçi
        </Chip>
        <Chip icon={Footprints}>
          Bu ay ekipçe <b className="font-semibold text-foreground">{monthAll}</b> iz
        </Chip>
        {top && top.streak > 0 && (
          <Chip icon={Flame} accent>
            En uzun seri: <b className="font-semibold">{top.user.name.split(" ")[0]}</b> · {top.streak} gün
          </Chip>
        )}
        <Legend className="ml-auto hidden sm:flex" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {data.members.map((m, i) => {
          const p = data.presence.find((x) => x.userId === m.user.id);
          const month = thisMonth(m.days);
          const recent = m.days.reduce((a, d) => a + d.count, 0);
          return (
            <motion.div
              key={m.user.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
            >
              <Link href={`/ekip/${m.user.id}`} className="group block h-full">
                <Card className="flex h-full flex-col p-5 transition-[transform,box-shadow] duration-300 group-hover:-translate-y-1 group-hover:shadow-[0_20px_40px_-18px_rgb(var(--shadow-color)/0.35)]">
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <Avatar name={m.user.name} size="lg" />
                      {p && (
                        <span
                          title={STATUS[p.status]}
                          className={cn(
                            "absolute right-0 bottom-0 size-3.5 rounded-full ring-[3px] ring-card",
                            DOT[p.status],
                          )}
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1 truncate font-medium">
                        {m.user.name}
                        <ArrowUpRight className="size-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                      </p>
                      <p className="truncate text-xs text-muted-foreground">{m.user.title}</p>
                    </div>
                    {m.streak > 0 && (
                      <span
                        className="flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary"
                        title="Üst üste iz bırakılan iş günü"
                      >
                        <Flame className="size-3.5" />
                        {m.streak}
                      </span>
                    )}
                  </div>

                  {/* Kısa özet */}
                  <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                    <Mini value={month} label="bu ay" />
                    <Mini value={recent} label="12 hafta" />
                    <Mini value={`${m.streak}g`} label="seri" />
                  </div>

                  <div className="mt-4 flex-1">
                    <YearHeat days={m.days} compact animate={false} />
                  </div>
                </Card>
              </Link>
            </motion.div>
          );
        })}
      </div>
      <p className="text-center text-xs text-muted-foreground">
        Her kare bir gün: girilen rapor ve tamamlanan görevler. Hafta sonu boş kalırsa seri bozulmaz.
      </p>
    </div>
  );
}

function Chip({ icon: Icon, accent, children }: { icon: typeof Users; accent?: boolean; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "flex h-9 items-center gap-2 rounded-full border px-3.5 text-xs",
        accent
          ? "border-primary/25 bg-primary/10 text-primary"
          : "shadow-soft border-border bg-card text-muted-foreground",
      )}
    >
      <Icon className="size-3.5" />
      <span>{children}</span>
    </span>
  );
}

function Mini({ value, label }: { value: number | string; label: string }) {
  return (
    <div className="rounded-xl bg-muted/60 py-2">
      <p className="font-display text-lg leading-none font-semibold">{value}</p>
      <p className="mt-1 text-[10px] text-muted-foreground">{label}</p>
    </div>
  );
}
