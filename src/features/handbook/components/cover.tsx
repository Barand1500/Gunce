"use client";

import { ArrowRight, Check, Hourglass, ListOrdered, PenLine, Sparkles } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { Mascot } from "@/features/tour/mascot";
import { relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { agoMonths } from "../types";

export type CoverPage = {
  id: string;
  title: string;
  sectionEmoji: string;
  read: boolean;
  changed: boolean;
  needsSign: boolean;
  signedBefore: boolean;
  stale: boolean;
  reviewedAt: string;
  ownerId?: string;
  onboarding: boolean;
  onboardingOrder: number;
  required: boolean;
};

export type RecentItem = {
  pageId: string;
  n: number;
  authorId: string;
  createdAt: string;
  note?: string;
  kind: string;
  title: string;
};

/**
 * Kapak: yeni gelen rotası (Güni eşliğinde), seni bekleyenler, son değişenler;
 * yöneticiye imza durumu, sorumluya tozlanan sayfaları.
 */
export function Cover({
  pages,
  recent,
  now,
  viewerId,
  manage,
  highlightRoute,
  signSummary,
  nameOf,
  onOpen,
  onEditRoute,
  onReport,
}: {
  pages: CoverPage[];
  recent: RecentItem[];
  now: string;
  viewerId: string;
  manage: boolean;
  highlightRoute: boolean;
  signSummary: { id: string; title: string; signed: number; total: number }[] | null;
  nameOf: (id: string) => string;
  onOpen: (id: string) => void;
  onEditRoute: () => void;
  onReport: (id: string) => void;
}) {
  const route = pages.filter((p) => p.onboarding).sort((a, b) => a.onboardingOrder - b.onboardingOrder);
  const done = route.filter((p) => p.read).length;
  const waiting = pages.filter((p) => p.needsSign || p.changed);
  const dusty = pages.filter((p) => p.stale && (manage || p.ownerId === viewerId));

  return (
    <div className="space-y-5">
      {(route.length > 0 || manage) && (
        <RouteStrip
          route={route}
          done={done}
          manage={manage}
          emphasize={highlightRoute}
          onOpen={onOpen}
          onEdit={onEditRoute}
        />
      )}

      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="Seni bekleyenler"
            icon={PenLine}
            action={
              waiting.length ? (
                <span className="text-xs text-muted-foreground tabular-nums">{waiting.length} sayfa</span>
              ) : undefined
            }
          />
          <div className="p-5 pt-3">
            {waiting.length ? (
              <ul className="-mx-2">
                {waiting.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => onOpen(p.id)}
                      className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-muted"
                    >
                      <span aria-hidden className="text-lg leading-none">
                        {p.sectionEmoji}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{p.title}</span>
                        <span className="block text-xs text-muted-foreground">
                          {p.needsSign
                            ? p.signedBefore
                              ? "Değişti, imzanı yenile"
                              : "Okunması gerekli, imzanı bekliyor"
                            : "Son okumandan beri değişti"}
                        </span>
                      </span>
                      {p.needsSign ? (
                        <PenLine className="size-4 shrink-0 text-primary" />
                      ) : (
                        <span className="size-2.5 shrink-0 rounded-full bg-marker ring-1 ring-warning/50" />
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-2 text-sm leading-relaxed text-muted-foreground">
                Hepsi tamam. İmzalaman gereken sayfa yok, okuduklarında da yeni bir şey yok.
              </p>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Son değişenler" icon={Sparkles} />
          <div className="p-5 pt-3">
            {recent.length ? (
              <ol className="relative">
                <span aria-hidden className="absolute top-2 bottom-2 left-[5px] w-px bg-border" />
                {recent.slice(0, 6).map((r) => (
                  <li key={`${r.pageId}-${r.n}`} className="relative flex gap-3 pb-3 last:pb-0">
                    <span
                      aria-hidden
                      className="relative z-[1] mt-1.5 size-[11px] shrink-0 rounded-full border-2 border-card bg-primary/70"
                    />
                    <button type="button" onClick={() => onOpen(r.pageId)} className="min-w-0 flex-1 text-left">
                      <span className="block truncate text-sm">
                        <span className="font-medium text-foreground">{nameOf(r.authorId)}</span>{" "}
                        <span className="text-muted-foreground">
                          {r.kind === "create"
                            ? "açtı"
                            : r.kind === "restore"
                              ? "eski hâline döndürdü"
                              : r.kind === "decision"
                                ? "karar ekledi"
                                : "düzenledi"}
                        </span>{" "}
                        <span className="font-medium text-foreground hover:underline">{r.title}</span>
                      </span>
                      <span className="block truncate text-xs text-muted-foreground" suppressHydrationWarning>
                        {relativeTime(r.createdAt, now)}
                        {r.note ? ` · “${r.note}”` : ""}
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="py-2 text-sm text-muted-foreground">Henüz bir değişiklik yok.</p>
            )}
          </div>
        </Card>

        {signSummary && signSummary.length > 0 && (
          <Card>
            <CardHeader title="İmzalar" icon={PenLine} />
            <ul className="p-5 pt-3">
              {signSummary.map((s) => {
                const pct = s.total ? s.signed / s.total : 0;
                return (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => onReport(s.id)}
                      className="-mx-2 w-[calc(100%+1rem)] rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-muted"
                    >
                      <span className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="truncate font-medium">{s.title}</span>
                        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                          {s.signed}/{s.total} imzaladı
                        </span>
                      </span>
                      <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-muted">
                        <span
                          className={cn("block h-full rounded-full", pct >= 1 ? "bg-success" : "bg-primary/70")}
                          style={{ width: `${(pct * 100).toFixed(3)}%` }}
                        />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>
        )}

        {dusty.length > 0 && (
          <Card>
            <CardHeader title="Tozlananlar" icon={Hourglass} />
            <div className="p-5 pt-3">
              <p className="mb-2 text-sm text-muted-foreground">Uzun süredir kimse bakmadı. Hâlâ doğrular mı?</p>
              <ul className="-mx-2">
                {dusty.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => onOpen(p.id)}
                      className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-muted"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{p.title}</span>
                        <span className="block text-xs text-muted-foreground" suppressHydrationWarning>
                          {agoMonths(p.reviewedAt, now)} gözden geçirildi
                          {p.ownerId ? ` · ${p.ownerId === viewerId ? "senin sayfan" : nameOf(p.ownerId)}` : ""}
                        </span>
                      </span>
                      <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}

function RouteStrip({
  route,
  done,
  manage,
  emphasize,
  onOpen,
  onEdit,
}: {
  route: CoverPage[];
  done: number;
  manage: boolean;
  emphasize: boolean;
  onOpen: (id: string) => void;
  onEdit: () => void;
}) {
  const total = route.length;
  const complete = total > 0 && done === total;
  const next = route.find((p) => !p.read);
  const mood = complete ? "cheer" : done === 0 ? "wave" : "happy";

  if (!total)
    return (
      <Card className="flex flex-wrap items-center gap-4 p-5">
        <Mascot mood="think" size={56} still />
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg font-semibold tracking-tight">Yeni gelen rotası henüz boş</p>
          <p className="text-sm text-muted-foreground">
            Yeni başlayan biri ilk hafta hangi sayfaları sırayla okumalı? Seç, Güni yol göstersin.
          </p>
        </div>
        <button
          type="button"
          onClick={onEdit}
          className="inline-flex h-10 items-center gap-2 rounded-full border border-border px-4 text-sm font-medium hover:bg-muted"
        >
          <ListOrdered className="size-4" /> Rotayı oluştur
        </button>
      </Card>
    );

  return (
    <Card className={cn("overflow-hidden", emphasize && !complete && "ring-2 ring-primary/40")}>
      <div className="flex flex-wrap items-start gap-x-5 gap-y-4 p-5 lg:p-6">
        <Mascot mood={mood} size={complete ? 64 : 76} still className="shrink-0" />
        <div className="min-w-0 flex-1 basis-64">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 className="font-display text-xl font-semibold tracking-tight">
              {manage
                ? "Yeni gelen rotası"
                : complete
                  ? "Rotayı bitirdin"
                  : done === 0
                    ? "İlk haftana hoş geldin"
                    : "İlk haftan"}
            </h2>
            <span className="text-sm text-muted-foreground tabular-nums">
              {done}/{total} okundu
            </span>
          </div>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {manage
              ? "Yeni başlayanlar ilk hafta bu sayfaları sırayla okur, Güni de ilerlemelerini sayar."
              : complete
                ? "Bilmen gereken her şeyi okudun. Artık buranın yerlisisin."
                : "Yeni başlayanlar için seçilmiş sayfalar. Sırayla oku, Güni sayıyor."}
          </p>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className={cn(
                "h-full rounded-full transition-[width] duration-700",
                complete ? "bg-success" : "bg-primary",
              )}
              style={{ width: `${((done / total) * 100).toFixed(3)}%` }}
            />
          </div>
          <ol className="mt-4 flex flex-wrap gap-x-1 gap-y-1.5">
            {route.map((p, i) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => onOpen(p.id)}
                  className={cn(
                    "flex items-center gap-2 rounded-full py-1 pr-3 pl-1 text-sm transition-colors hover:bg-muted",
                    p.read ? "text-muted-foreground" : "text-foreground",
                    next?.id === p.id && "bg-primary/10 font-medium text-foreground hover:bg-primary/15",
                  )}
                >
                  <span
                    className={cn(
                      "grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-semibold tabular-nums",
                      p.read
                        ? "bg-success/15 text-success"
                        : next?.id === p.id
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted",
                    )}
                  >
                    {p.read ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
                  </span>
                  {p.title}
                </button>
              </li>
            ))}
          </ol>
        </div>
        <div className="flex w-full items-center gap-2 sm:w-auto sm:flex-col sm:items-end">
          {next && (
            <button
              type="button"
              onClick={() => onOpen(next.id)}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-[0_8px_20px_-8px_var(--primary)] transition-transform active:scale-[0.97]"
            >
              {manage ? "Oku" : done === 0 ? "Başla" : "Sıradaki"} <ArrowRight className="size-4" />
            </button>
          )}
          {manage && (
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <ListOrdered className="size-4" /> Rotayı düzenle
            </button>
          )}
        </div>
      </div>
    </Card>
  );
}
