"use client";

import { ArrowUpRight, Lightbulb, MessagesSquare } from "lucide-react";
import Link from "next/link";
import { Fragment, useMemo } from "react";
import { WaxSeal } from "@/features/decisions/components/wax-seal";
import { cn } from "@/lib/utils";
import { parse, parseInline, type Block, type Inline } from "../markup";
import { foldTr } from "../types";

export type RefView = { authorId: string; decidedAt: string; href?: string; private?: boolean };

/** Metindeki arama eşleşmelerini vurgular (büyük/küçük harf ve Türkçe aksan farkı gözetmez) */
export function Highlight({ text, query }: { text: string; query?: string }) {
  const q = foldTr(query?.trim() ?? "");
  if (q.length < 2) return <>{text}</>;
  const folded = foldTr(text);
  const out: React.ReactNode[] = [];
  let i = 0;
  let at = folded.indexOf(q);
  while (at >= 0) {
    if (at > i) out.push(text.slice(i, at));
    out.push(
      <mark key={at} className="rounded-[3px] bg-primary/18 px-0.5 text-foreground">
        {text.slice(at, at + q.length)}
      </mark>,
    );
    i = at + q.length;
    at = folded.indexOf(q, i);
  }
  if (i < text.length) out.push(text.slice(i));
  return <>{out}</>;
}

function Nodes({ nodes, query }: { nodes: Inline[]; query?: string }) {
  return (
    <>
      {nodes.map((n, i) => {
        if (n.t === "text") return <Highlight key={i} text={n.s} query={query} />;
        if (n.t === "b")
          return (
            <strong key={i} className="font-semibold text-foreground">
              <Nodes nodes={n.c} query={query} />
            </strong>
          );
        const inner = <Nodes nodes={n.c} query={query} />;
        const cls =
          "font-medium text-primary underline decoration-primary/35 underline-offset-[3px] hover:decoration-primary";
        return n.href.startsWith("/") ? (
          <Link key={i} href={n.href} className={cls}>
            {inner}
          </Link>
        ) : (
          <a key={i} href={n.href} target="_blank" rel="noopener noreferrer nofollow" className={cls}>
            {inner}
          </a>
        );
      })}
    </>
  );
}

export function InlineText({ text, query }: { text: string; query?: string }) {
  const nodes = useMemo(() => parseInline(text), [text]);
  return <Nodes nodes={nodes} query={query} />;
}

/** Değişen birim: fosforla işaretli (sırayla, kısa aralıklarla geçer) */
function Fresh({ on, order, children }: { on: boolean; order: number; children: React.ReactNode }) {
  if (!on) return <>{children}</>;
  return (
    <span className="hb-marker" style={{ "--d": `${(0.35 + order * 0.12).toFixed(2)}s` } as React.CSSProperties}>
      {children}
    </span>
  );
}

/**
 * Sayfa gövdesi. `changed`: fosforlanacak birimler; `query`: aramada vurgulanacak sözcük.
 * Başlıklara kimlik verilir ("Bu sayfada" ve bağlantı için).
 */
export function HbBody({
  body,
  refs = {},
  changed,
  query,
  nameOf,
  className,
}: {
  body: string;
  refs?: Record<string, RefView>;
  changed?: Set<number>;
  query?: string;
  nameOf: (id: string) => string;
  className?: string;
}) {
  const { blocks } = useMemo(() => parse(body), [body]);
  // Fosfor sırası: değişen birimler yukarıdan aşağı sırayla
  const order = useMemo(() => new Map([...(changed ?? [])].sort((a, b) => a - b).map((u, i) => [u, i])), [changed]);
  const fresh = (unit: number) => !!changed?.has(unit);

  if (!blocks.length)
    return <p className="text-sm text-muted-foreground italic">Bu sayfa henüz boş. Kalemle ilk satırları yaz.</p>;

  return (
    <div className={cn("hb-body text-[0.98rem] leading-[1.75] text-foreground/88", className)}>
      {blocks.map((b, i) => (
        <BlockView
          key={i}
          b={b}
          first={i === 0}
          fresh={fresh}
          order={order}
          query={query}
          refs={refs}
          nameOf={nameOf}
        />
      ))}
    </div>
  );
}

function BlockView({
  b,
  first,
  fresh,
  order,
  query,
  refs,
  nameOf,
}: {
  b: Block;
  first: boolean;
  fresh: (u: number) => boolean;
  order: Map<number, number>;
  query?: string;
  refs: Record<string, RefView>;
  nameOf: (id: string) => string;
}) {
  const F = (unit: number, children: React.ReactNode) => (
    <Fresh on={fresh(unit)} order={order.get(unit) ?? 0}>
      {children}
    </Fresh>
  );
  switch (b.kind) {
    case "h2":
      return (
        <h2
          id={b.id}
          className={cn(
            "scroll-mt-24 font-display text-[1.3rem] leading-snug font-semibold tracking-tight text-foreground",
            first ? "mt-0" : "mt-9",
            "mb-2.5",
          )}
        >
          {F(b.unit, <InlineText text={b.text} query={query} />)}
        </h2>
      );
    case "h3":
      return (
        <h3
          id={b.id}
          className={cn("scroll-mt-24 text-[1.02rem] font-semibold text-foreground", first ? "mt-0" : "mt-6", "mb-1.5")}
        >
          {F(b.unit, <InlineText text={b.text} query={query} />)}
        </h3>
      );
    case "p":
      return <p className={cn(first ? "mt-0" : "mt-3.5")}>{F(b.unit, <InlineText text={b.text} query={query} />)}</p>;
    case "note":
      return (
        <p className={cn("flex gap-3 border-l-2 border-warning py-0.5 pl-4 text-foreground", first ? "mt-0" : "mt-5")}>
          <Lightbulb className="mt-[0.3em] size-4 shrink-0 text-warning" aria-label="Dikkat" />
          <span>{F(b.unit, <InlineText text={b.text} query={query} />)}</span>
        </p>
      );
    case "rule": {
      const ref = b.ref ? refs[b.ref] : undefined;
      return (
        <div className={cn("flex gap-3", first ? "mt-0" : "mt-4")}>
          <WaxSeal className="mt-0.5 size-6 shrink-0" />
          <div className="min-w-0">
            <p className="font-medium text-foreground">{F(b.unit, <InlineText text={b.text} query={query} />)}</p>
            <p
              className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground"
              suppressHydrationWarning
            >
              <span className="font-medium text-[var(--seal)] dark:text-[var(--seal-ink)]">Karardan</span>
              {ref && (
                <>
                  <span>· {nameOf(ref.authorId)}</span>
                  <span>
                    ·{" "}
                    {new Date(ref.decidedAt).toLocaleDateString("tr-TR", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
                  </span>
                  {ref.href ? (
                    <Link
                      href={ref.href}
                      className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                    >
                      · <MessagesSquare className="size-3.5" /> Konuşmada gör <ArrowUpRight className="size-3" />
                    </Link>
                  ) : ref.private ? (
                    <span>· özel bir konuşmadan</span>
                  ) : null}
                </>
              )}
            </p>
          </div>
        </div>
      );
    }
    case "ul":
    case "ol": {
      const Tag = b.kind === "ul" ? "ul" : "ol";
      return (
        <Tag
          start={b.kind === "ol" && b.start !== 1 ? b.start : undefined}
          className={cn(
            "space-y-1.5 pl-5",
            b.kind === "ul"
              ? "list-disc marker:text-primary/60"
              : "list-decimal marker:font-medium marker:text-muted-foreground",
            first ? "mt-0" : "mt-3",
          )}
        >
          {b.items.map((it, j) => (
            <li key={j} className="pl-1">
              {F(it.unit, <InlineText text={it.text} query={query} />)}
            </li>
          ))}
        </Tag>
      );
    }
  }
}

/** Sayfanın düz metni bir parça hâlinde (önizleme kartlarında), işaretler olmadan */
export function Excerpt({ text, query }: { text: string; query?: string }) {
  return (
    <Fragment>
      <Highlight text={text} query={query} />
    </Fragment>
  );
}
