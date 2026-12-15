"use client";

import { AnimatePresence, motion } from "motion/react";
import { Gauge, HardDrive, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { fileCategory } from "@/components/ui/file-icon";
import { Button } from "@/components/ui/button";
import { useAllFiles, useFiles } from "@/features/files/store";
import { formatBytes } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { FileItem, Project } from "@/server/types";
import { CHAT_DAYS, GB, useSettings, type Storage } from "@/stores/settings";
import { useWorkspace } from "@/stores/workspace";
import { ease } from "@/theme/motion";
import { Chips, Field, FieldGrid, LineInput, Panel, Row, Warn, useAutosave } from "./parts";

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
  const CLEANUPS = [
    { value: "video30", label: "30 günden eski videolar" },
    { value: "video90", label: "90 günden eski videolar" },
    { value: "image180", label: "180 günden eski görseller" },
    { value: "done", label: "Tamamlanan projelerin ekleri" },
  ].map((o) => {
    const list = cleanups[o.value];
    return { ...o, count: list.length, bytes: list.reduce((a, f) => a + f.size, 0) };
  });
  const [cleanup, setCleanup] = useState(() => CLEANUPS.find((o) => o.count)?.value ?? "");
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
        <FieldGrid className="grid-cols-2">
          <Field label="Dosya başına" hint="Tek bir dosya en fazla">
            <LineInput
              aria-label="Dosya başına sınır (MB)"
              inputMode="numeric"
              value={String(v.fileMb)}
              suffix="MB"
              onChange={(e) => d.set({ fileMb: Number(e.target.value.replace(/\D/g, "")) || 0 })}
              className="w-full max-w-32 tabular-nums"
            />
            {(v.fileMb < 1 || v.fileMb > 2048) && <Warn>1 ile 2048 MB arası olmalı.</Warn>}
          </Field>
          <Field label="Video başına" hint="Tek bir video en fazla">
            <LineInput
              aria-label="Video başına sınır (MB)"
              inputMode="numeric"
              value={String(v.videoMb)}
              suffix="MB"
              onChange={(e) => d.set({ videoMb: Number(e.target.value.replace(/\D/g, "")) || 0 })}
              className="w-full max-w-32 tabular-nums"
            />
            {(v.videoMb < 1 || v.videoMb > 2048) && <Warn>1 ile 2048 MB arası olmalı.</Warn>}
          </Field>
        </FieldGrid>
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
        <div role="radiogroup" aria-label="Temizlenecekler" className="grid gap-1 pt-2 @2xl:grid-cols-2 @2xl:gap-x-4">
          {CLEANUPS.map((o) => {
            const on = o.value === cleanup && !!o.count;
            const empty = !o.count;
            return (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={on}
                disabled={empty}
                onClick={() => {
                  setCleanup(o.value);
                  setConfirm(false);
                }}
                className={cn(
                  "relative flex items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors",
                  on ? "text-foreground" : "hover:bg-muted/60",
                  empty && "cursor-not-allowed opacity-50 hover:bg-transparent",
                )}
              >
                {on && (
                  <motion.span
                    layoutId="cleanup-pick"
                    className="absolute inset-0 rounded-xl bg-destructive/8 ring-1 ring-destructive/25"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  />
                )}
                <span
                  className={cn(
                    "relative grid size-4.5 shrink-0 place-items-center rounded-full border-2 transition-colors",
                    on ? "border-destructive" : "border-border",
                  )}
                >
                  {on && <span className="size-2 rounded-full bg-destructive" />}
                </span>
                <span className="relative min-w-0 flex-1 text-sm font-medium">{o.label}</span>
                <span className="relative shrink-0 text-xs text-muted-foreground tabular-nums">
                  {empty ? "boş" : `${o.count} dosya · ${formatBytes(o.bytes)}`}
                </span>
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-border/70 pt-4 pb-1">
          <p className="mr-auto text-sm text-muted-foreground">
            {target.length ? (
              <>
                <span className="font-semibold text-foreground">{target.length} dosya</span> silinecek,{" "}
                {formatBytes(target.reduce((a, f) => a + f.size, 0))} yer açılacak.
              </>
            ) : CLEANUPS.some((o) => o.count) ? (
              "Bir grup seç."
            ) : (
              "Temizlenecek bir şey yok, her şey taze. 🌱"
            )}
          </p>
          {confirm && (
            <button
              type="button"
              onClick={() => setConfirm(false)}
              className="text-sm text-muted-foreground hover:text-foreground"
            >
              Vazgeç
            </button>
          )}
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
        </div>
      </Panel>
    </div>
  );
}
