"use client";

import { ChevronDown, Loader2, Search, X } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { Avatar } from "@/components/ui/avatar";
import { foldTr } from "@/features/handbook/types";
import { cn } from "@/lib/utils";
import { loadTeamLeaves } from "../actions";
import type { TeamLeave, TeamStatus } from "../server";
import { daysLabel, kindOf, rangeLabel, STATUS_LABEL, type Leave } from "../types";
import { LeaveStamp } from "./petition";

type Page = { rows: TeamLeave[]; total: number; all: number };

const STATUSES: { id: TeamStatus; label: string }[] = [
  { id: "ALL", label: "Hepsi" },
  { id: "APPROVED", label: "Onaylanan" },
  { id: "REJECTED", label: "Geri çevrilen" },
  { id: "PENDING", label: "Bekleyen" },
];

/** Kısa satır: tür, günler, durum damgası. Dokununca kâğıt açılır. */
export function LeaveRow({ l, who, onOpen }: { l: Leave; who?: string; onOpen: () => void }) {
  const k = kindOf(l.kind);
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className={cn(
          "-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-xl px-2 py-3 text-left transition-colors hover:bg-muted/50",
          l.status === "CANCELLED" && "opacity-60",
        )}
      >
        {who ? (
          <Avatar name={who} size="sm" />
        ) : (
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-base" aria-hidden>
            {k.emoji}
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">
            {who ? `${who} · ` : ""}
            {rangeLabel(l)}
          </span>
          <span className="block truncate text-xs text-muted-foreground">
            {k.label} · {daysLabel(l.days)}
          </span>
        </span>
        <LeaveStamp status={l.status} className="shrink-0 text-[10px]" />
      </button>
    </li>
  );
}

/**
 * Ekibin izinleri (patron / müdür): arama ve durum süzgeci SUNUCUDA çalışır, liste 10'ar 10'ar gelir.
 * Tarayıcı ekibin bütün geçmişini hiç almaz; "Daha eskileri göster" bir sonraki sayfayı ister.
 * `fresh`: bu oturumda karar verilen dilekçeler (sunucu sayfasını beklemeden en üste eklenir).
 */
export function TeamLeaves({
  initial,
  fresh,
  onOpen,
}: {
  initial: Page;
  fresh: TeamLeave[];
  onOpen: (l: TeamLeave) => void;
}) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<TeamStatus>("ALL");
  const [page, setPage] = useState<Page>(initial);
  const [error, setError] = useState(false);
  const [loading, startLoading] = useTransition();
  const [more, startMore] = useTransition();
  const seq = useRef(0);
  const first = useRef(true);

  // Arama ya da süzgeç değişince ilk sayfa yeniden istenir (yazarken 250 ms bekler)
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const n = ++seq.current;
    const t = window.setTimeout(
      () =>
        startLoading(async () => {
          const r = await loadTeamLeaves({ q, status }).catch(() => null);
          if (n !== seq.current) return;
          if (!r || !r.ok) return setError(true);
          setError(false);
          setPage({ rows: r.rows, total: r.total, all: r.all });
        }),
      q ? 250 : 0,
    );
    return () => window.clearTimeout(t);
  }, [q, status]);

  const loadMore = () =>
    startMore(async () => {
      const n = seq.current;
      const r = await loadTeamLeaves({ q, status, offset: page.rows.length }).catch(() => null);
      if (n !== seq.current) return;
      if (!r || !r.ok) return setError(true);
      setError(false);
      setPage((p) => {
        const have = new Set(p.rows.map((x) => x.id));
        return { rows: [...p.rows, ...r.rows.filter((x) => !have.has(x.id))], total: r.total, all: r.all };
      });
    });

  // Bu oturumda karar verilenler: aynı süzgeçten geçiyorsa en üstte
  const needle = foldTr(q.trim());
  const freshShown = fresh.filter(
    (l) =>
      !page.rows.some((x) => x.id === l.id) &&
      (status === "ALL" || l.status === status) &&
      (!needle ||
        foldTr(
          [l.who, kindOf(l.kind).label, kindOf(l.kind).short, STATUS_LABEL[l.status], rangeLabel(l)].join(" "),
        ).includes(needle)),
  );
  const rows = [...freshShown, ...page.rows];
  const total = page.total + freshShown.length;
  const all = page.all + fresh.filter((l) => !page.rows.some((x) => x.id === l.id)).length;
  const filtered = !!needle || status !== "ALL";
  const left = total - rows.length;

  return (
    <section aria-labelledby="ekip-baslik">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="ekip-baslik" className="font-display text-lg font-semibold tracking-tight">
          Ekibin izinleri
        </h2>
        {all > 0 && (
          <p className="text-xs text-muted-foreground tabular-nums" aria-live="polite">
            {filtered ? `${total} sonuç` : `${all} dilekçe`}
            {rows.length < total && ` · ${rows.length} tanesi gösteriliyor`}
          </p>
        )}
      </div>

      {all > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="relative flex h-9 min-w-[12rem] grow basis-52 items-center sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3.5 size-4 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Kişi, tür ya da ay ara…"
              aria-label="Ekibin izinlerinde ara"
              className="h-9 w-full rounded-full border border-border bg-card pr-9 pl-10 text-sm outline-none focus:ring-2 focus:ring-ring/40"
            />
            {loading ? (
              <Loader2 className="absolute right-3 size-4 animate-spin text-muted-foreground" aria-hidden />
            ) : (
              q && (
                <button
                  type="button"
                  aria-label="Aramayı temizle"
                  onClick={() => setQ("")}
                  className="absolute right-1.5 grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-muted"
                >
                  <X className="size-4" />
                </button>
              )
            )}
          </label>
          <div
            role="radiogroup"
            aria-label="Durum"
            className="flex h-9 max-w-full items-center gap-0.5 overflow-x-auto rounded-full border border-border bg-card p-0.5"
          >
            {STATUSES.map((s) => (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={status === s.id}
                onClick={() => setStatus(s.id)}
                className={cn(
                  "flex h-full shrink-0 items-center rounded-full px-3 text-xs whitespace-nowrap transition-colors",
                  status === s.id
                    ? "bg-foreground font-medium text-background"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {rows.length ? (
        <ul className={cn("mt-2 divide-y divide-border/70 transition-opacity", loading && "opacity-60")}>
          {rows.map((l) => (
            <LeaveRow key={l.id} l={l} who={l.who} onOpen={() => onOpen(l)} />
          ))}
        </ul>
      ) : all === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">Ekipten henüz dilekçe gelmedi.</p>
      ) : (
        !loading && (
          <div className="mt-4 text-sm text-muted-foreground">
            {needle ? <>“{q.trim()}” ile eşleşen dilekçe yok.</> : "Bu durumda dilekçe yok."}{" "}
            <button
              type="button"
              onClick={() => {
                setQ("");
                setStatus("ALL");
              }}
              className="font-medium text-primary hover:underline"
            >
              Süzgeci kaldır
            </button>
          </div>
        )
      )}

      {error && (
        <p className="mt-3 text-sm text-muted-foreground">Liste yüklenemedi; bağlantını kontrol edip tekrar dene.</p>
      )}

      {left > 0 && (
        <button
          type="button"
          onClick={loadMore}
          disabled={more}
          className="group mt-3 flex w-full items-center gap-3 text-xs text-muted-foreground transition-colors hover:text-foreground disabled:opacity-70"
        >
          <span className="h-px flex-1 bg-border" />
          <span className="flex items-center gap-1.5 font-medium">
            {more ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <ChevronDown className="size-3.5 transition-transform group-hover:translate-y-0.5" />
            )}
            Daha eskileri göster · {left}
          </span>
          <span className="h-px flex-1 bg-border" />
        </button>
      )}
      {left === 0 && rows.length > 10 && (
        <p className="mt-3 text-center text-xs text-muted-foreground">Hepsi bu kadar.</p>
      )}
    </section>
  );
}
