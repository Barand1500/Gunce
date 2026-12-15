"use client";

import { AnimatePresence, motion } from "motion/react";
import { Gauge, HardDrive, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { fileCategory } from "@/components/ui/file-icon";
import { Button } from "@/components/ui/button";
import { Select, type SelectOption } from "@/components/ui/select";
import { useAllFiles, useFiles } from "@/features/files/store";
import { formatBytes } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { FileItem, Project } from "@/server/types";
import { CHAT_DAYS, GB, useSettings, type Storage } from "@/stores/settings";
import { useWorkspace } from "@/stores/workspace";
import { ease } from "@/theme/motion";
import { Chips, LineInput, Panel, Row, Warn, useAutosave } from "./parts";

const QUOTAS = [5, 10, 20, 50, 100];
const CATS = [
  { id: "image", label: "Görsel", c: "bg-file-image" },
  { id: "video", label: "Video", c: "bg-file-video" },
  { id: "doc", label: "Belge", c: "bg-file-doc" },
  { id: "archive", label: "Arşiv", c: "bg-file-archive" },
] as const;

type Props = { files: FileItem[]; projects: Project[]; now: string };

/** Dosyaların türlere göre kapladığı alan (Ayarlar'ın tepesi de bunu kullanır) */
export function useStorageUse(server: FileItem[]) {
  useEffect(() => {
    void useFiles.persist.rehydrate();
  }, []);
  const files = useAllFiles(server);
  return useMemo(() => {
    const by = { image: 0, video: 0, doc: 0, archive: 0 };
    for (const f of files) by[fileCategory(f.name, f.kind)] += f.size;
    return { files, by, used: by.image + by.video + by.doc + by.archive };
  }, [files]);
}

export function StorageTab({ files: server, projects, now }: Props) {
  const toast = useWorkspace((s) => s.toast);
  const storage = useSettings((s) => s.storage);
  const save = useSettings((s) => s.setStorage);
  const removeFiles = useFiles((s) => s.remove);
  const { files, by, used } = useStorageUse(server);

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
    <div className="space-y-5">
      <Panel id="kullanim" icon={HardDrive} title="Kullanım" note="Dosyalar ve rapor ekleri, türlerine göre.">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-1 pt-2">
          <p className="font-display text-5xl leading-none font-semibold tracking-tight sm:text-6xl">
            {formatBytes(used)}
            <span className="ml-2 text-xl font-medium text-muted-foreground sm:text-2xl">/ {v.quotaGb} GB</span>
          </p>
          <p className="pb-1 text-sm font-semibold text-muted-foreground tabular-nums">
            %{Math.min(100, ratio * 100).toFixed(ratio < 0.01 ? 1 : 0)} dolu
          </p>
        </div>

        <div className="mt-5 flex h-3 w-full overflow-hidden rounded-full bg-muted">
          {CATS.map((c, i) => (
            <motion.span
              key={c.id}
              className={cn("h-full border-r-2 border-card last:border-r-0", c.c)}
              initial={{ width: 0 }}
              animate={{ width: `${Math.max((by[c.id] / quota) * 100, by[c.id] ? 0.6 : 0)}%` }}
              transition={{ delay: 0.1 + i * 0.08, duration: 0.8, ease: ease.out }}
            />
          ))}
        </div>

        <ul className="mt-4 flex flex-wrap gap-2 pb-2">
          {CATS.map((c) => (
            <li
              key={c.id}
              className="flex items-center gap-2 rounded-full bg-muted/70 py-1 pr-3 pl-2 text-xs text-muted-foreground"
            >
              <span className={cn("size-2.5 rounded-full", c.c)} />
              {c.label}
              <span className="font-semibold text-foreground tabular-nums">{formatBytes(by[c.id])}</span>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel
        id="sinirlar"
        icon={Gauge}
        title="Kota ve sınırlar"
        note="Sunucuda ekip için ayrılan alan; Dosyalar sayfası buna göre dolar."
      >
        <Row label="Toplam kota">
          <Chips
            label="Toplam kota"
            value={custom ? -1 : v.quotaGb}
            onChange={(g) => {
              if (g === -1) return setCustom(true);
              setCustom(false);
              d.set({ quotaGb: g });
            }}
            options={[
              ...QUOTAS.map((g) => ({ value: g, label: `${g} GB`, disabled: g * GB < used })),
              { value: -1, label: "Özel" },
            ]}
          />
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
                  className="w-28 tabular-nums"
                />
              </motion.span>
            )}
          </AnimatePresence>
          {v.quotaGb * GB < used && <Warn>Kota, kullanılan alandan ({formatBytes(used)}) küçük olamaz.</Warn>}
        </Row>
        <Row label="Dosya başına" hint="Tek bir dosya en fazla">
          <LineInput
            aria-label="Dosya başına sınır (MB)"
            inputMode="numeric"
            value={String(v.fileMb)}
            suffix="MB"
            onChange={(e) => d.set({ fileMb: Number(e.target.value.replace(/\D/g, "")) || 0 })}
            className="w-32 tabular-nums"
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
            className="w-32 tabular-nums"
          />
          {(v.videoMb < 1 || v.videoMb > 2048) && <Warn>1 ile 2048 MB arası olmalı.</Warn>}
        </Row>
        <Row label="Sohbet ekleri" hint="Bu süre dolunca sohbetten silinir">
          <Chips
            label="Sohbet eklerinin ömrü"
            value={v.chatDays}
            onChange={(n) => d.set({ chatDays: n })}
            options={CHAT_DAYS.map((n) => ({ value: n, label: n ? `${n} gün` : "Süresiz" }))}
          />
          <p className="w-full text-xs text-muted-foreground">
            {v.chatDays
              ? `Sohbette paylaşılan dosyalar ${v.chatDays} gün sonra kendiliğinden silinir; Dosyalar'a kaydedilenler kalır.`
              : "Sohbet ekleri hiç silinmez. Depolama zamanla dolabilir."}
          </p>
        </Row>
      </Panel>

      <Panel
        id="temizlik"
        icon={Trash2}
        title="Toplu temizlik"
        note="Seçilen gruptaki dosyalar kalıcı olarak silinir. Geri alınamaz."
      >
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
          <Button
            size="sm"
            variant={confirm ? "primary" : "outline"}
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
              "rounded-full",
              confirm
                ? "bg-destructive text-destructive-foreground shadow-none hover:bg-destructive/90"
                : "text-destructive hover:bg-destructive/10",
            )}
          >
            <Trash2 />
            {confirm ? `Evet, ${target.length} dosyayı sil` : "Temizle"}
          </Button>
          {confirm && (
            <button
              type="button"
              onClick={() => setConfirm(false)}
              className="text-sm text-muted-foreground hover:text-foreground"
            >
              Vazgeç
            </button>
          )}
        </Row>
      </Panel>
    </div>
  );
}
