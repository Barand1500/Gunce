"use client";

import { Download, History, Lock, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { useNow } from "@/hooks/use-now";
import { Button } from "@/components/ui/button";
import { Select, type SelectOption } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useAudit, type AuditEntry } from "@/stores/audit";
import { GROUP_OF, GROUPS, ICON, dayHeader, timeOf, toCsv, toneOf, VERB, type AuditGroup } from "../describe";

const PAGE = 60;

/** Ayarlar › İşlem geçmişi — kim, neyi, ne zaman değiştirdi (yalnızca patron görür). */
export function AuditLog({ now }: { now: string }) {
  const entries = useAudit((s) => s.entries);
  const people = useAudit((s) => s.people);
  const clock = useNow(now);
  const [who, setWho] = useState("all");
  const [group, setGroup] = useState<AuditGroup | "all">("all");
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(PAGE);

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

  const days = useMemo(() => {
    const out: { label: string; items: AuditEntry[] }[] = [];
    for (const e of filtered.slice(0, limit)) {
      const label = dayHeader(e.at, clock);
      const last = out.at(-1);
      if (last?.label === label) last.items.push(e);
      else out.push({ label, items: [e] });
    }
    return out;
  }, [filtered, limit, clock]);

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
    <div className="space-y-5" data-audit-log>
      <div className="grid gap-2 sm:grid-cols-[1fr_1fr] xl:grid-cols-[1.4fr_1fr_1fr_auto]">
        <label className="relative flex h-11 items-center rounded-xl border border-input bg-card/70 transition-colors focus-within:border-primary sm:col-span-2 xl:col-span-1">
          <Search className="ml-3.5 size-4 shrink-0 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setLimit(PAGE);
            }}
            placeholder="Kayıtlarda ara…"
            aria-label="Kayıtlarda ara"
            className="h-full w-full bg-transparent px-3 text-sm outline-none placeholder:text-muted-foreground"
          />
        </label>
        <Select label="Kişi" value={who} onChange={(v) => (setWho(v), setLimit(PAGE))} options={personOptions} />
        <Select
          label="İşlem türü"
          value={group}
          onChange={(v) => (setGroup(v), setLimit(PAGE))}
          options={groupOptions}
        />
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
          {filtered.length > limit && (
            <div className="text-center">
              <Button variant="ghost" size="sm" onClick={() => setLimit((l) => l + PAGE)}>
                Daha fazla göster ({filtered.length - limit})
              </Button>
            </div>
          )}
        </div>
      )}

      <p className="flex items-start gap-2 rounded-xl bg-muted/60 px-3.5 py-3 text-xs text-muted-foreground">
        <Lock className="mt-0.5 size-3.5 shrink-0" />
        Şimdilik bu tarayıcıda tutuluyor (son 1000 kayıt). Gerçek sistemde kayıtlar sunucuda saklanacak ve kimse —
        patron dahil — silemeyecek ya da değiştiremeyecek.
      </p>
    </div>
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
