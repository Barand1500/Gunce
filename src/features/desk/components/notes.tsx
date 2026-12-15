"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, FileText, Pin, PinOff, Search, Trash2, X } from "lucide-react";
import { useState } from "react";
import { GuniEmpty } from "@/features/guni/empty";
import { relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/stores/workspace";
import { sendToReport } from "../bridge";
import { tagsOf, useDesk, type Note, type NoteTint } from "../store";

/** Not tonları: yalnızca paletten, hafif */
const TINT: Record<NoteTint, string> = {
  0: "bg-card",
  1: "bg-[color-mix(in_srgb,var(--primary)_7%,var(--card))]",
  2: "bg-[color-mix(in_srgb,var(--success)_8%,var(--card))]",
};
const TINT_DOT: Record<NoteTint, string> = {
  0: "bg-card",
  1: "bg-[color-mix(in_srgb,var(--primary)_35%,var(--card))]",
  2: "bg-[color-mix(in_srgb,var(--success)_35%,var(--card))]",
};

export function Notes({ nowIso }: { nowIso: string }) {
  const notes = useDesk((s) => s.notes);
  const addNote = useDesk((s) => s.addNote);
  const [q, setQ] = useState("");
  const [tag, setTag] = useState<string | null>(null);
  const [draft, setDraft] = useState("");

  const allTags = [...new Set(notes.flatMap((n) => tagsOf(n.text)))].sort((a, b) => a.localeCompare(b, "tr"));
  const qn = q.trim().toLocaleLowerCase("tr-TR");
  const shown = notes
    .filter((n) => (!tag || tagsOf(n.text).includes(tag)) && (!qn || n.text.toLocaleLowerCase("tr-TR").includes(qn)))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || (b.updatedAt > a.updatedAt ? 1 : -1));

  const add = () => {
    const t = draft.trim();
    if (!t) return;
    addNote(t);
    setDraft("");
  };

  return (
    <div>
      {/* Yeni not */}
      <div className="rounded-2xl border border-input bg-card/70 transition-[border-color,box-shadow] focus-within:border-primary focus-within:shadow-[0_0_0_4px_color-mix(in_srgb,var(--primary)_14%,transparent)]">
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              add();
            }
          }}
          rows={Math.min(8, Math.max(2, draft.split("\n").length))}
          placeholder="Aklına geleni yaz… “[ ]” ile liste, #etiket ile düzen"
          aria-label="Yeni not"
          className="w-full resize-none bg-transparent px-4 pt-3 text-sm leading-relaxed outline-none placeholder:text-muted-foreground/70"
        />
        <div className="flex items-center justify-between gap-2 px-3 pb-2.5">
          <button
            type="button"
            onClick={() => setDraft((d) => (d && !d.endsWith("\n") ? `${d}\n[ ] ` : `${d}[ ] `))}
            className="flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <Check className="size-3.5" /> Liste satırı
          </button>
          <button
            type="button"
            onClick={add}
            disabled={!draft.trim()}
            className="flex h-8 items-center rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground transition-opacity disabled:opacity-40"
          >
            Not ekle
          </button>
        </div>
      </div>

      {/* Arama + etiketler */}
      {notes.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          <label className="relative mr-1 flex-1 basis-40">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Notlarda ara"
              className="h-9 w-full rounded-full border border-border bg-card/60 pr-3 pl-8 text-sm outline-none focus:border-primary"
            />
          </label>
          {allTags.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTag(tag === t ? null : t)}
              className={cn(
                "flex h-8 items-center gap-1 rounded-full border px-3 text-xs font-medium transition-colors",
                tag === t ? "border-primary/40 bg-primary/10 text-primary" : "border-border text-muted-foreground hover:text-foreground",
              )}
            >
              #{t}
              {tag === t && <X className="size-3" />}
            </button>
          ))}
        </div>
      )}

      {/* Notlar */}
      <div className="mt-3 grid items-start gap-3 sm:grid-cols-2">
        <AnimatePresence initial={false}>
          {shown.map((n) => (
            <NoteCard key={n.id} note={n} nowIso={nowIso} onTag={setTag} />
          ))}
        </AnimatePresence>
      </div>
      {notes.length === 0 && (
        <GuniEmpty mood="think" size="sm" title="Henüz not yok" text="Aklına gelen ilk şeyi yaz, gerisi gelir." />
      )}
      {notes.length > 0 && shown.length === 0 && <GuniEmpty mood="search" size="sm" title="Bulamadım" text="Başka bir kelime dene." />}
    </div>
  );
}

function NoteCard({ note, nowIso, onTag }: { note: Note; nowIso: string; onTag: (t: string) => void }) {
  const updateNote = useDesk((s) => s.updateNote);
  const removeNote = useDesk((s) => s.removeNote);
  const restoreNote = useDesk((s) => s.restoreNote);
  const toggleCheck = useDesk((s) => s.toggleCheck);
  const toast = useWorkspace((s) => s.toast);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(note.text);

  const lines = note.text.split("\n");
  const total = lines.filter((l) => /^\s*\[[\sxX]\]/.test(l)).length;
  const checked = lines.filter((l) => /^\s*\[[xX]\]/.test(l)).length;

  const save = () => {
    setEditing(false);
    const t = text.trim();
    if (!t) return setText(note.text);
    if (t !== note.text) updateNote(note.id, { text: t });
  };

  const remove = () => {
    const n = removeNote(note.id);
    if (n) toast("Not silindi", "info", { label: "Geri al", run: () => restoreNote(n) });
  };

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.18 } }}
      transition={{ type: "spring", stiffness: 380, damping: 30 }}
      className={cn("group/note relative flex flex-col rounded-2xl border border-border p-4 shadow-soft", TINT[note.tint])}
    >
      {note.pinned && (
        <Pin className="absolute top-3 right-3 size-3.5 rotate-45 fill-primary text-primary" aria-label="Sabit" />
      )}

      {editing ? (
        <textarea
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={save}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setText(note.text);
              setEditing(false);
            }
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) save();
          }}
          rows={Math.min(12, Math.max(3, text.split("\n").length + 1))}
          className="w-full resize-none rounded-lg bg-background/60 p-2 text-sm leading-relaxed outline-none ring-1 ring-primary"
        />
      ) : (
        <div
          className="min-h-10 cursor-text space-y-1 pr-4 text-sm leading-relaxed"
          onClick={() => {
            setText(note.text);
            setEditing(true);
          }}
        >
          {lines.map((l, i) => {
            const box = /^\s*\[([\sxX])\]\s?(.*)$/.exec(l);
            if (box) {
              const on = box[1] !== " ";
              return (
                <div key={i} className="flex items-start gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleCheck(note.id, i);
                    }}
                    aria-label={on ? "İşareti kaldır" : "İşaretle"}
                    className={cn(
                      "mt-[3px] grid size-4 shrink-0 place-items-center rounded-[5px] border-[1.5px] transition-colors",
                      on ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/50 hover:border-primary",
                    )}
                  >
                    <motion.svg viewBox="0 0 16 16" className="size-3" fill="none" initial={false} animate={{ scale: on ? 1 : 0 }}>
                      <path d="M3.5 8.5 6.5 11.2 12.5 4.8" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
                    </motion.svg>
                  </button>
                  <span className={cn("transition-colors", on && "text-muted-foreground line-through decoration-muted-foreground/50")}>
                    <Rich text={box[2]} onTag={onTag} />
                  </span>
                </div>
              );
            }
            return l.trim() ? (
              <p key={i} className="break-words whitespace-pre-wrap">
                <Rich text={l} onTag={onTag} />
              </p>
            ) : (
              <div key={i} className="h-2" />
            );
          })}
        </div>
      )}

      {total > 0 && !editing && (
        <div className="mt-3 flex items-center gap-2">
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
            <motion.div
              className="h-full rounded-full bg-primary"
              initial={false}
              animate={{ width: `${(checked / total) * 100}%` }}
              transition={{ type: "spring", stiffness: 200, damping: 26 }}
            />
          </div>
          <span className="text-[11px] text-muted-foreground tabular-nums">
            {checked}/{total}
          </span>
        </div>
      )}

      <footer className="mt-3 flex items-center gap-0.5 text-muted-foreground">
        <span className="mr-auto text-[11px]" suppressHydrationWarning>
          {relativeTime(note.updatedAt, nowIso)}
        </span>
        <IconBtn label={note.pinned ? "Sabitlemeyi kaldır" : "Sabitle"} onClick={() => updateNote(note.id, { pinned: !note.pinned })}>
          {note.pinned ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />}
        </IconBtn>
        <IconBtn label="Rengini değiştir" onClick={() => updateNote(note.id, { tint: (((note.tint + 1) % 3) as NoteTint) })}>
          <span className={cn("size-3.5 rounded-full border border-border", TINT_DOT[((note.tint + 1) % 3) as NoteTint])} />
        </IconBtn>
        <IconBtn
          label="Rapora ekle"
          onClick={() => {
            sendToReport(note.text);
          }}
        >
          <FileText className="size-3.5" />
        </IconBtn>
        <IconBtn label="Sil" onClick={remove} danger>
          <Trash2 className="size-3.5" />
        </IconBtn>
      </footer>
    </motion.article>
  );
}

/** #etiketleri tıklanabilir çipe çevirir */
function Rich({ text, onTag }: { text: string; onTag: (t: string) => void }) {
  const parts = text.split(/((?:^|\s)#[\p{L}\p{N}_-]+)/u);
  return (
    <>
      {parts.map((p, i) => {
        const m = /^(\s?)#([\p{L}\p{N}_-]+)$/u.exec(p);
        if (!m) return <span key={i}>{p}</span>;
        return (
          <span key={i}>
            {m[1]}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onTag(m[2].toLocaleLowerCase("tr-TR"));
              }}
              className="font-medium text-primary hover:underline"
            >
              #{m[2]}
            </button>
          </span>
        );
      })}
    </>
  );
}

function IconBtn({
  label,
  onClick,
  children,
  danger,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        "grid size-8 place-items-center rounded-full transition-[opacity,color,background-color] lg:opacity-0 lg:group-hover/note:opacity-100 lg:focus-visible:opacity-100",
        danger ? "hover:bg-destructive/10 hover:text-destructive" : "hover:bg-background/70 hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}
