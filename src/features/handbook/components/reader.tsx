"use client";

import {
  ArrowLeft,
  ArrowRight,
  History,
  Hourglass,
  MessageCircleQuestion,
  Pencil,
  PenLine,
  Settings2,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { HandbookPageView } from "@/server/repo";
import { toc } from "../markup";
import { parse } from "../markup";
import { agoMonths } from "../types";
import { HbBody } from "./render";
import { SignArea } from "./signature";

type Person = { id: string; name: string; title?: string };

/**
 * Okuma sütunu: başlık, sorumlu ve durum, (varsa) son okumadan beri değişenler, gövde, imza ve
 * "Bunu kime sorarım?". Sağ sütun için başlık listesi `PageToc`.
 */
export function Reader({
  page,
  section,
  fresh,
  query,
  now,
  viewer,
  owner,
  canWrite,
  canReview,
  manage,
  readOnly,
  signedAt,
  justSigned,
  signBusy,
  signCount,
  prev,
  next,
  nameOf,
  onEdit,
  onHistory,
  onSettings,
  onReport,
  onReviewed,
  onSign,
  onOpen,
}: {
  page: HandbookPageView;
  section: { title: string; emoji: string };
  fresh?: { changed: number[]; removed: number; since: number };
  query?: string;
  now: string;
  viewer: { id: string; name: string };
  owner?: Person;
  canWrite: boolean;
  canReview: boolean;
  manage: boolean;
  readOnly: boolean;
  signedAt?: string;
  justSigned: boolean;
  signBusy: boolean;
  signCount?: { signed: number; total: number };
  prev?: { id: string; title: string };
  next?: { id: string; title: string };
  nameOf: (id: string) => string;
  onEdit: () => void;
  onHistory: () => void;
  onSettings: () => void;
  onReport: () => void;
  onReviewed: () => void;
  onSign: () => void;
  onOpen: (id: string) => void;
}) {
  const changed = useMemo(() => (fresh ? new Set(fresh.changed) : undefined), [fresh]);
  const n = fresh ? fresh.changed.length : 0;

  return (
    <article className="shadow-soft rounded-2xl border border-border bg-card px-5 py-6 sm:px-8 lg:px-11 lg:py-9">
      <div className="flex items-start justify-between gap-3">
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <span aria-hidden>{section.emoji}</span> {section.title}
        </p>
        <div className="-mt-1.5 -mr-2 flex items-center gap-0.5">
          {canWrite && (
            <IconBtn label="Düzenle" onClick={onEdit}>
              <Pencil className="size-[17px]" />
            </IconBtn>
          )}
          <IconBtn label="Sürüm geçmişi" onClick={onHistory}>
            <History className="size-[17px]" />
          </IconBtn>
          {manage && (
            <IconBtn label="Sayfa ayarları" onClick={onSettings}>
              <Settings2 className="size-[17px]" />
            </IconBtn>
          )}
        </div>
      </div>

      <h1 className="mt-1 font-display text-[1.85rem] leading-tight font-semibold tracking-tight text-balance lg:text-[2.3rem]">
        {page.title}
      </h1>

      <div
        className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground"
        suppressHydrationWarning
      >
        <span>
          {page.version}. sürüm · {relativeTime(page.updatedAt, now)} {nameOf(page.updatedById)} güncelledi
        </span>
        {page.required && (
          <button
            type="button"
            onClick={manage ? onReport : undefined}
            className={cn(
              "inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 font-medium text-primary",
              manage && "hover:bg-primary/15",
            )}
          >
            <PenLine className="size-3" /> Okunması gerekli
            {manage && signCount && (
              <span className="tabular-nums">
                · <Users className="inline size-3" /> {signCount.signed}/{signCount.total}
              </span>
            )}
          </button>
        )}
        {page.stale && (
          <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 font-medium">
            <Hourglass className="size-3" /> Tozlanıyor
          </span>
        )}
      </div>

      {fresh && (n > 0 || fresh.removed > 0) && (
        <p className="mt-5 border-l-2 border-warning pl-3 text-sm text-foreground/85">
          <span className="hb-marker font-medium">
            Son okumandan beri {n > 0 ? `${n} yer değişti` : "bazı yerler çıkarıldı"}
          </span>
          {n > 0 && fresh.removed > 0 ? `, ${fresh.removed} yer çıkarıldı` : ""}. Değişenler fosforla işaretli.
        </p>
      )}

      {page.stale && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-l-2 border-border pl-3 text-sm">
          <p className="text-muted-foreground" suppressHydrationWarning>
            Bu sayfa {agoMonths(page.reviewedAt, now)} gözden geçirildi. Hâlâ doğru mu?
          </p>
          {canReview && !readOnly && (
            <button
              type="button"
              onClick={onReviewed}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border px-3 text-xs font-medium hover:bg-muted"
            >
              Gözden geçirdim
            </button>
          )}
        </div>
      )}

      <HbBody body={page.body} refs={page.refs} changed={changed} query={query} nameOf={nameOf} className="mt-7" />

      {page.required && (
        <SignArea
          name={viewer.name}
          signedAt={signedAt}
          signedBefore={page.signedBefore}
          justSigned={justSigned}
          busy={signBusy}
          readOnly={readOnly}
          onSign={onSign}
        />
      )}

      {owner && (
        <div className="mt-10 flex flex-wrap items-center gap-3 border-t border-border pt-5">
          <Avatar name={owner.name} size="md" />
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted-foreground">Bunu kime sorarım?</p>
            <p className="truncate text-sm font-medium">
              {owner.name}
              {owner.title && <span className="font-normal text-muted-foreground"> · {owner.title}</span>}
            </p>
          </div>
          {owner.id !== viewer.id ? (
            <Link
              href={`/sohbet?k=dm-${encodeURIComponent(owner.id)}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border px-4 text-sm font-medium hover:bg-muted"
            >
              <MessageCircleQuestion className="size-4" /> Sor
            </Link>
          ) : (
            <span className="text-xs text-muted-foreground">Bu sayfanın sorumlusu sensin</span>
          )}
        </div>
      )}

      {(prev || next) && (
        <nav aria-label="Önceki ve sonraki sayfa" className="mt-8 grid grid-cols-2 gap-3 border-t border-border pt-5">
          {prev ? (
            <button type="button" onClick={() => onOpen(prev.id)} className="group text-left">
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <ArrowLeft className="size-3.5 transition-transform group-hover:-translate-x-0.5" /> Önceki
              </span>
              <span className="mt-0.5 block truncate text-sm font-medium group-hover:text-primary">{prev.title}</span>
            </button>
          ) : (
            <span />
          )}
          {next && (
            <button type="button" onClick={() => onOpen(next.id)} className="group text-right">
              <span className="flex items-center justify-end gap-1 text-xs text-muted-foreground">
                Sonraki <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
              <span className="mt-0.5 block truncate text-sm font-medium group-hover:text-primary">{next.title}</span>
            </button>
          )}
        </nav>
      )}
    </article>
  );
}

function IconBtn({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
    >
      {children}
    </button>
  );
}

/** Sağ sütun: "Bu sayfada" — görünen başlık işaretlenir (IntersectionObserver; sürekli iş yok) */
export function PageToc({
  body,
  owner,
  reviewedAt,
  now,
}: {
  body: string;
  owner?: Person;
  reviewedAt: string;
  now: string;
}) {
  const items = useMemo(() => toc(parse(body).blocks), [body]);
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    if (!items.length) return;
    const els = items.map((i) => document.getElementById(i.id)).filter((e): e is HTMLElement => !!e);
    const seen = new Map<string, boolean>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) seen.set(e.target.id, e.isIntersecting);
        const first = items.find((i) => seen.get(i.id));
        if (first) setActive(first.id);
      },
      { rootMargin: "-80px 0px -55% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [items]);

  return (
    <div className="space-y-6">
      {items.length > 0 && (
        <nav aria-label="Bu sayfada">
          <p className="mb-2 text-xs font-medium text-muted-foreground">Bu sayfada</p>
          <ul className="space-y-0.5 border-l border-border">
            {items.map((i) => (
              <li key={i.id}>
                <a
                  href={`#${i.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    document.getElementById(i.id)?.scrollIntoView({ behavior: "smooth", block: "start" });
                    setActive(i.id);
                  }}
                  className={cn(
                    "-ml-px block border-l py-1 text-[13px] leading-snug transition-colors",
                    i.level === "h3" ? "pl-6" : "pl-3",
                    active === i.id
                      ? "border-primary font-medium text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground",
                  )}
                >
                  {i.text}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <div className="space-y-1 text-xs text-muted-foreground" suppressHydrationWarning>
        {owner && (
          <p>
            Sorumlu: <span className="font-medium text-foreground">{owner.name}</span>
          </p>
        )}
        <p>Gözden geçirildi: {agoMonths(reviewedAt, now)}</p>
      </div>
    </div>
  );
}
