"use client";

import { motion } from "motion/react";
import { ArrowRight, Check, Lock, Plus, Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { buttonVariants } from "@/components/ui/button";
import { GuniEmpty } from "@/features/guni/empty";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { cn } from "@/lib/utils";
import { loadSurveys } from "../actions";
import type { SurveyRow, SurveysHome, Tab } from "../server";
import { minutesFor, timeLeft } from "../types";
import { shortDate } from "./bits";

const TABS: { id: Tab; label: string }[] = [
  { id: "inbox", label: "Yanıtladıkların" },
  { id: "sent", label: "Gönderdiklerin" },
  { id: "done", label: "Biten" },
];

/**
 * Anketler. Üstte seni bekleyen anketler, soru fişi gibi: ilk soru büyük yazılır (merak uyandırsın),
 * altında kim soruyor ve ne kadar sürer. Altta sekmeli liste: sunucuda aranır, parça parça yüklenir.
 */
export function SurveysView({ data }: { data: SurveysHome }) {
  const people = new Map(data.people.map((p) => [p.id, p]));
  const ro = data.viewOnly;
  const pending = data.pending;
  const subtitle = [
    pending.length ? `${pending.length} anket yanıtını bekliyor` : "Sana sorulan her şeyi yanıtladın",
    data.drafts ? `${data.drafts} taslak` : null,
  ].filter(Boolean);

  return (
    <div className="pb-12">
      <motion.header
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col gap-4 pt-2 sm:flex-row sm:items-end sm:justify-between lg:pt-0"
      >
        <div>
          <h1 className="font-display text-[2rem] leading-tight font-semibold tracking-tight lg:text-[2.75rem]">
            Anketler
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{subtitle.join(" · ")}</p>
        </div>
        {!ro && (
          <Link href="/anketler/yeni" className={cn(buttonVariants(), "self-start sm:self-auto")}>
            <Plus /> Anket oluştur
          </Link>
        )}
      </motion.header>

      {pending.length > 0 && (
        <section aria-labelledby="bekleyen" className="mt-8">
          <h2 id="bekleyen" className="sr-only">
            Seni bekleyen anketler
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {pending.map((s, i) => (
              <Slip key={s.id} s={s} i={i} author={people.get(s.authorId)} today={data.today} />
            ))}
          </div>
        </section>
      )}

      <List data={data} people={people} />
    </div>
  );
}

/** Soru fişi: solda delikli koçan (soru sayısı), sağda ilk soru */
function Slip({
  s,
  i,
  author,
  today,
}: {
  s: SurveysHome["pending"][number];
  i: number;
  author?: { name: string; avatar?: string };
  today: string;
}) {
  const reduce = useReducedMotion();
  const left = timeLeft(s.closesOn, today);
  const urgent = s.closesOn === today;
  return (
    <motion.div
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 14, rotate: i % 2 ? 0.6 : -0.6 }}
      animate={{ opacity: 1, y: 0, rotate: 0 }}
      transition={{ delay: 0.05 + Math.min(i, 6) * 0.06, type: "spring", stiffness: 260, damping: 24 }}
    >
      <Link
        href={`/anketler/${s.id}`}
        className="group shadow-soft relative flex h-full overflow-hidden rounded-2xl border border-border bg-card transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-lg"
      >
        {/* Koçan */}
        <div className="relative flex w-16 shrink-0 flex-col items-center justify-center gap-0.5 bg-primary/8 text-primary">
          <span className="font-display text-2xl leading-none font-semibold tabular-nums">{s.questions}</span>
          <span className="text-[11px]">soru</span>
          {/* Delikli kesik çizgisi */}
          <span
            aria-hidden
            className="absolute inset-y-3 right-0 w-px"
            style={{
              backgroundImage: "linear-gradient(to bottom, var(--border) 50%, transparent 50%)",
              backgroundSize: "1px 8px",
            }}
          />
          <span aria-hidden className="absolute -top-2 -right-2 size-4 rounded-full bg-background" />
          <span aria-hidden className="absolute -right-2 -bottom-2 size-4 rounded-full bg-background" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col p-4">
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            {author && <Avatar name={author.name} avatar={author.avatar} size="xs" />}
            <span className="truncate">
              {author?.name.split(" ")[0]} soruyor · {s.title}
            </span>
          </p>
          <p className="mt-2.5 line-clamp-2 font-display text-lg leading-snug font-semibold tracking-tight text-balance">
            {s.first}
          </p>
          <div className="mt-auto flex items-center justify-between gap-2 pt-4 text-xs text-muted-foreground">
            <span className="flex min-w-0 items-center gap-2">
              <span>{minutesFor(s.questions)}</span>
              {s.anonymous && (
                <span className="inline-flex items-center gap-1">
                  <Lock className="size-3" /> İsimsiz
                </span>
              )}
              {left && <span className={cn(urgent && "font-medium text-primary")}>{left}</span>}
            </span>
            <span className="flex items-center gap-1 font-medium text-primary">
              Yanıtla <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

/* ─── Sekmeli liste ─────────────────────────────────────── */

function List({ data, people }: { data: SurveysHome; people: Map<string, { name: string; avatar?: string }> }) {
  const [tab, setTab] = useState<Tab>(data.tab);
  const [q, setQ] = useState("");
  const [items, setItems] = useState<SurveyRow[]>(data.first.items);
  const [more, setMore] = useState(data.first.more);
  const [loading, setLoading] = useState(false);
  const req = useRef(0);

  const load = async (t: Tab, query: string, offset: number) => {
    const id = ++req.current;
    setLoading(true);
    const r = await loadSurveys({ tab: t, q: query, offset }).catch(() => null);
    if (id !== req.current) return;
    setLoading(false);
    if (!r || !r.ok) return;
    setItems((cur) => (offset ? [...cur, ...r.items] : r.items));
    setMore(r.more);
  };

  // Arama: yazmayı bırakınca sunucuda
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => void load(tab, q, 0), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const switchTab = (t: Tab) => {
    if (t === tab) return;
    setTab(t);
    const url = new URL(window.location.href);
    url.searchParams.set("sekme", t === "inbox" ? "yanitladiklarin" : t === "sent" ? "gonderdiklerin" : "biten");
    window.history.replaceState(null, "", url);
    void load(t, q, 0);
  };

  return (
    <section className="mt-10" aria-label="Anket listesi">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div role="tablist" aria-label="Anketler" className="-mx-1 flex scrollbar-none gap-1 overflow-x-auto px-1">
          {TABS.map((t) => {
            const on = t.id === tab;
            const n = data.counts[t.id];
            return (
              <button
                key={t.id}
                role="tab"
                aria-selected={on}
                onClick={() => switchTab(t.id)}
                className={cn(
                  "flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm transition-colors",
                  on ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {t.label}
                {n > 0 && <span className={cn("text-xs tabular-nums", on ? "opacity-70" : "")}>{n}</span>}
              </button>
            );
          })}
        </div>
        <label className="relative block sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Anket ya da kişi ara…"
            aria-label="Anketlerde ara"
            className="h-10 w-full rounded-xl border border-border bg-card pr-3 pl-9 text-sm outline-none focus:border-primary/50"
          />
        </label>
      </div>

      <div className={cn("mt-4 transition-opacity", loading && "opacity-60")} aria-busy={loading}>
        {items.length === 0 ? (
          <GuniEmpty
            size="sm"
            mood={q ? "search" : "relax"}
            title={
              q
                ? `“${q}” ile eşleşen anket yok`
                : tab === "inbox"
                  ? "Henüz yanıtladığın bir anket yok"
                  : tab === "sent"
                    ? "Henüz anket göndermedin"
                    : "Biten anket yok"
            }
            text={!q && tab === "sent" ? "Ekibe bir şey sormak bir dakikanı alır." : undefined}
            action={
              !q && tab === "sent" && !data.viewOnly ? { label: "Anket oluştur", href: "/anketler/yeni" } : undefined
            }
          />
        ) : (
          <ul className="divide-y divide-border/70 border-y border-border/70">
            {items.map((r) => (
              <Row key={r.id} r={r} author={people.get(r.authorId)} today={data.today} />
            ))}
          </ul>
        )}
        {items.length > 0 &&
          (more ? (
            <button
              type="button"
              disabled={loading}
              onClick={() => void load(tab, q, items.length)}
              className="group mt-4 flex w-full items-center gap-3 text-sm text-muted-foreground hover:text-foreground"
            >
              <span className="h-px flex-1 bg-border" />
              Daha eskileri göster
              <span className="h-px flex-1 bg-border" />
            </button>
          ) : (
            items.length > 4 && <p className="mt-4 text-center text-xs text-muted-foreground">Hepsi bu kadar</p>
          ))}
      </div>
    </section>
  );
}

function Row({ r, author, today }: { r: SurveyRow; author?: { name: string; avatar?: string }; today: string }) {
  const href = r.status === "DRAFT" ? `/anketler/${r.id}/duzenle` : `/anketler/${r.id}`;
  const left = r.status === "OPEN" ? timeLeft(r.closesOn, today) : null;
  const meta = [
    r.mine ? "Sen" : author?.name,
    `${r.questions} soru`,
    r.anonymous ? "İsimsiz" : null,
    r.status === "DRAFT" ? "Taslak" : r.status === "CLOSED" ? `Bitti · ${shortDate(r.at)}` : left,
  ].filter(Boolean);
  const pendingMine = r.recipient && !r.responded && r.status === "OPEN";
  return (
    <li>
      <Link
        href={href}
        className="group flex items-center gap-3 py-3.5 transition-colors hover:bg-muted/40 sm:gap-4 sm:px-2"
      >
        {author ? (
          <Avatar name={author.name} avatar={author.avatar} size="sm" />
        ) : (
          <span className="size-8 shrink-0 rounded-full bg-muted" />
        )}
        <div className="min-w-0 flex-1">
          <p className={cn("truncate", pendingMine && "font-medium")}>{r.title}</p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{meta.join(" · ")}</p>
        </div>
        {r.rate ? (
          <span
            className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground tabular-nums"
            title="Yanıtlayan / sorulan"
          >
            <span aria-hidden className="hidden h-1.5 w-14 overflow-hidden rounded-full bg-muted sm:block">
              <span
                className="block h-full rounded-full bg-primary"
                style={{ width: `${r.rate.of ? (r.rate.done / r.rate.of) * 100 : 0}%` }}
              />
            </span>
            {r.rate.done}/{r.rate.of}
          </span>
        ) : r.status === "DRAFT" ? (
          <span className="shrink-0 text-xs text-muted-foreground">Düzenle</span>
        ) : r.responded ? (
          <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
            <Check className="size-3.5 text-success" /> Yanıtladın
          </span>
        ) : pendingMine ? (
          <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-primary">
            Yanıtla <ArrowRight className="size-3.5" />
          </span>
        ) : null}
      </Link>
    </li>
  );
}
