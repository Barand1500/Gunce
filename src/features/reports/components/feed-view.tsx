"use client";

import { motion } from "motion/react";
import { Layers, PenLine, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { dayKey, dayLabel } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useModule } from "@/components/shell/shell-context";
import type { FeedData } from "@/server/repo";
import type { ReportStatus } from "@/server/types";
import { useMergedReports, useWorkspace } from "@/stores/workspace";
import { ReportCard } from "./report-card";

const FILTERS: { id: "ALL" | ReportStatus; label: string }[] = [
  { id: "ALL", label: "Tümü" },
  { id: "SUBMITTED", label: "Bekleyen" },
  { id: "APPROVED", label: "Onaylanan" },
  { id: "CHANGES_REQUESTED", label: "Düzeltme" },
];

export function FeedView({ data }: { data: FeedData }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const person = params.get("kisi");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("ALL");
  const openComposer = useWorkspace((s) => s.setComposer);
  const reports = useMergedReports(data.reports);
  const team = data.users.filter((u) => u.branchId === "nev");
  // Onay durumu filtreleri ve Hızlı onay yalnızca patron/müdür içindir
  const lead = data.viewer.role !== "EMPLOYEE";
  const quickApprove = useModule("onay");
  const filters = lead ? FILTERS : FILTERS.slice(0, 1);

  const visible = reports.filter((r) => (filter === "ALL" || r.status === filter) && (!person || r.userId === person));

  const groups = useMemo(() => {
    const map = new Map<string, typeof visible>();
    for (const r of visible) {
      const k = dayKey(r.createdAt);
      map.set(k, [...(map.get(k) ?? []), r]);
    }
    return [...map.values()];
  }, [visible]);

  const counts = Object.fromEntries(
    FILTERS.map((f) => [f.id, reports.filter((r) => f.id === "ALL" || r.status === f.id).length]),
  );

  const setPerson = (id: string | null) => {
    const sp = new URLSearchParams(params);
    if (id) sp.set("kisi", id);
    else sp.delete("kisi");
    router.replace(`${pathname}${sp.size ? `?${sp}` : ""}`, { scroll: false });
  };

  return (
    <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[1fr_280px]">
      <div className="min-w-0">
        {/* Filtreler */}
        <div className="sticky top-[4.5rem] z-20 -mx-4 bg-background/85 px-4 py-2 backdrop-blur-md lg:top-[5.25rem] lg:mx-0 lg:px-0">
          <div className="flex items-center gap-2">
            <div className="flex min-w-0 flex-1 scrollbar-none gap-1 overflow-x-auto">
              {filters.map((f) => (
                <button
                  key={f.id}
                  onClick={() => setFilter(f.id)}
                  className={cn(
                    "relative flex h-9 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors",
                    filter === f.id ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {filter === f.id && (
                    <motion.span
                      layoutId="feed-filter"
                      className="absolute inset-0 rounded-full bg-foreground"
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    />
                  )}
                  <span className={cn("relative", filter === f.id && "text-background")}>{f.label}</span>
                  <span
                    className={cn(
                      "relative font-mono text-[11px]",
                      filter === f.id ? "text-background/70" : "text-muted-foreground/70",
                    )}
                  >
                    {counts[f.id]}
                  </span>
                </button>
              ))}
            </div>
            {lead && quickApprove && (
              <Link
                href="/onay"
                aria-label="Hızlı onay"
                className="flex h-9 shrink-0 items-center gap-2 rounded-full border border-border bg-card px-3 text-sm font-medium transition-colors hover:bg-muted sm:px-4"
              >
                <Layers className="size-4 text-primary" />
                <span className="hidden sm:inline">Hızlı onay</span>
              </Link>
            )}
            <button
              onClick={() => openComposer(true)}
              className="shadow-soft hidden h-9 shrink-0 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-medium transition-colors hover:border-primary hover:text-primary sm:flex"
            >
              <PenLine className="size-4" />
              Rapor yaz
            </button>
          </div>
          {/* Mobil kişi filtresi */}
          <div className="mt-2 flex scrollbar-none gap-2 overflow-x-auto p-1 lg:hidden">
            {team.map((u) => (
              <button
                key={u.id}
                onClick={() => setPerson(person === u.id ? null : u.id)}
                className={cn("shrink-0 rounded-full transition-opacity", person && person !== u.id && "opacity-35")}
              >
                <Avatar name={u.name} size="sm" />
              </button>
            ))}
          </div>
        </div>

        {person && (
          <div className="mt-3 flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">Kişi:</span>
            <button
              onClick={() => setPerson(null)}
              className="flex items-center gap-1.5 rounded-full bg-primary/12 px-3 py-1 font-medium text-primary"
            >
              {data.users.find((u) => u.id === person)?.name}
              <X className="size-3.5" />
            </button>
          </div>
        )}

        <div className="mt-4 space-y-8">
          {groups.length === 0 && <p className="py-20 text-center text-muted-foreground">Bu filtrede rapor yok.</p>}
          {groups.map((g) => (
            <section key={g[0].id}>
              <div className="mb-3 flex items-center gap-3">
                <h2 className="font-display text-lg font-semibold tracking-tight capitalize" suppressHydrationWarning>
                  {dayLabel(g[0].createdAt, data.now)}
                </h2>
                <span className="h-px flex-1 bg-border" />
                <span className="font-mono text-xs text-muted-foreground">{g.length} rapor</span>
              </div>
              <div className="space-y-4">
                {g.map((r, i) => (
                  <ReportCard
                    key={r.id}
                    report={r}
                    users={data.users}
                    projects={data.projects}
                    viewer={data.viewer}
                    now={data.now}
                    index={i}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>

      {/* Masaüstü yan panel: kişiler */}
      <aside className="hidden lg:block">
        <div className="shadow-soft sticky top-[5.5rem] rounded-2xl border border-border bg-card p-4">
          <p className="px-2 pb-2 font-mono text-[10px] tracking-[0.2em] text-muted-foreground/80 uppercase">Ekip</p>
          {team.map((u) => {
            const count = reports.filter((r) => r.userId === u.id).length;
            const active = person === u.id;
            return (
              <button
                key={u.id}
                onClick={() => setPerson(active ? null : u.id)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors",
                  active ? "bg-primary/10" : "hover:bg-muted/60",
                )}
              >
                <Avatar name={u.name} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{u.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{u.title}</p>
                </div>
                <span className="font-mono text-xs text-muted-foreground">{count}</span>
              </button>
            );
          })}
        </div>
      </aside>
    </div>
  );
}
