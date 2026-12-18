"use client";

import { Search } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import type { Flow, OptionResult, QResult } from "../server";
import { END, SCALE_LABELS, fold } from "../types";
import { Face } from "./bits";

/*
 * Sonuç grafikleri — tek seri, tek renk (primary; açık ve koyu temada dataviz denetiminden geçti).
 * İnce işaretler, uçta 4px yuvarlak, taban kare. Değer çubuğun ucunda; kişi sayısı ipucunda ve tablo görünümünde.
 * Kimlik hiçbir zaman yalnızca renkle verilmez: her çubuğun adı yanında yazılı.
 */

type People = Map<string, { name: string; avatar?: string }>;
const pct = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0);

/** Üzerine gelince / odaklanınca küçük bilgi balonu */
function Tip({ show, children, className }: { show: boolean; children: React.ReactNode; className?: string }) {
  return (
    <span
      role="tooltip"
      className={cn(
        "pointer-events-none absolute z-20 rounded-lg border border-border bg-popover px-2.5 py-1.5 text-xs whitespace-nowrap text-popover-foreground shadow-lg transition-opacity duration-150",
        show ? "opacity-100" : "opacity-0",
        className,
      )}
    >
      {children}
    </span>
  );
}

/* ─── Seçenek çubukları ─────────────────────────────────── */

export function OptionBars({
  options,
  answered,
  people,
}: {
  options: OptionResult[];
  answered: number;
  people: People;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const max = Math.max(1, ...options.map((o) => o.count));
  return (
    <ul className="space-y-3.5">
      {options.map((o) => {
        const p = pct(o.count, answered);
        const lead = o.count === max && o.count > 0;
        const on = hover === o.id;
        return (
          <li
            key={o.id}
            tabIndex={0}
            onPointerEnter={() => setHover(o.id)}
            onPointerLeave={() => setHover(null)}
            onFocus={() => setHover(o.id)}
            onBlur={() => setHover(null)}
            aria-label={`${o.label}: ${o.count} kişi, yüzde ${p}`}
            className="group relative rounded-md outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className={cn("min-w-0", lead ? "font-medium" : "text-muted-foreground")}>{o.label}</span>
              {o.voters && o.voters.length > 0 && (
                <span className="flex shrink-0 -space-x-1.5" aria-hidden>
                  {o.voters.slice(0, 5).map((id) => {
                    const u = people.get(id);
                    return u ? (
                      <Avatar key={id} name={u.name} avatar={u.avatar} size="xs" className="ring-2 ring-card" />
                    ) : null;
                  })}
                </span>
              )}
            </div>
            <div className="relative mt-1.5 flex h-3 items-center">
              <div
                className={cn("h-2.5 rounded-r-[4px] bg-primary transition-opacity", on ? "opacity-80" : "")}
                style={{ width: `${o.count ? Math.max(1.5, (o.count / Math.max(1, answered)) * 88) : 0}%` }}
              />
              <span
                className={cn(
                  "ml-2 text-xs tabular-nums",
                  lead ? "font-semibold text-foreground" : "text-muted-foreground",
                )}
              >
                %{p}
              </span>
              <Tip show={on} className="bottom-full left-0 mb-1.5">
                <strong className="font-semibold">{o.count} kişi</strong>
                <span className="text-muted-foreground"> · {o.label}</span>
                {o.voters && o.voters.length > 0 && (
                  <span className="block max-w-64 truncate text-muted-foreground">
                    {o.voters
                      .map((id) => people.get(id)?.name.split(" ")[0])
                      .filter(Boolean)
                      .join(", ")}
                  </span>
                )}
              </Tip>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/* ─── Ölçek / NPS sütunları ─────────────────────────────── */

export function Columns({ q }: { q: QResult }) {
  const [hover, setHover] = useState<number | null>(null);
  const dist = q.dist ?? [];
  const max = Math.max(1, ...dist.map((d) => d.count));
  const lo = dist[0]?.value ?? 0;
  const n = dist.length;
  const nps = q.kind === "nps";
  const avgAt = typeof q.avg === "number" ? ((q.avg - lo + 0.5) / n) * 100 : null;
  return (
    <div>
      <div className="relative">
        {/* Ortalama: kesikli referans çizgisi, adı ve sayısı üstünde */}
        {avgAt !== null && (
          <div className="pointer-events-none absolute inset-y-0 z-10" style={{ left: `${avgAt}%` }} aria-hidden>
            <div className="absolute top-5 bottom-0 border-l-[1.5px] border-dashed border-muted-foreground/70" />
            <span className="absolute top-0 -translate-x-1/2 text-[11px] whitespace-nowrap text-muted-foreground">
              ort. {String(q.avg).replace(".", ",")}
            </span>
          </div>
        )}
        <div className="flex h-40 items-end gap-[2px] border-b border-border pt-6" role="list" aria-label="Dağılım">
          {dist.map((d) => {
            const on = hover === d.value;
            const label = nps ? String(d.value) : `${d.value} · ${SCALE_LABELS[d.value - 1]}`;
            return (
              <div
                key={d.value}
                role="listitem"
                tabIndex={0}
                aria-label={`${label}: ${d.count} kişi`}
                onPointerEnter={() => setHover(d.value)}
                onPointerLeave={() => setHover(null)}
                onFocus={() => setHover(d.value)}
                onBlur={() => setHover(null)}
                className="relative flex h-full flex-1 items-end justify-center rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              >
                <div
                  className={cn("w-full max-w-6 rounded-t-[4px] bg-primary transition-opacity", on && "opacity-80")}
                  style={{ height: d.count ? `${Math.max(3, (d.count / max) * 100)}%` : 0 }}
                />
                {d.count === max && d.count > 0 && (
                  <span
                    className="absolute text-[11px] font-semibold tabular-nums"
                    style={{ bottom: `calc(${(d.count / max) * 100}% + 4px)` }}
                  >
                    {d.count}
                  </span>
                )}
                <Tip show={on} className="bottom-full left-1/2 mb-1 -translate-x-1/2">
                  <strong className="font-semibold">{d.count} kişi</strong>
                  <span className="text-muted-foreground"> · {label}</span>
                </Tip>
              </div>
            );
          })}
        </div>
      </div>
      {/* Eksen etiketleri */}
      <div className="mt-1.5 flex gap-[2px]" aria-hidden>
        {dist.map((d) => (
          <div key={d.value} className="flex flex-1 justify-center text-[11px] text-muted-foreground tabular-nums">
            {q.kind === "scale" && q.look !== "star" ? <Face value={d.value} className="size-5" /> : d.value}
          </div>
        ))}
      </div>
      {/* NPS kümeleri: renk yerine ayraçla */}
      {nps && q.nps && (
        <div className="mt-2 flex gap-[2px] text-[11px] text-muted-foreground" aria-hidden>
          {[
            { span: 7, label: "Eleştiren", n: q.nps.detractors },
            { span: 2, label: "Pasif", n: q.nps.passives },
            { span: 2, label: "Destekçi", n: q.nps.promoters },
          ].map((g) => (
            <div key={g.label} style={{ flex: g.span }} className="min-w-0">
              <div className="mx-1 h-1.5 rounded-b-sm border-x border-b border-border" />
              <p className="mt-1 truncate text-center">
                {g.label} <span className="font-medium text-foreground tabular-nums">{g.n}</span>
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─── Tablo görünümü (erişilebilir karşılık) ────────────── */

export function ResultTable({ q }: { q: QResult }) {
  const rows: [string, number][] = q.options
    ? q.options.map((o) => [o.label, o.count])
    : (q.dist ?? []).map((d) => [
        q.kind === "scale" ? `${d.value} · ${SCALE_LABELS[d.value - 1]}` : String(d.value),
        d.count,
      ]);
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b border-border text-left text-xs text-muted-foreground">
          <th className="py-1.5 font-normal">Yanıt</th>
          <th className="py-1.5 text-right font-normal">Kişi</th>
          <th className="py-1.5 text-right font-normal">Oran</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([label, n]) => (
          <tr key={label} className="border-b border-border/60 last:border-0">
            <td className="py-1.5">{label}</td>
            <td className="py-1.5 text-right tabular-nums">{n}</td>
            <td className="py-1.5 text-right text-muted-foreground tabular-nums">%{pct(n, q.answered)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/* ─── Yazılı yanıtlar ───────────────────────────────────── */

const CHUNK = 6;

export function TextAnswers({ texts, people }: { texts: { t: string; by?: string }[]; people: People }) {
  const [q, setQ] = useState("");
  const [shown, setShown] = useState(CHUNK);
  const f = fold(q.trim());
  const list = f ? texts.filter((x) => fold(x.t).includes(f)) : texts;
  if (!texts.length) return <p className="text-sm text-muted-foreground">Kimse yazmamış.</p>;
  return (
    <div>
      {texts.length > CHUNK && (
        <label className="relative mb-3 block max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setShown(CHUNK);
            }}
            placeholder="Yanıtlarda ara"
            aria-label="Yazılı yanıtlarda ara"
            className="h-9 w-full rounded-lg border border-border bg-transparent pr-3 pl-8 text-sm outline-none focus:border-primary/50"
          />
        </label>
      )}
      <ul className="space-y-2.5">
        {list.slice(0, shown).map((x, i) => {
          const u = x.by ? people.get(x.by) : undefined;
          return (
            <li key={i} className="flex gap-3 text-sm">
              {u ? (
                <Avatar name={u.name} avatar={u.avatar} size="xs" className="mt-0.5" />
              ) : (
                <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-primary/60" />
              )}
              <p className="min-w-0">
                <span className="text-foreground">“{x.t}”</span>
                {u && <span className="text-muted-foreground"> · {u.name.split(" ")[0]}</span>}
              </p>
            </li>
          );
        })}
      </ul>
      {list.length === 0 && <p className="text-sm text-muted-foreground">“{q}” geçen yanıt yok.</p>}
      {list.length > shown ? (
        <button
          type="button"
          onClick={() => setShown((s) => s + CHUNK)}
          className="mt-3 text-sm font-medium text-primary hover:underline"
        >
          {list.length - shown} yanıt daha
        </button>
      ) : (
        list.length > CHUNK && <p className="mt-3 text-xs text-muted-foreground">Hepsi bu kadar</p>
      )}
    </div>
  );
}

/* ─── Yollar: koşullu akışta kim nereye gitti ───────────── */

export function Paths({
  flows,
  questions,
}: {
  flows: Flow[];
  questions: { id: string; title: string; branching: boolean }[];
}) {
  const idx = new Map(questions.map((q, i) => [q.id, i]));
  const branching = questions.filter((q) => q.branching && flows.filter((f) => f.from === q.id).length > 0);
  if (!branching.length) return null;
  return (
    <div className="space-y-6">
      {branching.map((q) => {
        const out = flows.filter((f) => f.from === q.id).sort((a, b) => b.count - a.count);
        const total = out.reduce((s, f) => s + f.count, 0);
        return (
          <div key={q.id}>
            <p className="text-sm">
              <span className="text-muted-foreground tabular-nums">{idx.get(q.id)! + 1}.</span> {q.title}
            </p>
            <ul className="mt-2 space-y-2 border-l border-border pl-4">
              {out.map((f) => {
                const to = f.to === END ? null : idx.get(f.to);
                return (
                  <li key={f.to} className="relative">
                    <span aria-hidden className="absolute top-2.5 -left-4 h-px w-3 bg-border" />
                    <p className="text-sm">
                      <span className="text-muted-foreground">→ </span>
                      {to === null || to === undefined ? "Bitiş" : `${to + 1}. ${questions[to].title}`}
                    </p>
                    <div className="mt-1 flex items-center gap-2">
                      <div
                        className="h-2 rounded-r-[4px] bg-primary"
                        style={{ width: `${Math.max(3, (f.count / total) * 75)}%` }}
                      />
                      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{f.count} kişi</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
