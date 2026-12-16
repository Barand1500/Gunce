"use client";

import { AnimatePresence, motion } from "motion/react";
import {
  Check,
  CornerDownLeft,
  Eye,
  PenLine,
  Pencil,
  Plus,
  RefreshCw,
  Rocket,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { ColorDot, projectVars } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import type { Project, Task } from "@/server/types";
import { useSettings } from "@/stores/settings";
import {
  bump,
  isInternal,
  KINDS,
  KIND_ORDER,
  latestOf,
  newId,
  nowIso,
  pendingFor,
  suggestBump,
  toItem,
  type Bump,
  type Release,
  type ReleaseItem,
  type ReleaseKind,
  type ReleaseTone,
} from "../model";
import { KIND_DOT, KIND_TONE, ReleaseBody, ReleaseIntro, ToneSwitch } from "./release-body";

const BUMPS: { id: Bump; label: string; hint: string }[] = [
  { id: "patch", label: "Yama", hint: "Küçük düzeltmeler" },
  { id: "minor", label: "Ara sürüm", hint: "Yeni özellikler" },
  { id: "major", label: "Büyük sürüm", hint: "Büyük değişim" },
];

const nextKind = (k: ReleaseKind) => KIND_ORDER[(KIND_ORDER.indexOf(k) + 1) % KIND_ORDER.length];
const tint = (pct: number) => `color-mix(in oklab, var(--pc) ${pct}%, transparent)`;

/** Yeni sürüm notu: proje → sürüm → maddeler (biten işler + elle yazılanlar) → kısa not, canlı önizlemeyle. */
export function ReleaseDialog({
  open,
  onClose,
  projects,
  tasks,
  releases,
  initialProjectId,
  authorId,
  nameOf,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  projects: Project[];
  tasks: Task[];
  releases: Release[];
  initialProjectId?: string;
  authorId: string;
  nameOf: (id: string) => string;
  onSave: (r: Release) => void;
}) {
  const pendingOf = (pid: string) => pendingFor(pid, tasks, releases);
  const firstWithWork = projects.find((p) => pendingOf(p.id).length)?.id;
  const [projectId, setProjectId] = useState(initialProjectId ?? firstWithWork ?? projects[0]?.id ?? "");
  const pending = useMemo(() => pendingFor(projectId, tasks, releases), [projectId, tasks, releases]);
  const [picked, setPicked] = useState<Set<string>>(
    () =>
      new Set(
        pendingFor(projectId, tasks, releases)
          .filter((t) => !isInternal(t))
          .map((t) => t.id),
      ),
  );
  const [kinds, setKinds] = useState<Record<string, ReleaseKind>>({});
  const [customs, setCustoms] = useState<ReleaseItem[]>([]);
  const [bumpBy, setBumpBy] = useState<Bump | null>(null);
  const [title, setTitle] = useState("");
  const [intro, setIntro] = useState("");
  const [tone, setTone] = useState<ReleaseTone>("customer");
  const [tab, setTab] = useState<"edit" | "preview">("edit");
  const [createdAt] = useState(nowIso);

  const project = projects.find((p) => p.id === projectId);
  const prev = latestOf(projectId, releases);
  const taskItems = pending
    .filter((t) => picked.has(t.id))
    .map((t) => ({ ...toItem(t), kind: kinds[t.id] ?? toItem(t).kind }));
  const items = [...taskItems, ...customs.filter((c) => picked.has(c.id!))];
  const auto = suggestBump(items);
  const by = bumpBy ?? auto;
  const version = bump(prev?.version, by);
  const allIds = [...pending.map((t) => t.id), ...customs.map((c) => c.id!)];
  const allOn = allIds.length > 0 && allIds.every((id) => picked.has(id));

  const pickProject = (id: string) => {
    setProjectId(id);
    setPicked(
      new Set([
        ...pendingFor(id, tasks, releases)
          .filter((t) => !isInternal(t))
          .map((t) => t.id),
        ...customs.filter((c) => picked.has(c.id!)).map((c) => c.id!),
      ]),
    );
    setKinds({});
    setBumpBy(null);
  };
  const toggle = (id: string) =>
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const addCustom = (c: { title: string; note: string; kind: ReleaseKind }) => {
    const id = newId("elle");
    setCustoms((l) => [...l, { id, custom: true, title: c.title, note: c.note || undefined, kind: c.kind, tags: [] }]);
    setPicked((s) => new Set(s).add(id));
  };
  const patchCustom = (id: string, patch: Partial<ReleaseItem>) =>
    setCustoms((l) => l.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  const removeCustom = (id: string) => setCustoms((l) => l.filter((c) => c.id !== id));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!project || !items.length) return;
    onSave({
      id: newId("rel"),
      projectId,
      version,
      title: title.trim() || undefined,
      intro: intro.trim() || undefined,
      createdAt: nowIso(),
      authorId,
      tone,
      items,
    });
  };

  return (
    <Sheet open={open} onClose={onClose} title="Yeni sürüm notu" className="lg:max-w-5xl">
      <form onSubmit={submit} className="flex min-h-full flex-col" style={project ? projectVars(project) : undefined}>
        {/* Mobil: düzenle / önizle */}
        <div className="px-5 pb-3 lg:hidden">
          <div className="grid grid-cols-2 rounded-full bg-muted p-1">
            {(
              [
                { id: "edit", label: "Düzenle", icon: PenLine },
                { id: "preview", label: `Önizleme${items.length ? ` · ${items.length}` : ""}`, icon: Eye },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={cn(
                  "relative flex items-center justify-center gap-1.5 rounded-full py-2 text-sm font-medium transition-colors",
                  tab === t.id ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {tab === t.id && (
                  <motion.span
                    layoutId="rel-tab"
                    className="absolute inset-0 rounded-full bg-card shadow-sm"
                    transition={{ type: "spring", stiffness: 500, damping: 38 }}
                  />
                )}
                <t.icon className="relative size-4" />
                <span className="relative">{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid flex-1 gap-6 px-5 pb-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-8">
          {/* ── Sol: ayarlar ve maddeler ── */}
          <div className={cn("min-w-0 space-y-7", tab === "preview" && "hidden lg:block")}>
            {/* 1. Proje */}
            <Step n={1} title="Hangi proje?">
              <div className="flex flex-wrap gap-2">
                {projects.map((p) => {
                  const n = pendingOf(p.id).length;
                  const on = p.id === projectId;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => pickProject(p.id)}
                      aria-pressed={on}
                      style={{ ...projectVars(p), ...(on ? { background: tint(12) } : {}) }}
                      className={cn(
                        "flex shrink-0 items-center gap-2 rounded-full border py-1.5 pr-2 pl-3 text-sm transition-all",
                        on
                          ? "border-(--pc) font-medium text-foreground"
                          : "border-border bg-card text-muted-foreground hover:border-(--pc) hover:text-foreground",
                      )}
                    >
                      <ColorDot color={p.color} custom={p.customColor} className="size-2.5" />
                      {p.name}
                      <span
                        className={cn(
                          "grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[0.7rem] tabular-nums",
                          n ? "bg-(--pc) text-primary-foreground" : "bg-muted text-muted-foreground",
                        )}
                        title={n ? `${n} biten iş hazır` : "Biten iş yok"}
                      >
                        {n}
                      </span>
                    </button>
                  );
                })}
              </div>
            </Step>

            {/* 2. Sürüm */}
            <Step
              n={2}
              title="Sürüm"
              aside={
                <span className="flex items-center gap-1.5 font-mono text-xs text-muted-foreground">
                  {prev ? <span>v{prev.version}</span> : <span>İlk not</span>}
                  <span aria-hidden>→</span>
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.span
                      key={version}
                      initial={{ y: 8, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      exit={{ y: -8, opacity: 0 }}
                      className="rounded-md bg-foreground px-1.5 py-0.5 font-semibold text-background"
                    >
                      v{version}
                    </motion.span>
                  </AnimatePresence>
                </span>
              }
            >
              <div role="radiogroup" aria-label="Sürüm artışı" className="grid grid-cols-3 gap-2">
                {BUMPS.map((b) => {
                  const on = by === b.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => setBumpBy(b.id)}
                      className={cn(
                        "relative flex flex-col items-start rounded-xl border px-3 py-2.5 text-left transition-all",
                        on
                          ? "border-primary bg-primary/8 shadow-[0_0_0_3px] shadow-primary/12"
                          : "border-border bg-card hover:border-muted-foreground/40",
                      )}
                    >
                      <span className={cn("text-xs font-medium", on ? "text-primary" : "text-muted-foreground")}>
                        {b.label}
                      </span>
                      <span className="mt-0.5 font-mono text-base font-semibold tracking-tight">
                        {bump(prev?.version, b.id)}
                      </span>
                      <span className="mt-0.5 text-[0.68rem] text-muted-foreground">{b.hint}</span>
                      {auto === b.id && (
                        <span
                          title="Seçtiğin maddelere göre öneri"
                          className="absolute -top-2 right-2 flex items-center gap-0.5 rounded-full bg-primary px-1.5 py-0.5 text-[0.6rem] font-semibold text-primary-foreground shadow-sm"
                        >
                          <Sparkles className="size-2.5" />
                          önerilen
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <label className="mt-3 flex items-center gap-2 border-b border-dashed border-border pb-1.5 transition-colors focus-within:border-primary">
                <PenLine className="size-4 shrink-0 text-muted-foreground" />
                <input
                  value={title}
                  maxLength={80}
                  onChange={(e) => setTitle(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
                  placeholder="Bu sürüme bir başlık ver… (isteğe bağlı)"
                  className="w-full bg-transparent py-1 font-display text-[0.95rem] font-medium outline-none placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:text-muted-foreground"
                />
                {title && (
                  <span className="shrink-0 text-[0.68rem] text-muted-foreground tabular-nums">{title.length}/80</span>
                )}
              </label>
            </Step>

            {/* 3. Maddeler */}
            <Step
              n={3}
              title="Neler var?"
              sub="Biten işler + kendi yazdıkların"
              aside={
                allIds.length > 0 && (
                  <button
                    type="button"
                    className="text-xs font-medium text-primary hover:underline"
                    onClick={() => setPicked(allOn ? new Set() : new Set(allIds))}
                  >
                    {allOn ? "Hiçbirini seçme" : "Hepsini seç"}
                  </button>
                )
              }
            >
              <ul className="space-y-1.5">
                <AnimatePresence initial={false}>
                  {pending.map((t) => (
                    <ItemRow
                      key={t.id}
                      on={picked.has(t.id)}
                      onToggle={() => toggle(t.id)}
                      title={t.title}
                      sub={`${t.description ?? nameOf(t.assigneeId)}${isInternal(t) ? " · iç iş" : ""}`}
                      kind={kinds[t.id] ?? toItem(t).kind}
                      onCycle={() => setKinds((k) => ({ ...k, [t.id]: nextKind(k[t.id] ?? toItem(t).kind) }))}
                    />
                  ))}
                  {customs.map((c) => (
                    <ItemRow
                      key={c.id}
                      custom
                      on={picked.has(c.id!)}
                      onToggle={() => toggle(c.id!)}
                      title={c.title}
                      sub={c.note}
                      kind={c.kind}
                      onCycle={() => patchCustom(c.id!, { kind: nextKind(c.kind) })}
                      onEdit={(title, note) => patchCustom(c.id!, { title, note: note || undefined })}
                      onRemove={() => removeCustom(c.id!)}
                    />
                  ))}
                </AnimatePresence>
              </ul>
              {pending.length === 0 && customs.length === 0 && (
                <p className="mb-2 rounded-xl bg-muted/50 px-4 py-3 text-center text-xs text-muted-foreground">
                  Bu projede son sürümden beri biten iş yok — aşağıdan kendin yazabilirsin.
                </p>
              )}
              <Composer onAdd={addCustom} />
            </Step>

            {/* 4. Kısa not */}
            <Step n={4} title="Müşteriye kısa bir not" sub="İsteğe bağlı · notun en başında görünür">
              <div className="relative">
                <textarea
                  value={intro}
                  onChange={(e) => setIntro(e.target.value)}
                  maxLength={280}
                  rows={3}
                  placeholder="Merhaba! Bu sürümde kasada beklemeyi azaltmaya odaklandık…"
                  className="w-full resize-none rounded-xl border border-border bg-card px-3.5 py-2.5 font-serif text-[0.95rem] leading-relaxed italic transition-colors outline-none placeholder:font-sans placeholder:text-sm placeholder:text-muted-foreground placeholder:not-italic focus:border-primary"
                />
                <span className="pointer-events-none absolute right-3 bottom-2.5 text-[0.68rem] text-muted-foreground tabular-nums">
                  {intro.length}/280
                </span>
              </div>
            </Step>
          </div>

          {/* ── Sağ: canlı önizleme ── */}
          <div className={cn("min-w-0", tab === "edit" && "hidden lg:block")}>
            <div className="lg:sticky lg:top-0">
              <div className="mb-3 flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <span className="relative flex size-2">
                    <span className="absolute inset-0 animate-ping rounded-full bg-success/60" />
                    <span className="relative size-2 rounded-full bg-success" />
                  </span>
                  Canlı önizleme
                </p>
                <ToneSwitch value={tone} onChange={setTone} size="sm" />
              </div>
              <Paper
                project={project}
                version={version}
                title={title}
                intro={intro}
                tone={tone}
                items={items}
                createdAt={createdAt}
                author={nameOf(authorId)}
                nameOf={nameOf}
              />
            </div>
          </div>
        </div>

        <div className="sticky bottom-0 flex items-center gap-2 border-t border-border bg-card/95 px-5 py-3.5 backdrop-blur">
          <Summary items={items} />
          <Button type="button" variant="ghost" onClick={onClose} className="ml-auto">
            Vazgeç
          </Button>
          <Button type="submit" disabled={!items.length}>
            <Rocket className="size-4" />
            <span className="hidden sm:inline">Notu kaydet</span>
            <span className="sm:hidden">Kaydet</span>
          </Button>
        </div>
      </form>
    </Sheet>
  );
}

/* ─── Parçalar ────────────────────────────────────────────────────────────── */

function Step({
  n,
  title,
  sub,
  aside,
  children,
}: {
  n: number;
  title: string;
  sub?: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="mb-2.5 flex items-center gap-2.5">
        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-foreground font-mono text-[0.7rem] font-semibold text-background">
          {n}
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          <h3 className="text-sm font-semibold">{title}</h3>
          {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

function KindPill({ kind, onCycle }: { kind: ReleaseKind; onCycle: () => void }) {
  return (
    <button
      type="button"
      onClick={onCycle}
      title={`Tür: ${KINDS[kind].label} — değiştirmek için tıkla`}
      className={cn(
        "group/pill flex shrink-0 items-center gap-1 rounded-full py-0.5 pr-1.5 pl-2 text-[0.7rem] font-medium transition-transform hover:scale-105 active:scale-95",
        KIND_TONE[kind],
      )}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={kind}
          initial={{ y: 6, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -6, opacity: 0 }}
        >
          {KINDS[kind].emoji} {KINDS[kind].label}
        </motion.span>
      </AnimatePresence>
      <RefreshCw className="size-2.5 opacity-50 transition-transform duration-300 group-hover/pill:rotate-180 group-hover/pill:opacity-100" />
    </button>
  );
}

function Checkbox({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      aria-label={label}
      onClick={onClick}
      className={cn(
        "mt-0.5 grid size-5 shrink-0 place-items-center rounded-[0.45rem] border-[1.5px] transition-colors",
        on ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card hover:border-primary/60",
      )}
    >
      <motion.svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth={2.6}>
        <motion.path
          d="M3.5 8.5l3 3 6-7"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={{ pathLength: on ? 1 : 0, opacity: on ? 1 : 0 }}
          transition={{ duration: 0.22 }}
        />
      </motion.svg>
    </button>
  );
}

function ItemRow({
  on,
  onToggle,
  title,
  sub,
  kind,
  onCycle,
  custom,
  onEdit,
  onRemove,
}: {
  on: boolean;
  onToggle: () => void;
  title: string;
  sub?: string;
  kind: ReleaseKind;
  onCycle: () => void;
  custom?: boolean;
  onEdit?: (title: string, note: string) => void;
  onRemove?: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ title, note: sub ?? "" });
  const startEdit = () => {
    setDraft({ title, note: sub ?? "" });
    setEditing(true);
  };
  const save = () => {
    if (draft.title.trim()) onEdit?.(draft.title.trim(), draft.note.trim());
    setEditing(false);
  };
  const keys = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      save();
    }
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setEditing(false);
    }
  };

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: -6, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, x: -12, transition: { duration: 0.15 } }}
      className={cn(
        "group flex items-start gap-3 rounded-xl border px-3 py-2.5 transition-colors",
        on ? "border-primary/35 bg-primary/[0.04]" : "border-border bg-card",
        custom && !on && "border-dashed",
      )}
    >
      <Checkbox on={on} onClick={onToggle} label={title} />
      {editing ? (
        <div className="min-w-0 flex-1 space-y-1">
          <input
            autoFocus
            value={draft.title}
            onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
            onKeyDown={keys}
            maxLength={90}
            className="w-full rounded-md bg-muted/60 px-2 py-1 text-sm font-medium outline-none focus:ring-2 focus:ring-primary/30"
          />
          <input
            value={draft.note}
            onChange={(e) => setDraft((d) => ({ ...d, note: e.target.value }))}
            onKeyDown={keys}
            maxLength={140}
            placeholder="Kısa açıklama (isteğe bağlı)"
            className="w-full rounded-md bg-muted/60 px-2 py-1 text-xs outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-primary/30"
          />
        </div>
      ) : (
        <div className="min-w-0 flex-1">
          <button type="button" onClick={onToggle} className="block w-full text-left">
            <span className={cn("block text-sm leading-snug font-medium", !on && "text-foreground/70")}>
              {custom && (
                <span className="mr-1.5 inline-block rounded-md bg-accent/40 px-1.5 py-px align-[1px] text-[0.6rem] font-semibold tracking-wide text-accent-foreground uppercase dark:bg-accent/25 dark:text-accent">
                  elle
                </span>
              )}
              {title}
            </span>
            {sub && <span className="mt-0.5 line-clamp-2 block text-xs text-muted-foreground">{sub}</span>}
          </button>
          {custom && (
            <span className="mt-1.5 flex gap-3 text-xs font-medium lg:hidden">
              <button
                type="button"
                onClick={startEdit}
                className="flex items-center gap-1 text-muted-foreground hover:text-foreground"
              >
                <Pencil className="size-3" />
                Düzenle
              </button>
              <button
                type="button"
                onClick={() => onRemove?.()}
                className="flex items-center gap-1 text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="size-3" />
                Sil
              </button>
            </span>
          )}
        </div>
      )}
      <div className="flex shrink-0 items-center gap-1">
        {editing ? (
          <>
            <IconBtn label="Kaydet" onClick={save}>
              <Check className="size-3.5" />
            </IconBtn>
            <IconBtn label="Vazgeç" onClick={() => setEditing(false)}>
              <X className="size-3.5" />
            </IconBtn>
          </>
        ) : (
          <>
            {custom && (
              <span className="hidden items-center gap-0.5 transition-opacity lg:flex lg:opacity-0 lg:group-focus-within:opacity-100 lg:group-hover:opacity-100">
                <IconBtn label="Düzenle" onClick={startEdit}>
                  <Pencil className="size-3.5" />
                </IconBtn>
                <IconBtn label="Sil" onClick={() => onRemove?.()} danger>
                  <Trash2 className="size-3.5" />
                </IconBtn>
              </span>
            )}
            <KindPill kind={kind} onCycle={onCycle} />
          </>
        )}
      </div>
    </motion.li>
  );
}

function IconBtn({
  label,
  onClick,
  danger,
  children,
}: {
  label: string;
  onClick: () => void;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        "grid size-7 place-items-center rounded-lg text-muted-foreground transition-colors",
        danger ? "hover:bg-destructive/10 hover:text-destructive" : "hover:bg-muted hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

/** "Kendi maddeni ekle" — yaz, türünü seç, Enter */
function Composer({ onAdd }: { onAdd: (c: { title: string; note: string; kind: ReleaseKind }) => void }) {
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [kind, setKind] = useState<ReleaseKind>("new");
  const input = useRef<HTMLInputElement>(null);
  const open = title.trim().length > 0;

  const add = () => {
    if (!title.trim()) return;
    onAdd({ title: title.trim(), note: note.trim(), kind });
    setTitle("");
    setNote("");
    input.current?.focus();
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      add();
    }
  };

  return (
    <div
      className={cn(
        "mt-2 rounded-xl border border-dashed transition-colors",
        open ? "border-primary/50 bg-primary/[0.03]" : "border-border hover:border-muted-foreground/40",
      )}
    >
      <label className="flex items-center gap-2.5 px-3 py-2.5">
        <span
          className={cn(
            "grid size-5 shrink-0 place-items-center rounded-[0.45rem] transition-colors",
            open ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
          )}
        >
          <Plus className="size-3.5" strokeWidth={2.5} />
        </span>
        <input
          ref={input}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={onKey}
          maxLength={90}
          placeholder="Kendi maddeni ekle… (ör. Yardım menüsüne kısa videolar)"
          className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
      </label>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="space-y-2.5 border-t border-dashed border-border px-3 pt-2.5 pb-3">
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                onKeyDown={onKey}
                maxLength={140}
                placeholder="Kısa açıklama (isteğe bağlı)"
                className="w-full rounded-lg bg-muted/60 px-2.5 py-1.5 text-xs outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-primary/25"
              />
              <div className="flex flex-wrap items-center gap-1.5">
                {KIND_ORDER.map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      setKind(k);
                      input.current?.focus();
                    }}
                    aria-pressed={kind === k}
                    className={cn(
                      "rounded-full px-2.5 py-1 text-[0.72rem] font-medium transition-all",
                      kind === k ? cn(KIND_TONE[k], "ring-1 ring-current/30") : "text-muted-foreground hover:bg-muted",
                    )}
                  >
                    {KINDS[k].emoji} {KINDS[k].label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={add}
                  className="ml-auto flex items-center gap-1.5 rounded-full bg-foreground px-3 py-1 text-[0.72rem] font-semibold text-background transition-transform hover:scale-105 active:scale-95"
                >
                  Ekle
                  <CornerDownLeft className="size-3" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Önizleme: gerçek bir sürüm notu kâğıdı */
function Paper({
  project,
  version,
  title,
  intro,
  tone,
  items,
  createdAt,
  author,
  nameOf,
}: {
  project?: Project;
  version: string;
  title: string;
  intro: string;
  tone: ReleaseTone;
  items: ReleaseItem[];
  createdAt: string;
  author: string;
  nameOf: (id: string) => string;
}) {
  const date = new Date(createdAt).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
  // Müşteri notunun imzası: Ayarlar › Şirket adı (boşsa imza yok)
  const company = useSettings((s) => s.company.name).trim();
  return (
    <div className="relative">
      {/* Arkadaki kâğıtlar */}
      <div
        aria-hidden
        className="absolute inset-x-3 -bottom-2 h-full rotate-[1.2deg] rounded-2xl border border-border bg-card/70"
      />
      <div
        aria-hidden
        className="absolute inset-x-1.5 -bottom-1 h-full -rotate-[0.6deg] rounded-2xl border border-border bg-card/85"
      />

      <div className="shadow-soft relative overflow-hidden rounded-2xl border border-border bg-card">
        <div
          aria-hidden
          className="h-1.5 bg-[linear-gradient(90deg,var(--pc),color-mix(in_oklab,var(--pc)_40%,transparent))]"
        />
        <div className="px-5 pt-4 pb-5">
          <div className="flex items-center gap-2">
            {project && <ColorDot color={project.color} custom={project.customColor} className="size-2.5" />}
            <span className="truncate font-mono text-[0.7rem] font-medium tracking-[0.14em] text-muted-foreground uppercase">
              {project?.name}
            </span>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={version}
                initial={{ scale: 0.6, opacity: 0, rotate: -8 }}
                animate={{ scale: 1, opacity: 1, rotate: 0 }}
                exit={{ scale: 0.6, opacity: 0 }}
                transition={{ type: "spring", stiffness: 420, damping: 22 }}
                className="ml-auto rounded-full px-2.5 py-0.5 font-mono text-sm font-bold text-(--pc)"
                style={{ background: tint(14) }}
              >
                v{version}
              </motion.span>
            </AnimatePresence>
          </div>

          <h3 className="mt-3 font-display text-xl leading-tight font-semibold tracking-tight">
            {tone === "customer" ? `🚀 ${title.trim() || "Bu sürümde neler var?"}` : title.trim() || `Sürüm ${version}`}
          </h3>
          <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Avatar name={author} size="xs" />
            <span className="truncate">{author}</span>
            <span aria-hidden>·</span>
            <span>{date}</span>
          </p>

          <ReleaseIntro text={intro} className="mt-4" />

          <div className="mt-4 border-t border-dashed border-border pt-4">
            <ReleaseBody items={items} tone={tone} nameOf={nameOf} live empty={<EmptyArt />} />
          </div>

          {tone === "customer" && items.length > 0 && (
            <p className="mt-5 flex items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
              <span>Görüşleriniz bizim için değerli. Teşekkürler! 💛</span>
              {company && <span className="shrink-0 font-medium">{company}</span>}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function EmptyArt() {
  return (
    <div className="flex flex-col items-center py-6 text-center">
      <div className="relative grid size-20 place-items-center">
        <span className="absolute inset-0 rounded-full border border-dashed border-border" />
        <motion.span
          aria-hidden
          className="absolute inset-0"
          animate={{ rotate: 360 }}
          transition={{ duration: 9, repeat: Infinity, ease: "linear" }}
        >
          <span className="absolute -top-1 left-1/2 size-2 -translate-x-1/2 rounded-full bg-(--pc)" />
          <span className="absolute bottom-2 -left-0.5 size-1.5 rounded-full bg-primary/50" />
        </motion.span>
        <motion.span
          className="text-3xl"
          animate={{ y: [0, -5, 0], rotate: [0, -6, 0] }}
          transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
        >
          🚀
        </motion.span>
      </div>
      <p className="mt-3 font-display text-sm font-semibold">Not burada canlanacak</p>
      <p className="mt-0.5 max-w-56 text-xs text-muted-foreground">Soldan bir iş seç ya da kendi maddeni yaz.</p>
    </div>
  );
}

function Summary({ items }: { items: ReleaseItem[] }) {
  if (!items.length) return <span className="text-xs text-muted-foreground">Henüz madde yok</span>;
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
      <span className="font-semibold text-foreground tabular-nums">{items.length} madde</span>
      {KIND_ORDER.map((k) => {
        const n = items.filter((i) => i.kind === k).length;
        if (!n) return null;
        return (
          <span key={k} className="hidden items-center gap-1 sm:flex">
            <span className={cn("size-1.5 rounded-full", KIND_DOT[k])} />
            {n} {KINDS[k].label.toLocaleLowerCase("tr")}
          </span>
        );
      })}
    </span>
  );
}
