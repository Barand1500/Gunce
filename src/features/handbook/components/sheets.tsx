"use client";

import { ArrowDown, ArrowUp, BellRing, Check, ChevronLeft, Loader2, RotateCcw, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Select } from "@/components/ui/select";
import { Sheet } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { changedUnits } from "../markup";
import type { HbSection, HbVersion } from "../types";
import { HbBody, type RefView } from "./render";

type Person = { id: string; name: string; title?: string; active?: boolean };

const KIND: Record<string, string> = {
  create: "açtı",
  edit: "düzenledi",
  restore: "eski hâline döndürdü",
  decision: "karar ekledi",
};

/* ─── Sürüm geçmişi ─────────────────────────────────────── */

export function HistorySheet({
  open,
  onClose,
  versions,
  loading,
  current,
  refs,
  now,
  nameOf,
  readOnly,
  onRestore,
}: {
  open: boolean;
  onClose: () => void;
  versions: HbVersion[] | null;
  loading: boolean;
  current: number;
  refs: Record<string, RefView>;
  now: string;
  nameOf: (id: string) => string;
  readOnly: boolean;
  onRestore: (n: number) => Promise<void>;
}) {
  const [sel, setSel] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const list = versions ?? [];
  const chosen = list.find((v) => v.n === sel) ?? null;
  const prev = chosen ? list.find((v) => v.n === chosen.n - 1) : null;
  const changed = useMemo(
    () => (chosen && prev ? new Set(changedUnits(prev.body, chosen.body).changed) : undefined),
    [chosen, prev],
  );

  return (
    <Sheet
      open={open}
      onClose={() => {
        setSel(null);
        onClose();
      }}
      title="Sürüm geçmişi"
      className="lg:max-w-3xl"
    >
      <div className="px-5 pb-6">
        {loading && !versions ? (
          <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Geçmiş yükleniyor…
          </p>
        ) : chosen ? (
          <div>
            <button
              type="button"
              onClick={() => setSel(null)}
              className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
            >
              <ChevronLeft className="size-4" /> Tüm sürümler
            </button>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-display text-lg font-semibold tracking-tight">
                {chosen.n}. sürüm · {chosen.title}
              </p>
              <p className="text-xs text-muted-foreground" suppressHydrationWarning>
                {nameOf(chosen.authorId)} {KIND[chosen.kind] ?? "düzenledi"} · {relativeTime(chosen.createdAt, now)}
              </p>
            </div>
            {chosen.note && <p className="mt-1 text-sm text-muted-foreground">“{chosen.note}”</p>}
            {prev && (
              <p className="mt-2 text-xs text-muted-foreground">
                Bir önceki sürüme göre değişen yerler fosforla işaretli.
              </p>
            )}
            <div className="mt-4 border-t border-border pt-4">
              <HbBody body={chosen.body} refs={refs} changed={changed} nameOf={nameOf} />
            </div>
            {!readOnly && chosen.n < current && (
              <div className="sticky bottom-0 mt-6 flex justify-end border-t border-border bg-card/95 py-3 backdrop-blur">
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    await onRestore(chosen.n);
                    setBusy(false);
                    setSel(null);
                  }}
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60"
                >
                  {busy ? <Loader2 className="size-4 animate-spin" /> : <RotateCcw className="size-4" />}
                  Bu sürüme dön
                </button>
              </div>
            )}
          </div>
        ) : (
          <ol className="relative">
            <span aria-hidden className="absolute top-3 bottom-3 left-[0.95rem] w-px bg-border" />
            {list.map((v) => (
              <li key={v.id} className="relative">
                <button
                  type="button"
                  onClick={() => setSel(v.n)}
                  className="flex w-full items-start gap-3 rounded-xl py-2.5 pr-2 text-left transition-colors hover:bg-muted"
                >
                  <span
                    className={cn(
                      "relative z-[1] grid size-8 shrink-0 place-items-center rounded-full border-2 border-card text-[11px] font-semibold tabular-nums",
                      v.n === current ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                    )}
                  >
                    {v.n}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm">
                      <span className="font-medium">{nameOf(v.authorId)}</span>{" "}
                      <span className="text-muted-foreground">{KIND[v.kind] ?? "düzenledi"}</span>
                      {v.n === current && <span className="ml-1.5 text-xs font-medium text-primary">şu anki</span>}
                      {v.important && (
                        <span className="ml-1.5 text-xs font-medium text-warning">imzalar yenilendi</span>
                      )}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground" suppressHydrationWarning>
                      {relativeTime(v.createdAt, now)}
                      {v.note ? ` · “${v.note}”` : ""}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        )}
      </div>
    </Sheet>
  );
}

/* ─── Sayfa ayarları (patron / müdür) ───────────────────── */

export function PageSettingsSheet({
  open,
  onClose,
  title,
  required,
  ownerId,
  people,
  onRequired,
  onOwner,
  onResign,
  onArchive,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  required: boolean;
  ownerId?: string;
  people: Person[];
  onRequired: (v: boolean) => Promise<void>;
  onOwner: (id: string | null) => Promise<void>;
  onResign: () => Promise<void>;
  onArchive: () => Promise<void>;
}) {
  const [confirm, setConfirm] = useState<"resign" | "archive" | null>(null);
  useEffect(() => {
    if (!confirm) return;
    const t = setTimeout(() => setConfirm(null), 3500);
    return () => clearTimeout(t);
  }, [confirm]);
  const options = [
    { value: "", label: "Sorumlu yok" },
    ...people.filter((p) => p.active !== false).map((p) => ({ value: p.id, label: p.name, hint: p.title })),
  ];
  return (
    <Sheet open={open} onClose={onClose} title="Sayfa ayarları">
      <div className="space-y-1 px-5 pb-6">
        <p className="pb-2 text-sm text-muted-foreground">{title}</p>
        <div className="flex items-center justify-between gap-4 border-t border-border py-4">
          <div>
            <p className="text-sm font-medium">Okunması gerekli</p>
            <p className="text-xs text-muted-foreground">Herkes sayfanın sonunda imza atar; kim okudu, görürsün.</p>
          </div>
          <Switch checked={required} onChange={(v) => void onRequired(v)} label="Okunması gerekli" />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border py-4">
          <div>
            <p className="text-sm font-medium">Sorumlu</p>
            <p className="text-xs text-muted-foreground">Sorular ona gider, tozlanınca o hatırlatılır.</p>
          </div>
          <Select
            value={ownerId ?? ""}
            onChange={(v) => void onOwner(v || null)}
            options={options}
            label="Sorumlu"
            className="w-56"
          />
        </div>
        {required && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border py-4">
            <div className="max-w-xs">
              <p className="text-sm font-medium">İmzaları yenile</p>
              <p className="text-xs text-muted-foreground">Herkesten yeniden imza istenir, bildirim gider.</p>
            </div>
            <button
              type="button"
              onClick={() => (confirm === "resign" ? (setConfirm(null), void onResign()) : setConfirm("resign"))}
              className={cn(
                "h-9 rounded-full border px-4 text-sm font-medium transition-colors",
                confirm === "resign" ? "border-warning bg-warning/12 text-foreground" : "border-border hover:bg-muted",
              )}
            >
              {confirm === "resign" ? "Emin misin? Yenile" : "Yenile"}
            </button>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border py-4">
          <div className="max-w-xs">
            <p className="text-sm font-medium">Sayfayı kaldır</p>
            <p className="text-xs text-muted-foreground">Kitaptan çıkar; geçmişi saklanır.</p>
          </div>
          <button
            type="button"
            onClick={() => (confirm === "archive" ? (setConfirm(null), void onArchive()) : setConfirm("archive"))}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors",
              confirm === "archive"
                ? "border-destructive bg-destructive/10 text-destructive"
                : "border-border text-destructive hover:bg-destructive/8",
            )}
          >
            <Trash2 className="size-3.5" />
            {confirm === "archive" ? "Emin misin? Kaldır" : "Kaldır"}
          </button>
        </div>
      </div>
    </Sheet>
  );
}

/* ─── İmza raporu ───────────────────────────────────────── */

export function SignReportSheet({
  open,
  onClose,
  title,
  rows,
  people,
  now,
  readOnly,
  onRemind,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  rows: { userId: string; at?: string; before: boolean }[];
  people: Person[];
  now: string;
  readOnly: boolean;
  onRemind: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const signed = rows.filter((r) => r.at).sort((a, b) => b.at!.localeCompare(a.at!));
  const waiting = rows.filter((r) => !r.at);
  const person = (id: string) => people.find((p) => p.id === id);
  const row = (r: (typeof rows)[number]) => {
    const p = person(r.userId);
    return (
      <li key={r.userId} className="flex items-center gap-3 py-2">
        <Avatar name={p?.name ?? "?"} size="sm" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{p?.name ?? "Biri"}</span>
          <span className="block truncate text-xs text-muted-foreground" suppressHydrationWarning>
            {r.at
              ? `${relativeTime(r.at, now)} imzaladı`
              : r.before
                ? "Eski sürümü imzalamıştı"
                : (p?.title ?? "Henüz imzalamadı")}
          </span>
        </span>
        {r.at ? <Check className="size-4 text-success" /> : null}
      </li>
    );
  };
  return (
    <Sheet open={open} onClose={onClose} title="İmzalar">
      <div className="px-5 pb-6">
        <p className="text-sm text-muted-foreground">
          {title} · {signed.length}/{rows.length} imzaladı
        </p>
        {waiting.length > 0 && (
          <>
            <div className="mt-4 flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold">Bekleyenler</h3>
              {!readOnly && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    await onRemind();
                    setBusy(false);
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border px-3 text-xs font-medium hover:bg-muted disabled:opacity-60"
                >
                  {busy ? <Loader2 className="size-3.5 animate-spin" /> : <BellRing className="size-3.5" />}
                  Hatırlat ({waiting.length})
                </button>
              )}
            </div>
            <ul className="mt-1 divide-y divide-border">{waiting.map((r) => row(r))}</ul>
          </>
        )}
        {signed.length > 0 && (
          <>
            <h3 className="mt-5 text-sm font-semibold">İmzalayanlar</h3>
            <ul className="mt-1 divide-y divide-border">{signed.map((r) => row(r))}</ul>
          </>
        )}
      </div>
    </Sheet>
  );
}

/* ─── Yeni gelen rotası düzenleyici ─────────────────────── */

export function RouteSheet({
  open,
  onClose,
  pages,
  sections,
  initial,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  pages: { id: string; title: string; sectionId: string }[];
  sections: HbSection[];
  initial: string[];
  onSave: (ids: string[]) => Promise<void>;
}) {
  const [ids, setIds] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [seen, setSeen] = useState(initial);
  if (seen !== initial) {
    setSeen(initial);
    setIds(initial);
  }
  const title = (id: string) => pages.find((p) => p.id === id)?.title ?? id;
  const move = (i: number, d: -1 | 1) =>
    setIds((l) => {
      const n = [...l];
      [n[i], n[i + d]] = [n[i + d], n[i]];
      return n;
    });
  return (
    <Sheet open={open} onClose={onClose} title="Yeni gelen rotası">
      <div className="px-5 pb-6">
        <p className="text-sm text-muted-foreground">
          Yeni başlayan biri ilk hafta bu sayfaları sırayla okur. Güni kapakta ilerlemesini gösterir.
        </p>
        <h3 className="mt-4 text-sm font-semibold">Sıra</h3>
        {ids.length ? (
          <ol className="mt-1 divide-y divide-border">
            {ids.map((id, i) => (
              <li key={id} className="flex items-center gap-2 py-1.5">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/12 text-[11px] font-semibold text-primary tabular-nums">
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm">{title(id)}</span>
                <button
                  type="button"
                  aria-label="Yukarı"
                  disabled={i === 0}
                  onClick={() => move(i, -1)}
                  className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted disabled:opacity-30"
                >
                  <ArrowUp className="size-4" />
                </button>
                <button
                  type="button"
                  aria-label="Aşağı"
                  disabled={i === ids.length - 1}
                  onClick={() => move(i, 1)}
                  className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted disabled:opacity-30"
                >
                  <ArrowDown className="size-4" />
                </button>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-1 text-sm text-muted-foreground">Aşağıdan sayfa seç.</p>
        )}
        <h3 className="mt-5 text-sm font-semibold">Sayfalar</h3>
        <div className="mt-1 space-y-3">
          {sections.map((s) => {
            const list = pages.filter((p) => p.sectionId === s.id);
            if (!list.length) return null;
            return (
              <div key={s.id}>
                <p className="text-xs text-muted-foreground">
                  {s.emoji} {s.title}
                </p>
                <ul className="mt-0.5">
                  {list.map((p) => {
                    const on = ids.includes(p.id);
                    return (
                      <li key={p.id}>
                        <label className="flex cursor-pointer items-center gap-2.5 rounded-lg px-1 py-1.5 text-sm hover:bg-muted">
                          <input
                            type="checkbox"
                            checked={on}
                            onChange={() => setIds((l) => (on ? l.filter((x) => x !== p.id) : [...l, p.id]))}
                            className="size-4 accent-[var(--primary)]"
                          />
                          {p.title}
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
        <div className="sticky bottom-0 mt-5 flex justify-end border-t border-border bg-card/95 pt-3 backdrop-blur">
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await onSave(ids);
              setBusy(false);
            }}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-60"
          >
            {busy && <Loader2 className="size-4 animate-spin" />}
            Rotayı kaydet
          </button>
        </div>
      </div>
    </Sheet>
  );
}

/* ─── Bölüm ekle / düzenle ──────────────────────────────── */

const EMOJIS = ["📘", "👋", "🧭", "⏰", "🧰", "🙋", "❓", "💡", "🛡️", "💬", "🏖️", "🧾", "🎯", "🌱", "🤝", "🏢"];

export function SectionSheet({
  open,
  onClose,
  section,
  canDelete,
  onSave,
  onDelete,
}: {
  open: boolean;
  onClose: () => void;
  section: HbSection | null;
  canDelete: boolean;
  onSave: (title: string, emoji: string) => Promise<boolean>;
  onDelete: () => Promise<void>;
}) {
  const [title, setTitle] = useState(section?.title ?? "");
  const [emoji, setEmoji] = useState(section?.emoji ?? "📘");
  const [busy, setBusy] = useState(false);
  const [seen, setSeen] = useState(section);
  if (seen !== section) {
    setSeen(section);
    setTitle(section?.title ?? "");
    setEmoji(section?.emoji ?? "📘");
  }
  return (
    <Sheet open={open} onClose={onClose} title={section ? "Bölümü düzenle" : "Yeni bölüm"}>
      <form
        className="px-5 pb-6"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const ok = await onSave(title, emoji);
          setBusy(false);
          if (ok) onClose();
        }}
      >
        <div role="radiogroup" aria-label="Simge" className="flex flex-wrap gap-1">
          {EMOJIS.map((e) => (
            <button
              key={e}
              type="button"
              role="radio"
              aria-checked={emoji === e}
              onClick={() => setEmoji(e)}
              className={cn(
                "grid size-10 place-items-center rounded-xl text-xl transition-colors",
                emoji === e ? "bg-primary/14 ring-2 ring-primary/50" : "hover:bg-muted",
              )}
            >
              {e}
            </button>
          ))}
        </div>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={40}
          autoFocus
          placeholder="Bölümün adı"
          aria-label="Bölümün adı"
          className="mt-4 h-11 w-full rounded-xl border border-input bg-card/70 px-3.5 text-sm outline-none focus:border-primary"
        />
        <div className="mt-5 flex items-center justify-between gap-3">
          {section && canDelete ? (
            <button
              type="button"
              onClick={() => void onDelete()}
              className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-sm text-destructive hover:bg-destructive/8"
            >
              <Trash2 className="size-4" /> Bölümü kaldır
            </button>
          ) : (
            <span />
          )}
          <button
            type="submit"
            disabled={busy || title.trim().length < 2}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            {busy && <Loader2 className="size-4 animate-spin" />}
            {section ? "Kaydet" : "Bölümü ekle"}
          </button>
        </div>
      </form>
    </Sheet>
  );
}
