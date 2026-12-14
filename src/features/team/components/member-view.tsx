"use client";

import { motion } from "motion/react";
import { ArrowLeft, CalendarCheck, Clock, Flame, Footprints, MessageCircle, Trophy } from "lucide-react";
import Link from "next/link";
import { SCREENS } from "@/components/shell/nav";
import { Avatar } from "@/components/ui/avatar";
import { Badge, ColorDot } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { AT } from "@/features/live/use-live";
import { relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { MemberData } from "@/server/repo";
import { heatFacts, HourHeat, Legend, peakOf, YearHeat } from "./heatmap";

const ROLE = { OWNER: "Patron", MANAGER: "Şube Müdürü", EMPLOYEE: "Çalışan" } as const;

function Stat({
  icon: Icon,
  label,
  value,
  accent,
}: {
  icon: typeof Flame;
  label: string;
  value: string | number;
  accent?: boolean;
}) {
  return (
    <div className={cn("rounded-2xl p-4", accent ? "bg-primary/10" : "bg-muted/60")}>
      <Icon className={cn("size-4", accent ? "text-primary" : "text-muted-foreground")} />
      <p className={cn("mt-2 font-display text-2xl font-semibold tracking-tight", accent && "text-primary")}>{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

function Fact({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl bg-muted/60 px-2 py-2.5">
      <p className="truncate text-sm font-semibold capitalize">
        {value}
        {sub && <span className="ml-1 text-xs font-normal text-muted-foreground">· {sub}</span>}
      </p>
      <p className="mt-0.5 truncate text-[10px] text-muted-foreground">{label}</p>
    </div>
  );
}

/** Kişi profili — Günce izi (yıllık takvim) ve verimli saatler. */
export function MemberView({ data }: { data: MemberData }) {
  const { user, heat, presence } = data;
  const open = data.tasks.filter((t) => t.status !== "DONE").length;
  const done = data.tasks.filter((t) => t.status === "DONE").length;
  const facts = heatFacts(heat.days);

  return (
    <div className="space-y-5 lg:space-y-6">
      <Link
        href="/ekip"
        className="inline-flex items-center gap-1.5 pt-2 text-sm text-muted-foreground hover:text-foreground lg:pt-0"
      >
        <ArrowLeft className="size-4" /> Ekip
      </Link>

      {/* Kimlik */}
      <Card className="relative overflow-hidden p-5 lg:p-7">
        <div
          aria-hidden
          className="absolute inset-x-0 top-0 h-24 opacity-90"
          style={{
            background:
              "linear-gradient(120deg, color-mix(in srgb, var(--sunset-1) 35%, transparent), color-mix(in srgb, var(--sunset-3) 25%, transparent))",
          }}
        />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end">
          <motion.div
            initial={{ scale: 0.6, rotate: -12, opacity: 0 }}
            animate={{ scale: 1, rotate: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 300, damping: 18 }}
          >
            <Avatar name={user.name} size="2xl" className="shadow-soft ring-4 ring-card" />
          </motion.div>
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-3xl font-semibold tracking-tight">{user.name}</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {user.title} · {ROLE[user.role]}
            </p>
            {presence && (
              <p className="mt-2 flex items-center gap-1.5 text-sm">
                <span
                  className={cn(
                    "size-2 rounded-full",
                    presence.status === "OFFLINE"
                      ? "bg-muted-foreground/40"
                      : presence.status === "IDLE"
                        ? "bg-warning"
                        : "bg-success",
                  )}
                />
                {presence.status === "OFFLINE" ? (
                  <span className="text-muted-foreground" suppressHydrationWarning>
                    Son görülme {relativeTime(presence.since, data.now)}
                  </span>
                ) : (
                  <span>
                    Şu an {AT[presence.screen]} <span className="text-muted-foreground">· {presence.detail}</span>
                  </span>
                )}
              </p>
            )}
          </div>
          <div className="flex gap-2 lg:self-start">
            <Link
              href={`/sohbet?k=dm-${user.id}`}
              className="flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-medium text-brand-foreground shadow-[0_8px_20px_-8px_var(--primary)]"
              style={{ background: "linear-gradient(135deg, var(--sunset-2), var(--sunset-1))" }}
            >
              <MessageCircle className="size-4" /> Mesaj
            </Link>
          </div>
        </div>
        <div className="relative mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat icon={Flame} label="Günlük seri" value={`${heat.streak} gün`} accent />
          <Stat icon={Trophy} label="En uzun seri" value={`${heat.longest} gün`} />
          <Stat icon={Footprints} label="Son 6 ayda iz" value={heat.total} />
          <Stat icon={CalendarCheck} label="Aktif gün" value={heat.active} />
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader
            title="Günce izi"
            icon={Footprints}
            action={<span className="text-xs text-muted-foreground">Son 6 ay</span>}
          />
          <div className="px-5 pb-5">
            <YearHeat days={heat.days} mobileMonths={3} />
            <div className="mt-5 grid grid-cols-3 gap-2 text-center">
              <Fact label="En iyi ay" value={facts.bestMonth} sub={`${facts.bestTotal} iz`} />
              <Fact label="En yoğun gün" value={facts.busiestDay} />
              <Fact label="Aktif gün ortalaması" value={`${facts.avg} iz`} />
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">
                Her kare bir gün: girilen rapor ve tamamlanan görevler. Ay adının yanında o ayın toplamı.
              </p>
              <Legend />
            </div>
          </div>
        </Card>
        <Card className="lg:col-span-4">
          <CardHeader title="Verimli saatler" icon={Clock} />
          <div className="px-5 pb-5">
            <p className="mb-4 text-sm">
              En çok iş <span className="font-semibold text-primary">{peakOf(heat.hours)}</span> kapanıyor.
            </p>
            <HourHeat hours={heat.hours} />
            <p className="mt-3 text-xs text-muted-foreground">Rapor ve görev kapanış saatlerinden hesaplanır.</p>
          </div>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader title="Son raporlar" icon={CalendarCheck} />
          <ul className="divide-y divide-border px-5 pb-3">
            {data.reports.map((r) => (
              <li key={r.id} className="py-3.5">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span suppressHydrationWarning>{relativeTime(r.createdAt, data.now)}</span>
                  {r.status === "APPROVED" && <Badge tone="success">Onaylandı</Badge>}
                  {r.status === "SUBMITTED" && <Badge tone="primary">Bekliyor</Badge>}
                  {r.status === "CHANGES_REQUESTED" && <Badge tone="danger">Düzeltme</Badge>}
                </div>
                <p className="mt-1 line-clamp-2 text-sm">{r.content}</p>
              </li>
            ))}
            {!data.reports.length && <li className="py-6 text-sm text-muted-foreground">Henüz rapor yok.</li>}
          </ul>
        </Card>
        <Card className="lg:col-span-5">
          <CardHeader title="Projeler ve görevler" icon={SCREENS.projeler.icon} />
          <div className="space-y-4 px-5 pb-5">
            <div className="flex gap-3">
              <div className="flex-1 rounded-xl bg-muted/60 p-3">
                <p className="font-display text-xl font-semibold">{open}</p>
                <p className="text-xs text-muted-foreground">Açık görev</p>
              </div>
              <div className="flex-1 rounded-xl bg-success/10 p-3">
                <p className="font-display text-xl font-semibold text-success">{done}</p>
                <p className="text-xs text-muted-foreground">Tamamlanan</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {data.projects.map((p) => (
                <Link
                  key={p.id}
                  href={`/projeler/${p.id}`}
                  className="flex h-8 items-center gap-2 rounded-full border border-border px-3 text-xs font-medium transition-colors hover:bg-muted"
                >
                  <ColorDot color={p.color} /> {p.name}
                </Link>
              ))}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
