"use client";

import { Bold, Heading2, Heading3, Lightbulb, Link2, List, ListOrdered, Loader2, Stamp } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { BODY_MAX, NOTE_MAX, TITLE_MAX, type HbSection } from "../types";
import { HbBody, type RefView } from "./render";

export type Draft = { title: string; body: string; sectionId: string; note: string; important: boolean };

/** Araç çubuğu: seçili metni sarar ya da satır başına işaret koyar */
type Tool = {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  key?: string;
  run: (v: string, a: number, b: number) => { v: string; a: number; b: number };
};

const lineStart = (v: string, i: number) => v.lastIndexOf("\n", i - 1) + 1;

/** Seçili satırların başına işaret ekler (zaten varsa kaldırır) */
function prefixLines(mark: (n: number) => string, test: RegExp) {
  return (v: string, a: number, b: number) => {
    const s = lineStart(v, a);
    const e = v.indexOf("\n", b) === -1 ? v.length : v.indexOf("\n", b);
    const lines = v.slice(s, e).split("\n");
    const all = lines.every((l) => test.test(l));
    const next = lines
      .map((l, i) => (all ? l.replace(test, "") : `${mark(i)}${l.replace(/^(#{1,3}|[-*•]|\d+[.)]|!|§)\s+/, "")}`))
      .join("\n");
    return { v: v.slice(0, s) + next + v.slice(e), a: s, b: s + next.length };
  };
}

function wrap(left: string, right: string, placeholder: string) {
  return (v: string, a: number, b: number) => {
    const inner = v.slice(a, b) || placeholder;
    const out = `${left}${inner}${right}`;
    return { v: v.slice(0, a) + out + v.slice(b), a: a + left.length, b: a + left.length + inner.length };
  };
}

const TOOLS: Tool[] = [
  { id: "h2", label: "Başlık", icon: Heading2, run: prefixLines(() => "## ", /^##\s+/) },
  { id: "h3", label: "Alt başlık", icon: Heading3, run: prefixLines(() => "### ", /^###\s+/) },
  { id: "b", label: "Kalın (Ctrl+B)", icon: Bold, key: "b", run: wrap("**", "**", "kalın yazı") },
  { id: "ul", label: "Madde", icon: List, run: prefixLines(() => "- ", /^[-*•]\s+/) },
  { id: "ol", label: "Numaralı madde", icon: ListOrdered, run: prefixLines((i) => `${i + 1}. `, /^\d+[.)]\s+/) },
  {
    id: "a",
    label: "Bağlantı",
    icon: Link2,
    run: (v, a, b) => {
      const text = v.slice(a, b) || "bağlantı";
      const out = `[${text}](https://)`;
      const urlAt = a + text.length + 3;
      return { v: v.slice(0, a) + out + v.slice(b), a: urlAt, b: urlAt + 8 };
    },
  },
  { id: "note", label: "Dikkat notu", icon: Lightbulb, run: prefixLines(() => "! ", /^!\s+/) },
  { id: "rule", label: "Kural", icon: Stamp, run: prefixLines(() => "§ ", /^§\s+/) },
];

export function Editor({
  draft,
  onChange,
  sections,
  refs,
  nameOf,
  isNew,
  dirty,
  canImportant,
  busy,
  desktop,
  onSave,
  onCancel,
}: {
  draft: Draft;
  onChange: (d: Draft) => void;
  sections: HbSection[];
  refs: Record<string, RefView>;
  nameOf: (id: string) => string;
  isNew: boolean;
  dirty: boolean;
  /** Gerekli sayfada patron/müdür: "imzalar yenilensin" seçeneği */
  canImportant: boolean;
  busy: boolean;
  desktop: boolean;
  onSave: () => void;
  onCancel: () => void;
}) {
  const ta = useRef<HTMLTextAreaElement>(null);
  const [tab, setTab] = useState<"write" | "preview">("write");
  const [confirmCancel, setConfirmCancel] = useState(false);
  const set = (patch: Partial<Draft>) => onChange({ ...draft, ...patch });

  // Yazı alanı içeriğe göre uzar (sayfa kendisi kayar; iç kaydırma çubuğu olmaz)
  useEffect(() => {
    const el = ta.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(el.scrollHeight, 380)}px`;
  }, [draft.body, tab, desktop]);

  const apply = (t: Tool) => {
    const el = ta.current;
    if (!el) return;
    const r = t.run(draft.body, el.selectionStart, el.selectionEnd);
    set({ body: r.v });
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(r.a, r.b);
    });
  };

  const onKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    const k = e.key.toLowerCase();
    if (k === "s") {
      e.preventDefault();
      onSave();
      return;
    }
    const t = TOOLS.find((x) => x.key === k);
    if (t) {
      e.preventDefault();
      apply(t);
    }
  };

  const showWrite = desktop || tab === "write";
  const showPreview = desktop || tab === "preview";
  const tooLong = draft.body.length > BODY_MAX;

  return (
    <div className="shadow-soft rounded-2xl border border-border bg-card">
      <div className="px-5 pt-5 lg:px-8 lg:pt-7">
        <input
          value={draft.title}
          onChange={(e) => set({ title: e.target.value })}
          maxLength={TITLE_MAX}
          placeholder="Sayfanın başlığı"
          aria-label="Sayfa başlığı"
          autoFocus={isNew}
          className="w-full bg-transparent font-display text-[1.9rem] leading-tight font-semibold tracking-tight outline-none placeholder:text-muted-foreground/50"
        />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Select
            value={draft.sectionId}
            onChange={(sectionId) => set({ sectionId })}
            options={sections.map((s) => ({ value: s.id, label: `${s.emoji} ${s.title}` }))}
            label="Bölüm"
            className="w-56"
          />
          {!desktop && (
            <div role="tablist" aria-label="Görünüm" className="flex rounded-full bg-muted p-1">
              {(
                [
                  ["write", "Yaz"],
                  ["preview", "Önizle"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  onClick={() => setTab(id)}
                  className={cn(
                    "h-8 rounded-full px-4 text-sm font-medium transition-colors",
                    tab === id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          {!desktop && (
            // Mobilde kaydet hep elin altında (alttaki çubuk sayfanın sonunda kalır)
            <button
              type="button"
              onClick={onSave}
              disabled={busy || tooLong || draft.title.trim().length < 2}
              className="ml-auto inline-flex h-10 items-center gap-1.5 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50"
            >
              {busy && <Loader2 className="size-4 animate-spin" />}
              {isNew ? "Aç" : "Kaydet"}
            </button>
          )}
        </div>
      </div>

      <div className={cn("mt-4 grid border-t border-border", desktop && "grid-cols-2")}>
        {showWrite && (
          <div className={cn("min-w-0", desktop && "border-r border-border")}>
            <div
              role="toolbar"
              aria-label="Yazım araçları"
              className="z-[2] flex lg:sticky lg:top-[calc(var(--viewas,0px)+5.25rem)] flex-wrap items-center gap-0.5 border-b border-border bg-card/95 px-3 py-1.5 backdrop-blur lg:px-5"
            >
              {TOOLS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  title={t.label}
                  aria-label={t.label}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => apply(t)}
                  className="grid size-9 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <t.icon className="size-4" />
                </button>
              ))}
            </div>
            <textarea
              ref={ta}
              value={draft.body}
              onChange={(e) => set({ body: e.target.value })}
              onKeyDown={onKey}
              spellCheck
              aria-label="Sayfanın metni"
              placeholder={
                "## Bir başlık\n\nBuraya yaz. Boş satır yeni paragraf açar.\n\n- Madde\n! Dikkat edilmesi gereken bir şey"
              }
              className="block w-full resize-none bg-transparent px-5 py-4 font-mono text-[13.5px] leading-relaxed outline-none placeholder:text-muted-foreground/50 lg:px-6"
            />
            <p className="border-t border-border px-5 py-2.5 text-xs leading-relaxed text-muted-foreground lg:px-6">
              <code>## başlık</code> · <code>- madde</code> · <code>1. sıra</code> · <code>**kalın**</code> ·{" "}
              <code>[ad](https://…)</code> · <code>! dikkat</code> · <code>§ kural</code>
            </p>
          </div>
        )}
        {showPreview && (
          <div className="min-w-0 px-5 py-5 lg:px-8">
            {!desktop && (
              <h1 className="mb-4 font-display text-2xl font-semibold tracking-tight">{draft.title || "Başlıksız"}</h1>
            )}
            <HbBody body={draft.body} refs={refs} nameOf={nameOf} />
          </div>
        )}
      </div>

      <div className="z-[3] flex flex-wrap items-center gap-3 rounded-b-2xl border-t border-border bg-card/95 px-5 py-3 backdrop-blur lg:sticky lg:bottom-0 lg:px-8">
        <input
          value={draft.note}
          onChange={(e) => set({ note: e.target.value })}
          maxLength={NOTE_MAX}
          placeholder={isNew ? "Kısa bir not (isteğe bağlı)" : "Ne değiştirdin? (isteğe bağlı)"}
          aria-label="Değişiklik notu"
          className="h-10 min-w-0 flex-1 basis-56 rounded-full border border-input bg-background px-4 text-sm outline-none placeholder:text-muted-foreground/70 focus:border-primary"
        />
        {canImportant && (
          <label className="flex cursor-pointer items-center gap-2 text-sm select-none">
            <input
              type="checkbox"
              checked={draft.important}
              onChange={(e) => set({ important: e.target.checked })}
              className="size-4 accent-[var(--primary)]"
            />
            Önemli değişiklik: imzalar yenilensin
          </label>
        )}
        <div className="ml-auto flex items-center gap-2">
          {tooLong && <span className="text-xs text-destructive">Sayfa çok uzun</span>}
          <button
            type="button"
            onClick={() => {
              if (!dirty || confirmCancel) return onCancel();
              setConfirmCancel(true);
              setTimeout(() => setConfirmCancel(false), 3000);
            }}
            className={cn(
              "h-10 rounded-full px-4 text-sm font-medium transition-colors hover:bg-muted",
              confirmCancel ? "text-destructive" : "text-muted-foreground",
            )}
          >
            {confirmCancel ? "Değişiklikler gitsin mi?" : "Vazgeç"}
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={busy || tooLong || draft.title.trim().length < 2}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-[0_8px_20px_-8px_var(--primary)] transition-transform active:scale-[0.97] disabled:opacity-50"
          >
            {busy && <Loader2 className="size-4 animate-spin" />}
            {isNew ? "Sayfayı aç" : "Kaydet"}
          </button>
        </div>
      </div>
    </div>
  );
}
