"use client";

import { AnimatePresence, motion } from "motion/react";
import { BookmarkPlus, Check, Pencil, X } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/stores/workspace";
import { useSavedTemplates, useTemplates, type SavedTemplate } from "../templates";

/**
 * Kayıtlı aşama şablonları: seç, adını değiştir, sil. Hiç yoksa nasıl kaydedileceğini söyleyen sakin bir not.
 * before: listenin başına konacak seçenek (ör. "Sonra eklerim"), after: sona (ör. "Kendim eklerim").
 */
export function TemplateChips({
  selected,
  onPick,
  before,
  after,
  accent = "primary",
  emptyHint = "Kayıtlı şablonun yok. Bir projenin aşamalarını düzenlerken “Şablon olarak kaydet” de; burada seçilir.",
}: {
  selected?: string;
  onPick: (t: SavedTemplate) => void;
  before?: React.ReactNode;
  after?: React.ReactNode;
  /** Seçili/üzerine gelme rengi: form (primary) ya da proje rengi */
  accent?: "primary" | "project";
  emptyHint?: string;
}) {
  const list = useSavedTemplates();
  const rename = useTemplates((s) => s.rename);
  const remove = useTemplates((s) => s.remove);
  const restore = useTemplates((s) => s.restore);
  const toast = useWorkspace((s) => s.toast);
  const [managing, setManaging] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("");

  const drop = (t: SavedTemplate) => {
    remove(t.id);
    toast(`“${t.label}” şablonu silindi`, "info", { label: "Geri al", run: () => restore(t) });
  };
  const commit = (t: SavedTemplate) => {
    if (name.trim() && name.trim() !== t.label) rename(t.id, name);
    setEditing(null);
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Aşama şablonu">
        {before}
        <AnimatePresence initial={false}>
          {list.map((t) => {
            const on = selected === t.id;
            return (
              <motion.span
                key={t.id}
                layout
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={{ type: "spring", stiffness: 480, damping: 30 }}
                className="flex"
              >
                {editing === t.id ? (
                  <div
                    className="flex h-9 items-center gap-1 rounded-full border border-primary/50 bg-card pr-1 pl-3.5"
                  >
                    <input
                      autoFocus
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      onBlur={() => commit(t)}
                      onKeyDown={(e) => {
                        // İç içe form olmasın diye div: Enter dıştaki formu göndermesin
                        if (e.key === "Enter") {
                          e.preventDefault();
                          commit(t);
                        }
                        if (e.key === "Escape") setEditing(null);
                      }}
                      maxLength={40}
                      aria-label="Şablon adı"
                      className="w-32 bg-transparent text-xs font-medium outline-none"
                    />
                    <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => commit(t)} aria-label="Kaydet" className="grid size-7 place-items-center rounded-full text-primary hover:bg-primary/10">
                      <Check className="size-3.5" />
                    </button>
                  </div>
                ) : (
                  <span
                    className={cn(
                      "flex h-9 items-center rounded-full border text-xs font-medium transition-colors",
                      on
                        ? accent === "project"
                          ? "border-(--pc) bg-(--pc) text-white"
                          : "border-primary bg-primary text-primary-foreground"
                        : cn(
                            "border-border bg-card text-muted-foreground hover:text-foreground",
                            accent === "project" && "hover:border-(--pc) hover:text-(--pc)",
                          ),
                    )}
                  >
                    <button
                      type="button"
                      aria-pressed={on}
                      title={t.steps.join(" → ")}
                      onClick={() => (managing ? (setEditing(t.id), setName(t.label)) : onPick(t))}
                      className={cn("flex h-full items-center gap-1.5", managing ? "pr-1 pl-3.5" : "px-3.5")}
                    >
                      {managing && <Pencil className="size-3 opacity-60" />}
                      {t.label}
                      <span className="font-normal opacity-60 tabular-nums">· {t.steps.length}</span>
                    </button>
                    {managing && (
                      <button
                        type="button"
                        onClick={() => drop(t)}
                        aria-label={`“${t.label}” şablonunu sil`}
                        className="mr-1 grid size-7 place-items-center rounded-full hover:bg-destructive/10 hover:text-destructive"
                      >
                        <X className="size-3.5" />
                      </button>
                    )}
                  </span>
                )}
              </motion.span>
            );
          })}
        </AnimatePresence>
        {after}
        {list.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setManaging((v) => !v);
              setEditing(null);
            }}
            className="ml-0.5 h-9 rounded-full px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            {managing ? "Tamam" : "Düzenle"}
          </button>
        )}
      </div>
      {list.length === 0 && (
        <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
          <BookmarkPlus className="mt-px size-3.5 shrink-0" />
          {emptyHint}
        </p>
      )}
    </div>
  );
}

/** Aşama düzenleyicide: mevcut aşamaları adlandırıp şablon olarak sakla */
export function SaveAsTemplate({ steps }: { steps: string[] }) {
  const save = useTemplates((s) => s.save);
  const list = useSavedTemplates();
  const toast = useWorkspace((s) => s.toast);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  if (!steps.length) return null;

  const submit = () => {
    if (!name.trim()) return;
    const replacing = list.some((t) => t.label.toLocaleLowerCase("tr") === name.trim().toLocaleLowerCase("tr"));
    const t = save(name, steps);
    setOpen(false);
    setName("");
    toast(replacing ? `“${t.label}” şablonu güncellendi` : `“${t.label}” şablonu kaydedildi · yeni projede seçebilirsin`);
  };

  return (
    <AnimatePresence mode="wait" initial={false}>
      {open ? (
        <motion.div
          key="form"
          initial={{ opacity: 0, x: 8 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0 }}
          className="flex h-9 items-center gap-1 rounded-full border border-primary/50 bg-card pr-1 pl-3.5"
        >
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                submit();
              }
              if (e.key === "Escape") setOpen(false);
            }}
            maxLength={40}
            placeholder="Şablon adı"
            aria-label="Şablon adı"
            className="w-28 bg-transparent text-xs font-medium outline-none placeholder:text-muted-foreground sm:w-36"
          />
          <button type="button" onClick={submit} disabled={!name.trim()} aria-label="Şablonu kaydet" className="grid size-7 place-items-center rounded-full text-primary hover:bg-primary/10 disabled:opacity-30">
            <Check className="size-3.5" />
          </button>
          <button type="button" onClick={() => setOpen(false)} aria-label="Vazgeç" className="grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-muted">
            <X className="size-3.5" />
          </button>
        </motion.div>
      ) : (
        <motion.button
          key="btn"
          type="button"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setOpen(true)}
          title={`${steps.length} aşamayı şablon olarak sakla`}
          className="flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <BookmarkPlus className="size-3.5" />
          <span className="hidden sm:inline">Şablon olarak kaydet</span>
          <span className="sm:hidden">Şablon</span>
        </motion.button>
      )}
    </AnimatePresence>
  );
}
