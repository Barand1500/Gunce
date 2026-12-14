"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, Download, HardDrive, Search, Trash2, Upload, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { ColorDot } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { fileBadge, fileCategory, FileTypeIcon } from "@/components/ui/file-icon";
import { GlassFolder, type ArtPreset, type FolderFile } from "@/components/ui/glass-folder";
import { Sheet } from "@/components/ui/sheet";
import { AttachmentPreview } from "@/features/reports/components/attachment-preview";
import { useIsDesktop } from "@/hooks/use-media";
import { formatBytes, formatDate, relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { FilesData } from "@/server/repo";
import type { FileItem } from "@/server/types";
import { useWorkspace } from "@/stores/workspace";
import { ease } from "@/theme/motion";

type Category = "image" | "video" | "doc" | "archive";

const CATEGORIES: { id: Category; label: string; bar: string; dot: string }[] = [
  { id: "image", label: "Görsel", bar: "bg-file-image", dot: "bg-file-image" },
  { id: "video", label: "Video", bar: "bg-file-video", dot: "bg-file-video" },
  { id: "doc", label: "Belge", bar: "bg-file-doc", dot: "bg-file-doc" },
  { id: "archive", label: "Arşiv", bar: "bg-file-archive", dot: "bg-file-archive" },
];

const norm = (s: string) => s.toLocaleLowerCase("tr").normalize("NFD").replace(/[̀-ͯ]/g, "");

let uploadSeq = 0;

export function FilesView({ data }: { data: FilesData }) {
  const toast = useWorkspace((s) => s.toast);
  const desktop = useIsDesktop();
  const owner = data.users.find((u) => u.role === "OWNER") ?? data.users[0];

  const [added, setAdded] = useState<FileItem[]>([]);
  const [removed, setRemoved] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<Category | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [limit, setLimit] = useState(20);
  const inputRef = useRef<HTMLInputElement>(null);

  const files = useMemo(
    () => [...added, ...data.files].filter((f) => !removed.has(f.id)),
    [added, data.files, removed],
  );
  const projectOf = (id?: string) => data.projects.find((p) => p.id === id);
  const userOf = (id: string) => data.users.find((u) => u.id === id);

  const usage = useMemo(() => {
    const by: Record<Category, number> = { image: 0, video: 0, doc: 0, archive: 0 };
    for (const f of files) by[fileCategory(f.name, f.kind)] += f.size;
    return { by, total: Object.values(by).reduce((a, b) => a + b, 0) };
  }, [files]);

  const shown = useMemo(() => {
    const n = norm(q.trim());
    return files.filter(
      (f) =>
        (!cat || fileCategory(f.name, f.kind) === cat) &&
        (!n || norm(`${f.name} ${projectOf(f.projectId)?.name ?? ""} ${userOf(f.userId)?.name ?? ""}`).includes(n)),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files, q, cat]);

  const folders = data.projects.filter((p) => p.status !== "DONE");
  const opened = files.find((f) => f.id === openId);

  const makeFile = (name: string, size: number, kind: FileItem["kind"], projectId?: string): FileItem => ({
    id: `up-${++uploadSeq}`,
    kind,
    name,
    size,
    projectId,
    userId: owner.id,
    createdAt: new Date().toISOString(),
    preview: kind === "FILE" ? undefined : "dashboard",
  });

  const onUpload = (list: FileList | null) => {
    if (!list?.length) return;
    const items = Array.from(list).map((f) =>
      makeFile(f.name, f.size, f.type.startsWith("image/") ? "IMAGE" : f.type.startsWith("video/") ? "VIDEO" : "FILE"),
    );
    setAdded((a) => [...items, ...a]);
    toast(items.length === 1 ? `“${items[0].name}” yüklendi` : `${items.length} dosya yüklendi`);
  };

  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const deleteSelected = () => {
    const size = files.filter((f) => selected.has(f.id)).reduce((a, f) => a + f.size, 0);
    const count = selected.size;
    setRemoved((r) => new Set([...r, ...selected]));
    setSelected(new Set());
    toast(`${count} dosya silindi · ${formatBytes(size)} yer açıldı`, "info");
  };

  const allShownSelected = shown.length > 0 && shown.every((f) => selected.has(f.id));

  return (
    <div className="space-y-8 pt-2 lg:pt-0">
      {/* Başlık */}
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight lg:text-4xl">Dosyalar</h1>
          <p className="mt-1 text-sm text-muted-foreground">Raporlardan ve projelerden gelen her şey, tek yerde.</p>
        </div>
        <input ref={inputRef} type="file" multiple hidden onChange={(e) => (onUpload(e.target.files), (e.target.value = ""))} />
        <Button onClick={() => inputRef.current?.click()} className="shrink-0">
          <Upload className="size-4" />
          <span className="hidden sm:inline">Yükle</span>
        </Button>
      </div>

      {/* Depolama özeti */}
      <StorageCard by={usage.by} total={usage.total} quota={data.quota} count={files.length} />

      {/* Klasörler */}
      <section>
        <h2 className="mb-1 font-display text-lg font-semibold tracking-tight">Klasörler</h2>
        <p className="text-xs text-muted-foreground">Üzerine gel, aç, içindekilere dokun.</p>
        <div className="-mx-4 mt-2 flex pt-6 lg:pt-8 snap-x snap-mandatory gap-2 overflow-x-auto px-4 pb-4 lg:mx-0 lg:grid lg:grid-cols-3 lg:gap-x-6 lg:gap-y-2 lg:overflow-visible lg:px-0 2xl:grid-cols-5 2xl:gap-x-4">
          {folders.map((p, i) => {
            const own = files.filter((f) => f.projectId === p.id);
            const latest = own.slice(0, 6).reverse();
            const folderFiles: FolderFile[] = latest.map((f) => ({
              id: f.id,
              name: f.name,
              meta: f.kind === "FILE" ? `${fileBadge(f.name)} · ${formatBytes(f.size)}` : formatBytes(f.size),
              art: f.kind === "VIDEO" ? "gunbatimi" : f.kind === "IMAGE" ? (`proje-${p.color}` as ArtPreset) : undefined,
            }));
            return (
              <div key={p.id} className="flex shrink-0 snap-center justify-center">
                <GlassFolder
                  key={`${p.id}-${data.files.filter((f) => f.projectId === p.id && removed.has(f.id)).length}`}
                  label={p.name}
                  meta={`${own.length} dosya · ${formatBytes(own.reduce((a, f) => a + f.size, 0))}`}
                  art={`proje-${p.color}` as ArtPreset}
                  seed={i * 7 + 3}
                  width={desktop ? 300 : 270}
                  appearDelay={i * 120}
                  files={folderFiles}
                  labelPlacement={i % 2 ? "top-left" : "bottom-left"}
                  onFileSelect={(f) => f.id && setOpenId(f.id)}
                  onAdd={() => {
                    const f = makeFile(`not-${uploadSeq + 1}.txt`, 1_200, "FILE", p.id);
                    queueMicrotask(() => setAdded((a) => [f, ...a]));
                    toast(`${p.name} klasörüne yeni not eklendi`);
                    return { id: f.id, name: f.name, meta: "Az önce" };
                  }}
                />
              </div>
            );
          })}
        </div>
      </section>

      {/* Son dosyalar */}
      <section>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <h2 className="font-display text-lg font-semibold tracking-tight">Son dosyalar</h2>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <label className="relative flex h-10 items-center rounded-full border border-border bg-card px-3.5 focus-within:border-primary/50 sm:w-64">
              <Search className="size-4 text-muted-foreground" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Dosya, proje veya kişi ara"
                className="h-full min-w-0 flex-1 bg-transparent px-2.5 text-sm outline-none placeholder:text-muted-foreground"
              />
              {q && (
                <button onClick={() => setQ("")} aria-label="Aramayı temizle" className="text-muted-foreground hover:text-foreground">
                  <X className="size-4" />
                </button>
              )}
            </label>
            <div className="flex gap-1.5 overflow-x-auto">
              <Chip active={!cat} onClick={() => setCat(null)}>
                Tümü
              </Chip>
              {CATEGORIES.map((c) => (
                <Chip key={c.id} active={cat === c.id} onClick={() => setCat(cat === c.id ? null : c.id)}>
                  <span className={cn("size-2 rounded-full", c.dot)} />
                  {c.label}
                </Chip>
              ))}
            </div>
          </div>
        </div>

        <Card className="mt-4 overflow-hidden">
          {/* Tablo başlığı (masaüstü) */}
          <div className="hidden grid-cols-[2rem_minmax(0,2.4fr)_minmax(0,1.2fr)_minmax(0,1.2fr)_6rem_7rem] items-center gap-4 border-b border-border px-5 py-3 font-mono text-[10px] tracking-[0.18em] text-muted-foreground uppercase lg:grid">
            <Checkbox
              checked={allShownSelected}
              onChange={() => setSelected(allShownSelected ? new Set() : new Set(shown.map((f) => f.id)))}
              label="Tümünü seç"
            />
            <span>Ad</span>
            <span>Proje</span>
            <span>Yükleyen</span>
            <span className="text-right">Boyut</span>
            <span className="text-right">Tarih</span>
          </div>

          <ul className="divide-y divide-border">
            <AnimatePresence initial={false}>
              {shown.slice(0, limit).map((f) => {
                const p = projectOf(f.projectId);
                const u = userOf(f.userId);
                const isSel = selected.has(f.id);
                return (
                  <motion.li
                    key={f.id}
                    layout
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: 24, height: 0, transition: { duration: 0.28, ease: ease.out } }}
                    className={cn("group relative transition-colors", isSel ? "bg-primary/6" : "hover:bg-muted/50")}
                  >
                    <div className="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 lg:grid-cols-[2rem_minmax(0,2.4fr)_minmax(0,1.2fr)_minmax(0,1.2fr)_6rem_7rem] lg:gap-4 lg:px-5">
                      <Checkbox checked={isSel} onChange={() => toggle(f.id)} label={`${f.name} seç`} />
                      <button onClick={() => setOpenId(f.id)} className="flex min-w-0 items-center gap-3 text-left">
                        <FileTypeIcon name={f.name} kind={f.kind} size="sm" className="transition-transform group-hover:-rotate-3" />
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium">{f.name}</span>
                          <span className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-muted-foreground lg:hidden" suppressHydrationWarning>
                            {p && <ColorDot color={p.color} />}
                            {p?.name ?? "Genel"} · {formatBytes(f.size)} · {relativeTime(f.createdAt, data.now)}
                          </span>
                        </span>
                      </button>
                      <span className="hidden min-w-0 items-center gap-2 truncate text-sm text-muted-foreground lg:flex">
                        {p ? (
                          <>
                            <ColorDot color={p.color} />
                            <span className="truncate">{p.name}</span>
                          </>
                        ) : (
                          "—"
                        )}
                      </span>
                      <span className="hidden min-w-0 items-center gap-2 text-sm lg:flex">
                        {u && <Avatar name={u.name} size="xs" />}
                        <span className="truncate">{u?.name}</span>
                      </span>
                      <span className="hidden text-right font-mono text-xs text-muted-foreground lg:block">{formatBytes(f.size)}</span>
                      <span className="text-right text-xs text-muted-foreground" suppressHydrationWarning>
                        <span className="lg:hidden">{u && <Avatar name={u.name} size="xs" />}</span>
                        <span className="hidden lg:inline">{relativeTime(f.createdAt, data.now)}</span>
                      </span>
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
          {shown.length > limit && (
            <button
              onClick={() => setLimit((l) => l + 20)}
              className="w-full border-t border-border py-3.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground"
            >
              {shown.length - limit} dosya daha göster
            </button>
          )}
          {shown.length === 0 && (
            <div className="grid place-items-center gap-2 py-14 text-center">
              <FileTypeIcon name="bos.txt" size="md" className="opacity-60" />
              <p className="text-sm text-muted-foreground">Bu aramaya uyan dosya yok.</p>
            </div>
          )}
        </Card>
      </section>

      {/* Toplu işlem çubuğu */}
      <AnimatePresence>
        {selected.size > 0 && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 34 }}
            className="fixed inset-x-4 bottom-28 z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-border bg-card/95 p-2 pl-4 shadow-soft backdrop-blur-xl lg:bottom-8"
          >
            <span className="grid size-7 place-items-center rounded-full bg-primary/12 font-mono text-xs font-semibold text-primary">{selected.size}</span>
            <span className="flex-1 text-sm">
              seçildi ·{" "}
              <span className="text-muted-foreground">
                {formatBytes(files.filter((f) => selected.has(f.id)).reduce((a, f) => a + f.size, 0))}
              </span>
            </span>
            <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
              Vazgeç
            </Button>
            <Button size="sm" onClick={deleteSelected} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              <Trash2 className="size-4" />
              Sil
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Önizleme */}
      <Sheet open={!!opened} onClose={() => setOpenId(null)}>
        {opened && <Preview file={opened} data={data} onDownload={() => toast(`“${opened.name}” indiriliyor`, "info")} />}
      </Sheet>
    </div>
  );
}

function Preview({ file: f, data, onDownload }: { file: FileItem; data: FilesData; onDownload: () => void }) {
  const p = data.projects.find((x) => x.id === f.projectId);
  const u = data.users.find((x) => x.id === f.userId);
  return (
    <div className="space-y-5 px-5 pt-2 pb-6 lg:pt-6">
      {f.kind === "FILE" ? (
        <div className="grid place-items-center rounded-2xl bg-muted/50 py-10">
          <motion.div initial={{ rotate: -8, y: 10, opacity: 0 }} animate={{ rotate: 0, y: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 18 }}>
            <FileTypeIcon name={f.name} kind={f.kind} size="lg" />
          </motion.div>
        </div>
      ) : (
        <div className="aspect-video overflow-hidden rounded-2xl border border-border">
          <AttachmentPreview a={f} />
        </div>
      )}
      <div>
        <p className="font-display text-xl font-semibold tracking-tight break-all">{f.name}</p>
        <p className="mt-1 font-mono text-xs text-muted-foreground">
          {fileBadge(f.name, f.kind)} · {formatBytes(f.size)}
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-xl bg-muted/60 p-3">
          <dt className="text-xs text-muted-foreground">Yükleyen</dt>
          <dd className="mt-1 flex items-center gap-2 font-medium">
            {u && <Avatar name={u.name} size="xs" />}
            <span className="truncate">{u?.name}</span>
          </dd>
        </div>
        <div className="rounded-xl bg-muted/60 p-3">
          <dt className="text-xs text-muted-foreground">Proje</dt>
          <dd className="mt-1 flex items-center gap-2 font-medium">
            {p && <ColorDot color={p.color} />}
            <span className="truncate">{p?.name ?? "Genel"}</span>
          </dd>
        </div>
        <div className="col-span-2 rounded-xl bg-muted/60 p-3">
          <dt className="text-xs text-muted-foreground">Tarih</dt>
          <dd className="mt-1 font-medium" suppressHydrationWarning>
            {formatDate(f.createdAt, { day: "numeric", month: "long", weekday: "long", hour: "2-digit", minute: "2-digit" })}
          </dd>
        </div>
      </dl>
      <Button onClick={onDownload} className="w-full" size="lg">
        <Download className="size-4" />
        İndir
      </Button>
    </div>
  );
}

function StorageCard({ by, total, quota, count }: { by: Record<Category, number>; total: number; quota: number; count: number }) {
  const pct = Math.min(100, (total / quota) * 100);
  return (
    <Card className="p-5 lg:p-6">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:gap-10">
        <div className="flex items-center gap-4">
          <span className="grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary">
            <HardDrive className="size-5" />
          </span>
          <div>
            <p className="text-xs text-muted-foreground">Depolama</p>
            <p className="font-display text-2xl font-semibold tracking-tight">
              {formatBytes(total)} <span className="text-base font-normal text-muted-foreground">/ {formatBytes(quota)}</span>
            </p>
            <p className="text-xs text-muted-foreground">
              {count} dosya · %{pct < 1 ? pct.toFixed(1) : Math.round(pct)} dolu
            </p>
          </div>
        </div>
        <div className="flex-1">
          {/* Kategori segmentleri — kotaya oranlı, aralarında 2px boşluk */}
          <div className="flex h-3 w-full gap-[2px] overflow-hidden rounded-full bg-muted">
            {CATEGORIES.map((c, i) => {
              const w = (by[c.id] / quota) * 100;
              return (
                <motion.span
                  key={c.id}
                  title={`${c.label}: ${formatBytes(by[c.id])}`}
                  className={cn("h-full first:rounded-l-full", c.bar)}
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.max(w, by[c.id] ? 1.2 : 0)}%` }}
                  transition={{ duration: 1, delay: 0.15 + i * 0.1, ease: ease.out }}
                />
              );
            })}
          </div>
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs">
            {CATEGORIES.map((c) => (
              <li key={c.id} className="flex items-center gap-1.5">
                <span className={cn("size-2 rounded-full", c.dot)} />
                <span className="text-muted-foreground">{c.label}</span>
                <span className="font-mono">{formatBytes(by[c.id])}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Card>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-colors",
        active ? "border-primary/40 bg-primary/10 text-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

function Checkbox({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <button
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={cn(
        "grid size-5 place-items-center rounded-md border transition-colors",
        checked ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card hover:border-muted-foreground/50",
      )}
    >
      <AnimatePresence>
        {checked && (
          <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={{ type: "spring", stiffness: 600, damping: 30 }}>
            <Check className="size-3.5" strokeWidth={3} />
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}
