"use client";

import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, Check, CloudUpload, FolderOpen, Inbox, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { FileTypeIcon } from "@/components/ui/file-icon";
import { Sheet } from "@/components/ui/sheet";
import { formatBytes } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Storage } from "@/stores/settings";
import { checkFiles, kindOf } from "../upload";

export type UploadTarget = { value: string; label: string; /** CSS arka planı (renk noktası) */ swatch?: string };

type Props = {
  open: boolean;
  onClose: () => void;
  /** Sayfaya sürüklenip bırakılan dosyalar */
  initialFiles: File[];
  initialTarget: string;
  targets: UploadTarget[];
  storage: Storage;
  used: number;
  onUpload: (files: File[], target: string) => void;
};

/**
 * Genel yükleme penceresi: sürükle-bırak / bilgisayardan seç → hedef klasör (ya da Genel) → Yükle.
 * Boyut sınırı ve kota burada denetlenir; uymayanlar kırmızı işaretlenir ve yüklenmez.
 * Her açılışta yeniden kurulur (çağıran `key` değiştirir).
 */
export function UploadDialog({ open, onClose, initialFiles, initialTarget, targets, storage, used, onUpload }: Props) {
  const [picked, setPicked] = useState<File[]>(initialFiles);
  const [target, setTarget] = useState(initialTarget);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const checked = useMemo(() => checkFiles(picked, storage, used), [picked, storage, used]);
  const ok = checked.filter((c) => !c.error);
  const okSize = ok.reduce((a, c) => a + c.file.size, 0);

  const add = (list: FileList | File[] | null) => {
    if (!list?.length) return;
    const incoming = Array.from(list);
    // Aynı dosyayı iki kez ekleme
    setPicked((cur) => [...cur, ...incoming.filter((f) => !cur.some((c) => c.name === f.name && c.size === f.size))]);
  };

  const start = () => {
    if (!ok.length || busy) return;
    setBusy(true);
    // İlerleme çubukları dolsun, sonra kaydet
    const duration = 700 + ok.length * 180;
    window.setTimeout(() => {
      onUpload(
        ok.map((c) => c.file),
        target,
      );
      onClose();
    }, duration);
  };

  return (
    <Sheet open={open} onClose={busy ? () => {} : onClose} title="Dosya yükle" className="lg:max-w-xl">
      <div className="space-y-4 px-5 pb-6">
        <input ref={inputRef} type="file" multiple hidden data-testid="upload-input" onChange={(e) => (add(e.target.files), (e.target.value = ""))} />

        {/* Bırakma alanı */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setOver(false);
            add(e.dataTransfer.files);
          }}
          className={cn(
            "relative grid place-items-center gap-3 overflow-hidden rounded-2xl border-2 border-dashed px-5 py-8 text-center transition-colors",
            over ? "border-primary bg-primary/8" : "border-border bg-muted/40",
            busy && "pointer-events-none opacity-60",
          )}
        >
          <motion.span
            animate={over ? { y: -4, scale: 1.08 } : { y: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 400, damping: 20 }}
            className="grid size-14 place-items-center rounded-2xl bg-card text-primary shadow-soft"
          >
            <CloudUpload className="size-6" />
          </motion.span>
          <div>
            <p className="text-sm font-medium">{over ? "Bırak, yükleyelim" : "Dosyaları buraya sürükle"}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Dosya başına {storage.fileMb} MB · video başına {storage.videoMb} MB
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
            <FolderOpen className="size-4" />
            Bilgisayardan seç
          </Button>
        </div>

        {/* Seçilenler */}
        {checked.length > 0 && (
          <ul className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
            <AnimatePresence initial={false}>
              {checked.map((c, i) => (
                <motion.li
                  key={c.file.name + c.file.size}
                  layout
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  className={cn(
                    "relative flex items-center gap-3 overflow-hidden rounded-xl border px-3 py-2.5",
                    c.error ? "border-destructive/30 bg-destructive/5" : "border-border bg-card",
                  )}
                >
                  <FileTypeIcon name={c.file.name} kind={kindOf(c.file)} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{c.file.name}</span>
                    <span className={cn("flex items-center gap-1 text-xs", c.error ? "text-destructive" : "text-muted-foreground")}>
                      {c.error && <AlertCircle className="size-3" />}
                      {formatBytes(c.file.size)}
                      {c.error && ` · ${c.error}`}
                    </span>
                  </span>
                  {busy && !c.error ? (
                    <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.5 + i * 0.18 }} className="grid size-6 place-items-center rounded-full bg-success text-white">
                      <Check className="size-3.5" strokeWidth={3} />
                    </motion.span>
                  ) : (
                    <button
                      onClick={() => setPicked((cur) => cur.filter((f) => f !== c.file))}
                      aria-label={`${c.file.name} kaldır`}
                      disabled={busy}
                      className="grid size-7 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    >
                      <X className="size-4" />
                    </button>
                  )}
                  {busy && !c.error && (
                    <motion.span
                      className="absolute inset-x-0 bottom-0 h-0.5 bg-primary"
                      initial={{ width: "0%" }}
                      animate={{ width: "100%" }}
                      transition={{ duration: 0.5, delay: i * 0.18, ease: "easeOut" }}
                    />
                  )}
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}

        {/* Hedef + eylemler */}
        <div className="space-y-3 border-t border-border pt-4">
          <div>
            <p className="mb-1.5 text-xs font-medium text-muted-foreground">Nereye yüklensin?</p>
            <div role="radiogroup" aria-label="Hedef klasör" className="flex flex-wrap gap-1.5">
              {targets.map((t) => {
                const on = t.value === target;
                return (
                  <button
                    key={t.value}
                    role="radio"
                    aria-checked={on}
                    disabled={busy}
                    onClick={() => setTarget(t.value)}
                    className={cn(
                      "flex h-9 items-center gap-2 rounded-full border px-3.5 text-xs font-medium transition-colors",
                      on ? "border-primary/50 bg-primary/10 text-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {t.swatch ? (
                      <span className="size-2.5 rounded-full" style={{ background: t.swatch }} />
                    ) : (
                      <Inbox className="size-3.5" />
                    )}
                    {t.label}
                    {on && <Check className="size-3.5 text-primary" strokeWidth={3} />}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex items-center gap-3">
            <p className="flex-1 text-xs text-muted-foreground">
              {ok.length ? (
                <>
                  <span className="font-mono text-foreground">{ok.length}</span> dosya · {formatBytes(okSize)}
                  {checked.length > ok.length && <span className="text-destructive"> · {checked.length - ok.length} yüklenemez</span>}
                </>
              ) : (
                "Henüz dosya seçilmedi"
              )}
            </p>
            <Button variant="ghost" onClick={onClose} disabled={busy}>
              Vazgeç
            </Button>
            <Button onClick={start} disabled={!ok.length || busy}>
              <CloudUpload className="size-4" />
              {busy ? "Yükleniyor…" : "Yükle"}
            </Button>
          </div>
        </div>
      </div>
    </Sheet>
  );
}
