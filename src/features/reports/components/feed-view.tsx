"use client";

import { motion } from "motion/react";
import { Layers, PenLine, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Mascot } from "@/features/tour/mascot";
import { dayKey, dayLabel, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { FeedData } from "@/server/repo";
import type { ReportStatus } from "@/server/types";
import { useMergedReports, useWorkspace } from "@/stores/workspace";
import { FeedArticle } from "./feed-article";
import { dayHeadline, issueNo, weight } from "./gazette";

const FILTERS: { id: "ALL" | ReportStatus; label: string }[] = [
  { id: "ALL", label: "Tümü" },
  { id: "SUBMITTED", label: "Bekleyen" },
  { id: "APPROVED", label: "Onaylanan" },
  { id: "CHANGES_REQUESTED", label: "Düzeltme" },
];

/** Gazete başlığı (künye): sayı, tarih, şehirler */
function Masthead({ now, count }: { now: string; count: number }) {
  const date = formatDate(now, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return (
    <header className="text-center">
      <div className="flex items-center justify-between gap-3 font-mono text-[10px] tracking-[0.22em] text-muted-foreground uppercase">
        <span suppressHydrationWarning>Sayı {issueNo(now)}</span>
        <span className="hidden sm:inline">Nevşehir · Antalya</span>
        <span>{count} haber</span>
      </div>
      <div className="mt-2 border-t-[3px] border-double border-foreground/70" />
      <motion.h1
        initial={{ opacity: 0, letterSpacing: "0.04em" }}
        animate={{ opacity: 1, letterSpacing: "-0.01em" }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        className="py-3 font-serif text-[2.9rem] leading-none text-foreground sm:py-4 sm:text-[4.6rem] xl:text-[5.4rem]"
      >
        Günce Gazetesi
      </motion.h1>
      <div className="border-t border-foreground/70" />
      <div className="flex items-center justify-between gap-3 py-1.5 text-xs text-muted-foreground">
        <span className="capitalize" suppressHydrationWarning>
          {date}
        </span>
        <span className="hidden font-serif text-[15px] italic md:inline">“Her gün, bir iz.”</span>
        <span className="hidden sm:inline">Fiyatı: bir gülümseme</span>
      </div>
      <div className="border-t-[3px] border-double border-foreground/70" />
    </header>
  );
}

export function FeedView({ data }: { data: FeedData }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const person = params.get("kisi");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("ALL");
  const openComposer = useWorkspace((s) => s.setComposer);
  const reports = useMergedReports(data.reports);
  const team = data.users.filter((u) => u.branchId === "nev");

  const visible = reports.filter((r) => (filter === "ALL" || r.status === filter) && (!person || r.userId === person));

  const groups = useMemo(() => {
    const map = new Map<string, typeof visible>();
    for (const r of visible) {
      const k = dayKey(r.createdAt);
      map.set(k, [...(map.get(k) ?? []), r]);
    }
    return [...map.values()].map((list) => {
      // Manşet: günün en dolu raporu; kalanlar saat sırasıyla
      const lead = [...list].sort((a, b) => weight(b) - weight(a))[0];
      return { list, lead, rest: list.filter((r) => r !== lead), ...dayHeadline(list, data.projects) };
    });
  }, [visible, data.projects]);

  const counts = Object.fromEntries(
    FILTERS.map((f) => [f.id, reports.filter((r) => f.id === "ALL" || r.status === f.id).length]),
  );

  const setPerson = (id: string | null) => {
    const sp = new URLSearchParams(params);
    if (id) sp.set("kisi", id);
    else sp.delete("kisi");
    router.replace(`${pathname}${sp.size ? `?${sp}` : ""}`, { scroll: false });
  };

  const props = { users: data.users, projects: data.projects, viewer: data.viewer, now: data.now };

  return (
    <div className="grid gap-x-10 lg:grid-cols-[minmax(0,1fr)_15rem]">
      <div className="min-w-0">
        <Masthead now={data.now} count={reports.length} />

        {/* Bölümler (süzgeç) */}
        <div className="border-b border-border">
          <div className="flex items-center gap-2">
            <nav className="flex min-w-0 flex-1 scrollbar-none overflow-x-auto">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  onClick={() => setFilter(f.id)}
                  className={cn(
                    "relative flex h-11 shrink-0 items-center gap-1.5 px-3 font-mono text-[11px] font-semibold tracking-[0.14em] uppercase transition-colors first:pl-0",
                    filter === f.id ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {f.label}
                  <span className="font-normal tabular-nums opacity-60">{counts[f.id]}</span>
                  {filter === f.id && (
                    <motion.span
                      layoutId="gazette-filter"
                      className="absolute inset-x-3 -bottom-px h-[2px] bg-primary group-first:left-0"
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    />
                  )}
                </button>
              ))}
            </nav>
            <Link
              href="/onay"
              aria-label="Hızlı onay"
              className="flex h-8 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <Layers className="size-3.5 text-primary" />
              <span className="hidden sm:inline">Hızlı onay</span>
            </Link>
            <button
              onClick={() => openComposer(true)}
              className="hidden h-8 shrink-0 items-center gap-1.5 rounded-full bg-foreground px-3.5 text-xs font-semibold text-background transition-opacity hover:opacity-85 sm:flex"
            >
              <PenLine className="size-3.5" />
              Rapor yaz
            </button>
          </div>
          {/* Mobil: muhabir süzgeci */}
          <div className="flex scrollbar-none gap-2 overflow-x-auto pb-2 lg:hidden">
            {team.map((u) => (
              <button
                key={u.id}
                onClick={() => setPerson(person === u.id ? null : u.id)}
                aria-label={u.name}
                className={cn("shrink-0 rounded-full transition-opacity", person && person !== u.id && "opacity-35")}
              >
                <Avatar name={u.name} size="sm" />
              </button>
            ))}
          </div>
        </div>

        {person && (
          <div className="mt-3 flex items-center gap-2 text-sm">
            <span className="font-serif text-muted-foreground italic">Yalnızca şu muhabir:</span>
            <button
              onClick={() => setPerson(null)}
              className="flex items-center gap-1.5 rounded-full bg-primary/12 px-3 py-1 font-medium text-primary"
            >
              {data.users.find((u) => u.id === person)?.name}
              <X className="size-3.5" />
            </button>
          </div>
        )}

        {groups.length === 0 ? (
          <EmptyPaper filtered={filter !== "ALL" || !!person} onWrite={() => openComposer(true)} />
        ) : (
          <div className="mt-6 space-y-14">
            {groups.map((g, gi) => {
              const label = dayLabel(g.list[0].createdAt, data.now);
              const relative = label === "Bugün" || label === "Dün";
              return (
                <section key={g.lead.id}>
                  {/* Gün ayracı = manşet */}
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: "-40px" }}
                    transition={{ duration: 0.5 }}
                    className="border-t-2 border-foreground pt-2.5"
                  >
                    <div className="flex items-center gap-3 font-mono text-[10px] font-semibold tracking-[0.22em] text-muted-foreground uppercase">
                      <span className={cn(relative && "text-primary")} suppressHydrationWarning>
                        {relative ? label : "Arşiv"}
                      </span>
                      <span>·</span>
                      <span suppressHydrationWarning>Sayı {issueNo(g.list[0].createdAt)}</span>
                      <span className="h-px flex-1 bg-border" />
                      <span>{g.list.length} haber</span>
                    </div>
                    <p
                      className="mt-2 font-serif text-[1.5rem] leading-none text-muted-foreground italic sm:text-[1.75rem]"
                      suppressHydrationWarning
                    >
                      {formatDate(g.list[0].createdAt, { day: "numeric", month: "long" })}{" "}
                      <span className="capitalize">{formatDate(g.list[0].createdAt, { weekday: "long" })}</span>
                    </p>
                    <h2 className="mt-1.5 font-display text-[1.35rem] leading-tight font-semibold tracking-tight text-balance sm:text-[1.7rem]">
                      {g.headline}
                    </h2>
                    {g.deck.length > 0 && <p className="mt-1 text-sm text-muted-foreground">{g.deck.join(" · ")}</p>}
                  </motion.div>

                  <div className="mt-5 border-b border-border pb-6">
                    <FeedArticle report={g.lead} lead index={0} {...props} />
                  </div>

                  {g.rest.length > 0 && (
                    <div className="mt-6 columns-1 gap-x-10 [column-rule:1px_solid_var(--border)] md:columns-2 2xl:columns-3">
                      {g.rest.map((r, i) => (
                        <FeedArticle key={r.id} report={r} index={i + 1 + gi} {...props} />
                      ))}
                    </div>
                  )}
                </section>
              );
            })}
            <p className="pb-4 text-center font-serif text-muted-foreground italic">— Son sayfa —</p>
          </div>
        )}
      </div>

      {/* Masaüstü yan sütun: muhabirler */}
      <aside className="hidden lg:block">
        <div className="sticky top-[5.5rem] border-l border-border pl-6">
          <p className="font-mono text-[10px] font-semibold tracking-[0.22em] text-muted-foreground uppercase">Ekip</p>
          <p className="mt-1 font-serif text-[1.6rem] leading-none">Muhabirler</p>
          <div className="mt-2 border-t-[3px] border-double border-foreground/60" />
          <ul className="mt-1">
            {team.map((u) => {
              const count = reports.filter((r) => r.userId === u.id).length;
              const active = person === u.id;
              return (
                <li key={u.id} className="border-b border-border last:border-b-0">
                  <button
                    onClick={() => setPerson(active ? null : u.id)}
                    className="group flex w-full items-center gap-2.5 py-2.5 text-left"
                  >
                    <Avatar
                      name={u.name}
                      size="sm"
                      className={cn("transition-transform group-hover:-rotate-6", active && "ring-2 ring-primary")}
                    />
                    <span className="min-w-0 flex-1 leading-tight">
                      <span
                        className={cn("block truncate text-sm", active ? "font-semibold text-primary" : "font-medium")}
                      >
                        {u.name}
                      </span>
                      <span className="block truncate text-[11px] text-muted-foreground">{u.title}</span>
                    </span>
                    <span className="font-serif text-lg text-muted-foreground tabular-nums">{count}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 font-serif text-[13px] leading-snug text-muted-foreground italic">
            Her rapor bir haber. Bir muhabire dokun, yalnız onun yazdıklarını oku.
          </p>
        </div>
      </aside>
    </div>
  );
}

function EmptyPaper({ filtered, onWrite }: { filtered: boolean; onWrite: () => void }) {
  return (
    <div className="flex flex-col items-center py-16 text-center">
      <div className="relative">
        <Mascot mood={filtered ? "wink" : "wave"} size={92} />
      </div>
      <p className="mt-5 font-serif text-[2rem] leading-none">
        {filtered ? "Bu bölümde haber yok" : "Bugün henüz haber yok"}
      </p>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">
        {filtered
          ? "Süzgeci değiştir ya da tüm haberlere dön."
          : "Gazetenin ilk haberini sen yaz: bugün ne yaptın, kısa bir not yeter."}
      </p>
      {!filtered && (
        <button
          onClick={onWrite}
          className="mt-5 flex h-10 items-center gap-2 rounded-full bg-foreground px-5 text-sm font-semibold text-background"
        >
          <PenLine className="size-4" />
          Rapor yaz
        </button>
      )}
    </div>
  );
}
