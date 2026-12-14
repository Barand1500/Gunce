"use client";

import { AnimatePresence, motion } from "motion/react";
import { ImagePlus, Paperclip, Send, Sunset, Video, X } from "lucide-react";
import { useRef, useState } from "react";
import { useShell } from "@/components/shell/shell-context";
import { Avatar } from "@/components/ui/avatar";
import { ColorDot } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { formatBytes } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Attachment } from "@/server/types";
import { useWorkspace } from "@/stores/workspace";
import { AttachmentPreview } from "./attachment-preview";
import { useDayDraft } from "@/features/day-close/use-day-draft";

// TODO(Aşama 7): Patron → Ayarlar → Depolama ekranından okunacak
const LIMIT_MB = { IMAGE: 10, VIDEO: 100, FILE: 25 };

function kindOf(f: File): Attachment["kind"] {
  if (f.type.startsWith("image/")) return "IMAGE";
  if (f.type.startsWith("video/")) return "VIDEO";
  return "FILE";
}

export function ReportComposer() {
  const { viewer, projects } = useShell();
  const open = useWorkspace((s) => s.composerOpen);
  const setOpen = useWorkspace((s) => s.setComposer);
  const addReport = useWorkspace((s) => s.addReport);
  const toast = useWorkspace((s) => s.toast);

  const [text, setText] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [files, setFiles] = useState<Attachment[]>([]);
  const [dragging, setDragging] = useState(false);
  // "Günümden doldur": çizelge + görevlerden kural tabanlı taslak
  const { draft } = useDayDraft();
  const fillFromDay = () => {
    if (!draft.lines.length) {
      toast("Bugün için çizelgede ya da görevlerde kayıt yok", "info");
      return;
    }
    setText((cur) => (cur.trim() ? `${cur.trim()}\n${draft.text}` : draft.text));
    setPicked((cur) => [...new Set([...cur, ...draft.projectIds.filter((id) => projects.some((p) => p.id === id))])]);
  };
  const fileRef = useRef<HTMLInputElement>(null);

  const addFiles = (list: FileList | File[]) => {
    const next: Attachment[] = [];
    for (const f of Array.from(list)) {
      const kind = kindOf(f);
      if (f.size > LIMIT_MB[kind] * 1024 * 1024) {
        toast(`${f.name}: en fazla ${LIMIT_MB[kind]} MB`, "info");
        continue;
      }
      next.push({ id: crypto.randomUUID(), kind, name: f.name || "ekran-goruntusu.png", size: f.size, url: URL.createObjectURL(f) });
    }
    setFiles((cur) => [...cur, ...next]);
  };

  const reset = () => {
    setText("");
    setPicked([]);
    setFiles([]);
  };

  const submit = () => {
    if (!text.trim()) return;
    addReport({
      id: crypto.randomUUID(),
      userId: viewer.id,
      createdAt: new Date().toISOString(),
      content: text.trim(),
      projectIds: picked,
      status: "SUBMITTED",
      attachments: files,
      comments: [],
      reactions: 0,
    });
    reset();
    setOpen(false);
    toast("Raporun paylaşıldı");
  };

  return (
    <Sheet open={open} onClose={() => setOpen(false)} title="Bugün ne yaptın?">
      <div
        className={cn("relative px-5 pb-5 transition-colors", dragging && "bg-primary/5")}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          addFiles(e.dataTransfer.files);
        }}
      >
        <div className="flex gap-3">
          <Avatar name={viewer.name} size="md" className="mt-1" />
          <textarea
            autoFocus
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              e.target.style.height = "auto";
              e.target.style.height = `${Math.min(e.target.scrollHeight, 320)}px`;
            }}
            onPaste={(e) => {
              if (e.clipboardData.files.length) {
                e.preventDefault();
                addFiles(e.clipboardData.files);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) submit();
            }}
            placeholder="Neler yaptın, nerede kaldın?"
            className="min-h-[140px] flex-1 resize-none bg-transparent pt-2.5 text-[0.95rem] leading-relaxed outline-none placeholder:text-muted-foreground/70"
          />
        </div>

        {/* Ekler */}
        <AnimatePresence>
          {files.length > 0 && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="flex gap-2 overflow-x-auto pt-3 pb-1">
                <AnimatePresence>
                  {files.map((f) => (
                    <motion.div
                      key={f.id}
                      layout
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                      className="group relative h-24 w-32 shrink-0 overflow-hidden rounded-xl border border-border"
                    >
                      <AttachmentPreview a={f} />
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent px-2 pt-4 pb-1.5 text-[10px] text-white">
                        {formatBytes(f.size)}
                      </div>
                      {f.kind === "VIDEO" && <Video className="absolute top-2 left-2 size-3.5 text-white drop-shadow" />}
                      <button
                        onClick={() => setFiles((cur) => cur.filter((x) => x.id !== f.id))}
                        aria-label="Kaldır"
                        className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full bg-black/55 text-white opacity-90 transition-opacity hover:opacity-100"
                      >
                        <X className="size-3.5" />
                      </button>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Proje seçimi */}
        <div className="mt-4 flex flex-wrap gap-2">
          {projects.map((p) => {
            const on = picked.includes(p.id);
            return (
              <motion.button
                key={p.id}
                whileTap={{ scale: 0.94 }}
                onClick={() => setPicked((cur) => (on ? cur.filter((x) => x !== p.id) : [...cur, p.id]))}
                className={cn(
                  "flex h-8 items-center gap-2 rounded-full border px-3 text-xs font-medium transition-colors",
                  on
                    ? "border-primary/40 bg-primary/10 text-foreground"
                    : "border-border text-muted-foreground hover:border-muted-foreground/40 hover:text-foreground",
                )}
              >
                <ColorDot color={p.color} />
                {p.name}
              </motion.button>
            );
          })}
        </div>

        {/* Alt bar */}
        <div className="mt-5 flex items-center gap-1 border-t border-border pt-4">
          <input
            ref={fileRef}
            type="file"
            multiple
            hidden
            accept="image/*,video/*,.pdf,.zip,.doc,.docx,.xls,.xlsx"
            onChange={(e) => e.target.files && addFiles(e.target.files)}
          />
          <Button variant="ghost" size="icon" onClick={() => fileRef.current?.click()} aria-label="Görsel ekle">
            <ImagePlus className="size-5!" />
          </Button>
          <Button variant="ghost" size="icon" onClick={() => fileRef.current?.click()} aria-label="Dosya ekle">
            <Paperclip className="size-5!" />
          </Button>
          <Button variant="ghost" size="sm" onClick={fillFromDay} className="ml-1 gap-1.5 rounded-full text-primary hover:text-primary">
            <Sunset />
            Günümden doldur
          </Button>
          <div className="flex-1" />
          <Button onClick={submit} disabled={!text.trim()} className="px-5">
            <Send />
            Paylaş
          </Button>
        </div>

        {dragging && (
          <div className="pointer-events-none absolute inset-3 grid place-items-center rounded-2xl border-2 border-dashed border-primary/60 bg-card/80 backdrop-blur-sm">
            <p className="font-medium text-primary">Bırak, ekleyelim</p>
          </div>
        )}
      </div>
    </Sheet>
  );
}
