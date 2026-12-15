"use client";

import { ChevronLeft, ChevronRight, Download, History, Search } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { useNow } from "@/hooks/use-now";
import { Button } from "@/components/ui/button";
import { Select, type SelectOption } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useAudit, type AuditEntry } from "@/stores/audit";
import { GROUP_OF, GROUPS, ICON, dayHeader, timeOf, toCsv, toneOf, VERB, type AuditGroup } from "../describe";

const PAGE = 25;

/** Ayarlar › İşlem geçmişi — kim, neyi, ne zaman değiştirdi (yalnızca patron görür). */
export function AuditLog({ now }: { now: string }) {
  const entries = useAudit((s) => s.entries);
  const people = useAudit((s) => s.people);
  const clock = useNow(now);
  const [who, setWho] = useState("all");
  const [group, setGroup] = useState<AuditGroup | "all">("all");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const top = useRef<HTMLDivElement>(null);

  const name = (id: string) => people[id] ?? (id === "sistem" ? "Sistem" : "Bilinmeyen kişi");

  const personOptions: SelectOption[] = useMemo(() => {
    const ids = [...new Set(entries.map((e) => e.actorId))];
    return [
      { value: "all", label: "Herkes" },
      ...ids.map((id) => ({ value: id, label: people[id] ?? id })).sort((a, b) => a.label.localeCompare(b.label, "tr")),
    ];
  }, [entries, people]);

  const groupOptions: SelectOption<AuditGroup | "all">[] = [
    { value: "all", label: "Tüm işlemler" },
    ...GROUPS.map((g) => ({ value: g.id, label: g.label })),
  ];

  const filtered = useMemo(() => {
    const needle = q.trim().toLocaleLowerCase("tr");
    return entries.filter(
      (e) =>
        (who === "all" || e.actorId === who) &&
        (group === "all" || GROUP_OF[e.entity.type] === group) &&
        (!needle ||
          [e.entity.name, VERB[e.action], people[e.actorId] ?? "", ...e.details].some((t) =>
            t.toLocaleLowerCase("tr").includes(needle),
          )),
    );
  }, [entries, who, group, q, people]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const current = Math.min(page, pages);
  const go = (n: number) => {
    setPage(n);
    const el = top.current;
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const days = useMemo(() => {
    const out: { label: string; items: AuditEntry[] }[] = [];
    for (const e of filtered.slice((current - 1) * PAGE, current * PAGE)) {
      const label = dayHeader(e.at, clock);
      const last = out.at(-1);
      if (last?.label === label) last.items.push(e);
      else out.push({ label, items: [e] });
    }
    return out;
  }, [filtered, current, clock]);

  const download = () => {
    const blob = new Blob([toCsv(filtered, name)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `islem-gecmisi-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div ref={top} className="scroll-mt-24 space-y-5" data-audit-log>
      <div className="grid gap-2 sm:grid-cols-[1fr_1fr] xl:grid-cols-[1.4fr_1fr_1fr_auto]">
        <label className="relative flex h-11 items-center rounded-xl border border-input bg-card/70 transition-colors focus-within:border-primary sm:col-span-2 xl:col-span-1">
          <Search className="ml-3.5 size-4 shrink-0 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Kayıtlarda ara…"
            aria-label="Kayıtlarda ara"
            className="h-full w-full bg-transparent px-3 text-sm outline-none placeholder:text-muted-foreground"
          />
        </label>
        <Select label="Kişi" value={who} onChange={(v) => (setWho(v), setPage(1))} options={personOptions} />
        <Select label="İşlem türü" value={group} onChange={(v) => (setGroup(v), setPage(1))} options={groupOptions} />
        <Button
          variant="outline"
          onClick={download}
          disabled={!filtered.length}
          className="h-11 sm:col-span-2 xl:col-span-1"
        >
          <Download /> CSV indir
        </Button>
      </div>

      <p className="text-xs text-muted-foreground" aria-live="polite">
        {filtered.length === entries.length
          ? `${entries.length} kayıt`
          : `${filtered.length} / ${entries.length} kayıt`}
      </p>

      {!filtered.length ? (
        <div className="grid place-items-center rounded-2xl border border-dashed border-border px-6 py-14 text-center">
          <span className="mb-3 grid size-12 place-items-center rounded-2xl bg-muted text-muted-foreground">
            <History className="size-5" />
          </span>
          <p className="font-medium">{entries.length ? "Bu filtreye uyan kayıt yok" : "Henüz kayıt yok"}</p>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            {entries.length
              ? "Filtreleri değiştirmeyi ya da aramayı temizlemeyi dene."
              : "Görev, proje, ekip, rapor, çizelge, dosya ve ayarlarda yapılan her değişiklik burada görünecek."}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {days.map((d) => (
            <section key={d.label}>
              <h3 className="mb-2 py-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                {d.label}
              </h3>
              <ol className="space-y-1">
                {d.items.map((e) => (
                  <AuditRow key={e.id} entry={e} actor={name(e.actorId)} />
                ))}
              </ol>
            </section>
          ))}
          {pages > 1 && <Pager page={current} pages={pages} total={filtered.length} onChange={go} />}
        </div>
      )}
    </div>
  );
}

/** 1 … 4 5 6 … 12 gibi kısa sayfa dizisi */
function pageList(page: number, pages: number): (number | "…")[] {
  const keep = new Set([1, pages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages));
  const out: (number | "…")[] = [];
  let prev = 0;
  for (const n of [...keep].sort((a, b) => a - b)) {
    if (n - prev === 2) out.push(n - 1);
    else if (n - prev > 2) out.push("…");
    out.push(n);
    prev = n;
  }
  return out;
}

function Pager({
  page,
  pages,
  total,
  onChange,
}: {
  page: number;
  pages: number;
  total: number;
  onChange: (n: number) => void;
}) {
  const from = (page - 1) * PAGE + 1;
  const to = Math.min(total, page * PAGE);
  const arrow =
    "grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-35";
  return (
    <nav
      aria-label="İşlem geçmişi sayfaları"
      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border/70 pt-4"
    >
      <p className="text-xs text-muted-foreground tabular-nums">
        <span className="font-semibold text-foreground">
          {from}–{to}
        </span>{" "}
        / {total} kayıt
      </p>
      <div className="flex items-center gap-0.5">
        <button
          type="button"
          aria-label="Önceki sayfa"
          className={arrow}
          disabled={page === 1}
          onClick={() => onChange(page - 1)}
        >
          <ChevronLeft className="size-4" />
        </button>
        {pageList(page, pages).map((n, i) =>
          n === "…" ? (
            <span key={`gap-${i}`} className="w-6 text-center text-xs text-muted-foreground">
              …
            </span>
          ) : (
            <button
              key={n}
              type="button"
              aria-label={`Sayfa ${n}`}
              aria-current={n === page ? "page" : undefined}
              onClick={() => onChange(n)}
              className={cn(
                "grid h-9 min-w-9 place-items-center rounded-full px-2 text-sm tabular-nums transition-colors",
                n === page
                  ? "bg-foreground font-semibold text-background"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {n}
            </button>
          ),
        )}
        <button
          type="button"
          aria-label="Sonraki sayfa"
          className={arrow}
          disabled={page === pages}
          onClick={() => onChange(page + 1)}
        >
          <ChevronRight className="size-4" />
        </button>
      </div>
    </nav>
  );
}

function AuditRow({ entry: e, actor }: { entry: AuditEntry; actor: string }) {
  const Icon = ICON[e.entity.type];
  return (
    <li className="group flex gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-muted/50" data-audit-row>
      <span className="relative shrink-0">
        <Avatar name={actor} size="sm" />
        <span
          className={cn(
            "absolute -right-1 -bottom-1 grid size-[18px] place-items-center rounded-full ring-2 ring-card",
            toneOf(e.action),
          )}
        >
          <Icon className="size-2.5" />
        </span>
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm leading-snug">
          <span className="font-medium">{actor}</span> <span className="text-muted-foreground">{VERB[e.action]}</span>
          <span className="text-muted-foreground"> · </span>
          <span className="font-medium break-words">{e.entity.name}</span>
        </p>
        {e.details.length > 0 && (
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {e.details.map((d, i) => (
              <li
                key={i}
                className="max-w-full truncate rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground"
                title={d}
              >
                {d}
              </li>
            ))}
          </ul>
        )}
      </div>
      <time dateTime={e.at} className="shrink-0 pt-0.5 text-xs text-muted-foreground tabular-nums">
        {timeOf(e.at)}
      </time>
    </li>
  );
}
