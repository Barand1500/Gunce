"use client";

import { Check, Rocket } from "lucide-react";
import { useMemo, useState } from "react";
import { ColorDot } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import { Select, type SelectOption } from "@/components/ui/select";
import { Sheet } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import type { Project, Task } from "@/server/types";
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
  type ReleaseKind,
  type ReleaseTone,
} from "../model";
import { KIND_TONE, ReleaseBody, ToneSwitch } from "./release-body";

const BUMPS: { id: Bump; label: string }[] = [
  { id: "patch", label: "Yama" },
  { id: "minor", label: "Ara sürüm" },
  { id: "major", label: "Büyük sürüm" },
];

/** Yeni sürüm notu: proje → biten işler → sürüm → dil, canlı önizlemeyle. Her açılışta yeniden kurulur (`key`). */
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
  const [bumpBy, setBumpBy] = useState<Bump | null>(null);
  const [title, setTitle] = useState("");
  const [tone, setTone] = useState<ReleaseTone>("customer");

  const project = projects.find((p) => p.id === projectId);
  const prev = latestOf(projectId, releases);
  const items = pending
    .filter((t) => picked.has(t.id))
    .map((t) => ({ ...toItem(t), kind: kinds[t.id] ?? toItem(t).kind }));
  const auto = suggestBump(items);
  const by = bumpBy ?? auto;
  const version = bump(prev?.version, by);

  const pickProject = (id: string) => {
    setProjectId(id);
    setPicked(
      new Set(
        pendingFor(id, tasks, releases)
          .filter((t) => !isInternal(t))
          .map((t) => t.id),
      ),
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
  const cycleKind = (t: Task) => {
    const cur = kinds[t.id] ?? toItem(t).kind;
    setKinds((k) => ({ ...k, [t.id]: KIND_ORDER[(KIND_ORDER.indexOf(cur) + 1) % KIND_ORDER.length] }));
  };

  const options: SelectOption[] = projects.map((p) => {
    const n = pendingOf(p.id).length;
    return { value: p.id, label: p.name, hint: n ? `${n} hazır` : undefined };
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!project || !items.length) return;
    onSave({
      id: newId("rel"),
      projectId,
      version,
      title: title.trim() || undefined,
      createdAt: nowIso(),
      authorId,
      tone,
      items,
    });
  };

  return (
    <Sheet open={open} onClose={onClose} title="Yeni sürüm notu" className="lg:max-w-4xl">
      <form onSubmit={submit} className="flex flex-col">
        <div className="grid gap-6 px-5 pb-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          {/* Sol: ayarlar ve maddeler */}
          <div className="min-w-0 space-y-5">
            <Select label="Proje" value={projectId} onChange={pickProject} options={options} />

            <div>
              <div className="mb-2 flex items-baseline justify-between gap-2">
                <p className="text-xs font-medium text-muted-foreground">Sürüm</p>
                <p className="font-mono text-xs text-muted-foreground">
                  {prev ? `v${prev.version} → ` : "İlk not · "}
                  <span className="font-semibold text-foreground">v{version}</span>
                </p>
              </div>
              <div role="radiogroup" aria-label="Sürüm artışı" className="flex flex-wrap gap-2">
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
                        "relative rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
                        on
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border text-muted-foreground hover:border-muted-foreground/40 hover:text-foreground",
                      )}
                    >
                      {b.label}
                      <span className="ml-1.5 font-mono opacity-70">{bump(prev?.version, b.id)}</span>
                      {auto === b.id && (
                        <span
                          title="Seçilen işlere göre öneri"
                          className="absolute -top-1 -right-1 size-2.5 rounded-full bg-primary ring-2 ring-card"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <Field
              label="Başlık (isteğe bağlı)"
              value={title}
              maxLength={80}
              onChange={(e) => setTitle(e.target.value)}
            />

            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-muted-foreground">
                  Biten işler <span className="opacity-70">· son sürümden beri</span>
                </p>
                {pending.length > 0 && (
                  <button
                    type="button"
                    className="text-xs font-medium text-primary hover:underline"
                    onClick={() =>
                      setPicked(picked.size === pending.length ? new Set() : new Set(pending.map((t) => t.id)))
                    }
                  >
                    {picked.size === pending.length ? "Hiçbirini seçme" : "Hepsini seç"}
                  </button>
                )}
              </div>
              {pending.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
                  Bu projede son sürümden beri biten iş yok.
                  <br />
                  Görevler “Bitti” sütununa geçince burada görünür.
                </div>
              ) : (
                <ul className="space-y-1.5">
                  {pending.map((t) => {
                    const on = picked.has(t.id);
                    const kind = kinds[t.id] ?? toItem(t).kind;
                    return (
                      <li
                        key={t.id}
                        className={cn(
                          "flex items-start gap-3 rounded-xl border px-3 py-2.5 transition-colors",
                          on ? "border-primary/40 bg-primary/5" : "border-border",
                        )}
                      >
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={on}
                          aria-label={t.title}
                          onClick={() => toggle(t.id)}
                          className={cn(
                            "mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border transition-colors",
                            on ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card",
                          )}
                        >
                          {on && <Check className="size-3.5" strokeWidth={3} />}
                        </button>
                        <button type="button" onClick={() => toggle(t.id)} className="min-w-0 flex-1 text-left">
                          <span className="block text-sm leading-snug font-medium">{t.title}</span>
                          <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                            {t.description ?? nameOf(t.assigneeId)}
                            {isInternal(t) && " · iç iş"}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => cycleKind(t)}
                          title="Türünü değiştir"
                          className={cn("shrink-0 rounded-full px-2 py-0.5 text-[0.7rem] font-medium", KIND_TONE[kind])}
                        >
                          {KINDS[kind].label}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          {/* Sağ: canlı önizleme */}
          <div className="min-w-0">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-muted-foreground">Önizleme</p>
              <ToneSwitch value={tone} onChange={setTone} size="sm" />
            </div>
            <div className="rounded-2xl border border-border bg-muted/40 p-4 lg:sticky lg:top-0">
              <div className="mb-3 flex items-center gap-2">
                {project && <ColorDot color={project.color} custom={project.customColor} className="size-2.5" />}
                <span className="truncate text-sm font-medium">{project?.name}</span>
                <span className="ml-auto font-display text-lg font-semibold tracking-tight">v{version}</span>
              </div>
              {tone === "customer" && (
                <p className="mb-3 font-display text-base font-semibold">
                  🚀 {title.trim() || "Bu sürümde neler var?"}
                </p>
              )}
              {tone === "tech" && title.trim() && <p className="mb-3 text-sm font-semibold">{title.trim()}</p>}
              <ReleaseBody items={items} tone={tone} nameOf={nameOf} />
              {tone === "customer" && items.length > 0 && (
                <p className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">
                  Görüşleriniz bizim için değerli. Teşekkürler! 💛 — GÜZEL Teknoloji
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="sticky bottom-0 flex items-center justify-end gap-2 border-t border-border bg-card px-5 py-4">
          <span className="mr-auto text-xs text-muted-foreground">{items.length} madde</span>
          <Button type="button" variant="ghost" onClick={onClose}>
            Vazgeç
          </Button>
          <Button type="submit" disabled={!items.length}>
            <Rocket className="size-4" />
            Notu kaydet
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
