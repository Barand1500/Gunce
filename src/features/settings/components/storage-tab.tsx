"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { fileCategory } from "@/components/ui/file-icon";
import { Select, type SelectOption } from "@/components/ui/select";
import { useAllFiles, useFiles } from "@/features/files/store";
import { formatBytes } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { FileItem, Project } from "@/server/types";
import { GB, useSettings, type Storage } from "@/stores/settings";
import { useWorkspace } from "@/stores/workspace";
import { ease } from "@/theme/motion";
import { LineInput, Row, Section, Warn, useAutosave } from "./parts";

const QUOTAS = [5, 10, 20, 50, 100];
const CATS = [
  { id: "image", label: "görsel", c: "bg-file-image" },
  { id: "video", label: "video", c: "bg-file-video" },
  { id: "doc", label: "belge", c: "bg-file-doc" },
  { id: "archive", label: "arşiv", c: "bg-file-archive" },
] as const;

type Props = { files: FileItem[]; projects: Project[]; now: string };

export function StorageTab({ files: server, projects, now }: Props) {
  const toast = useWorkspace((s) => s.toast);
  const storage = useSettings((s) => s.storage);
  const save = useSettings((s) => s.setStorage);
  const removeFiles = useFiles((s) => s.remove);

  useEffect(() => {
    useFiles.persist.rehydrate();
  }, []);

  const files = useAllFiles(server);
  const by = useMemo(() => {
    const r = { image: 0, video: 0, doc: 0, archive: 0 };
    for (const f of files) r[fileCategory(f.name, f.kind)] += f.size;
    return r;
  }, [files]);
  const used = by.image + by.video + by.doc + by.archive;

  const bad = (s: Storage) =>
    s.quotaGb < 1 || s.quotaGb * GB < used || s.fileMb < 1 || s.videoMb < 1 || s.fileMb > 2048 || s.videoMb > 2048;
  const d = useAutosave<Storage>(storage, save, { delay: 700, valid: (s) => !bad(s) });
  const v = d.value;
  const quota = Math.max(v.quotaGb, 1) * GB;
  const [custom, setCustom] = useState(!QUOTAS.includes(storage.quotaGb));
  const ratio = used / quota;

  // Toplu temizlik: gerçek dosyalardan hesaplanır
  const cleanups = useMemo(() => {
    const age = (iso: string) => (new Date(now).getTime() - new Date(iso).getTime()) / 86_400_000;
    const done = new Set(projects.filter((p) => p.status === "DONE").map((p) => p.id));
    const groups: Record<string, FileItem[]> = {
      video90: files.filter((f) => f.kind === "VIDEO" && age(f.createdAt) > 90),
      image180: files.filter((f) => f.kind === "IMAGE" && age(f.createdAt) > 180),
      done: files.filter((f) => f.projectId && done.has(f.projectId)),
      video30: files.filter((f) => f.kind === "VIDEO" && age(f.createdAt) > 30),
    };
    return groups;
  }, [files, projects, now]);
  const CLEANUPS: SelectOption[] = [
    { value: "video90", label: "90 günden eski videolar" },
    { value: "image180", label: "180 günden eski görseller" },
    { value: "video30", label: "30 günden eski videolar" },
    { value: "done", label: "Tamamlanan projelerin ekleri" },
  ].map((o) => {
    const list = cleanups[o.value];
    return {
      ...o,
      hint: list.length ? `${list.length} · ${formatBytes(list.reduce((a, f) => a + f.size, 0))}` : "boş",
    };
  });
  const [cleanup, setCleanup] = useState("video90");
  const [confirm, setConfirm] = useState(false);
  const target = cleanups[cleanup] ?? [];

  return (
    <>
      {/* Ölçü */}
      <Section num="5.1" title="Kullanım" note="Dosyalar ve rapor ekleri, türlerine göre.">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-2">
          <p className="font-serif text-[4.5rem] leading-none tracking-tight sm:text-[6rem]">
            {formatBytes(used)}
            <span className="ml-3 align-baseline text-3xl text-muted-foreground italic sm:text-4xl">
              / {v.quotaGb} GB
            </span>
          </p>
          <p className="pb-2 font-mono text-sm text-muted-foreground">
            %{Math.min(100, ratio * 100).toFixed(ratio < 0.01 ? 1 : 0)} dolu
          </p>
        </div>

        {/* Bölümlü çubuk, çentikli */}
        <div className="relative mt-6">
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-muted">
            {CATS.map((c, i) => (
              <motion.span
                key={c.id}
                className={cn("h-full border-r-2 border-background last:border-r-0", c.c)}
                initial={{ width: 0 }}
                animate={{ width: `${Math.max((by[c.id] / quota) * 100, by[c.id] ? 0.6 : 0)}%` }}
                transition={{ delay: 0.1 + i * 0.08, duration: 0.8, ease: ease.out }}
              />
            ))}
          </div>
          <div className="mt-1.5 flex justify-between font-mono text-[10px] text-muted-foreground">
            {[0, 25, 50, 75, 100].map((p) => (
              <span key={p}>{p === 100 ? `${v.quotaGb} GB` : `%${p}`}</span>
            ))}
          </div>
        </div>

        {/* Açıklama: yazıyla */}
        <p className="mt-5 max-w-3xl font-serif text-lg leading-relaxed text-muted-foreground italic">
          {CATS.map((c, i) => (
            <span key={c.id} className="whitespace-nowrap">
              <span className={cn("mr-1.5 inline-block size-2 -translate-y-0.5 rounded-full not-italic", c.c)} />
              <span className="text-foreground not-italic">{formatBytes(by[c.id])}</span> {c.label}
              {i < CATS.length - 1 ? ", " : "."}{" "}
            </span>
          ))}
        </p>
      </Section>

      <Section
        num="5.2"
        title="Kota ve sınırlar"
        note="Sunucuda ekip için ayrılan alan; Dosyalar sayfası buna göre dolar."
      >
        <Row label="Toplam kota">
          <div role="radiogroup" aria-label="Toplam kota" className="flex flex-wrap items-baseline gap-x-5 gap-y-2">
            {QUOTAS.map((g) => {
              const on = !custom && v.quotaGb === g;
              return (
                <button
                  key={g}
                  role="radio"
                  aria-checked={on}
                  onClick={() => {
                    setCustom(false);
                    d.set({ quotaGb: g });
                  }}
                  className={cn(
                    "relative pb-0.5 font-serif text-2xl transition-colors",
                    on ? "text-foreground" : "text-muted-foreground/70 hover:text-foreground",
                    g * GB < used && "pointer-events-none line-through opacity-40",
                  )}
                >
                  {g}
                  <span className="ml-0.5 font-mono text-[10px]">GB</span>
                  {on && (
                    <motion.span layoutId="quota-ink" className="absolute inset-x-0 -bottom-0.5 h-[2px] bg-primary" />
                  )}
                </button>
              );
            })}
            <button
              role="radio"
              aria-checked={custom}
              onClick={() => setCustom(true)}
              className={cn(
                "relative pb-0.5 font-serif text-2xl italic transition-colors",
                custom ? "text-foreground" : "text-muted-foreground/70 hover:text-foreground",
              )}
            >
              özel
              {custom && (
                <motion.span layoutId="quota-ink" className="absolute inset-x-0 -bottom-0.5 h-[2px] bg-primary" />
              )}
            </button>
            <AnimatePresence>
              {custom && (
                <motion.span
                  initial={{ opacity: 0, width: 0 }}
                  animate={{ opacity: 1, width: "auto" }}
                  exit={{ opacity: 0, width: 0 }}
                  className="overflow-hidden"
                >
                  <LineInput
                    aria-label="Özel kota (GB)"
                    inputMode="numeric"
                    autoFocus
                    value={String(v.quotaGb)}
                    suffix="GB"
                    onChange={(e) => d.set({ quotaGb: Math.min(5000, Number(e.target.value.replace(/\D/g, "")) || 0) })}
                    className="w-28 font-mono"
                  />
                </motion.span>
              )}
            </AnimatePresence>
          </div>
          {v.quotaGb * GB < used && <Warn>Kota, kullanılan alandan ({formatBytes(used)}) küçük olamaz.</Warn>}
        </Row>
        <Row label="Dosya başına" hint="Tek bir dosya en fazla">
          <LineInput
            aria-label="Dosya başına sınır (MB)"
            inputMode="numeric"
            value={String(v.fileMb)}
            suffix="MB"
            onChange={(e) => d.set({ fileMb: Number(e.target.value.replace(/\D/g, "")) || 0 })}
            className="w-32 font-mono"
          />
          {(v.fileMb < 1 || v.fileMb > 2048) && <Warn>1 ile 2048 MB arası olmalı.</Warn>}
        </Row>
        <Row label="Video başına" hint="Tek bir video en fazla">
          <LineInput
            aria-label="Video başına sınır (MB)"
            inputMode="numeric"
            value={String(v.videoMb)}
            suffix="MB"
            onChange={(e) => d.set({ videoMb: Number(e.target.value.replace(/\D/g, "")) || 0 })}
            className="w-32 font-mono"
          />
          {(v.videoMb < 1 || v.videoMb > 2048) && <Warn>1 ile 2048 MB arası olmalı.</Warn>}
        </Row>
      </Section>

      <Section num="5.3" title="Toplu temizlik" note="Seçilen gruptaki dosyalar kalıcı olarak silinir. Geri alınamaz.">
        <Row label="Temizlenecekler">
          <Select
            value={cleanup}
            onChange={(c) => {
              setCleanup(c);
              setConfirm(false);
            }}
            options={CLEANUPS}
            label="Temizlenecekler"
            tone="danger"
            className="w-full max-w-sm"
          />
          <button
            disabled={!target.length}
            onClick={() => {
              if (!confirm) return setConfirm(true);
              removeFiles(target.map((f) => f.id));
              setConfirm(false);
              toast(
                `${target.length} dosya silindi · ${formatBytes(target.reduce((a, f) => a + f.size, 0))} yer açıldı`,
                "info",
              );
            }}
            className={cn(
              "font-serif text-[1.05rem] italic underline underline-offset-4 transition-colors disabled:pointer-events-none disabled:opacity-40",
              confirm
                ? "text-destructive decoration-destructive"
                : "text-destructive/80 decoration-destructive/30 hover:decoration-destructive",
            )}
          >
            {confirm ? `evet, ${target.length} dosyayı sil` : "temizle"}
          </button>
          {confirm && (
            <button onClick={() => setConfirm(false)} className="text-sm text-muted-foreground hover:text-foreground">
              vazgeç
            </button>
          )}
        </Row>
      </Section>
    </>
  );
}
