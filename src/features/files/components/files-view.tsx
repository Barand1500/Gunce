"use client";

import { AnimatePresence, motion } from "motion/react";
import {
  Check,
  CloudUpload,
  Download,
  FolderPlus,
  HardDrive,
  Search,
  Settings2,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { fileBadge, fileCategory, fileTypeOf, FileTypeIcon } from "@/components/ui/file-icon";
import { GlassFolder, type ArtPreset, type FolderFile } from "@/components/ui/glass-folder";
import { Select, type SelectOption } from "@/components/ui/select";
import { Sheet } from "@/components/ui/sheet";
import { AttachmentPreview } from "@/features/reports/components/attachment-preview";
import { useIsDesktop } from "@/hooks/use-media";
import { formatBytes, formatDate, relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { FilesData } from "@/server/repo";
import { GB, useSettings } from "@/stores/settings";
import { useWorkspace } from "@/stores/workspace";
import { ease } from "@/theme/motion";
import { locationOf, useAllFiles, useFiles, type UploadedFile } from "../store";
import { checkFiles, FOLDER_ARTS, toUploaded } from "../upload";
import { NewFolderDialog } from "./new-folder-dialog";
import { UploadDialog, type UploadTarget } from "./upload-dialog";
import { GuniEmpty } from "@/features/guni/empty";

type Category = "image" | "video" | "doc" | "archive";

const CATEGORIES: { id: Category; label: string; bar: string; dot: string }[] = [
  { id: "image", label: "Görsel", bar: "bg-file-image", dot: "bg-file-image" },
  { id: "video", label: "Video", bar: "bg-file-video", dot: "bg-file-video" },
  { id: "doc", label: "Belge", bar: "bg-file-doc", dot: "bg-file-doc" },
  { id: "archive", label: "Arşiv", bar: "bg-file-archive", dot: "bg-file-archive" },
];

const norm = (s: string) => s.toLocaleLowerCase("tr").normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Klasör ızgarasındaki bir klasör: proje klasörü ya da kullanıcının açtığı klasör */
type Folder = { key: string; label: string; art: ArtPreset; swatch: string };

const swatchOf = (art: ArtPreset) => FOLDER_ARTS.find((a) => a.id === art)?.swatch ?? "var(--primary)";

/** Boş klasörde gösterilen kâğıt: dokununca dosya seçtirir */
const EMPTY_SHEET = "__bos__";

export function FilesView({ data }: { data: FilesData }) {
  const toast = useWorkspace((s) => s.toast);
  const desktop = useIsDesktop();
  const owner = data.users.find((u) => u.role === "OWNER") ?? data.users[0];
  const storage = useSettings((s) => s.storage);
  const userFolders = useFiles((s) => s.folders);
  const addFolder = useFiles((s) => s.addFolder);
  const addUploads = useFiles((s) => s.addUploads);
  const removeFiles = useFiles((s) => s.remove);

  // Klasörler ve yüklenenler tarayıcıda saklanır — hidrasyondan sonra oku
  useEffect(() => {
    useFiles.persist.rehydrate();
  }, []);

  const files = useAllFiles(data.files);
  const quota = storage.quotaGb * GB;

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<Category | null>(null);
  const [where, setWhere] = useState("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [limit, setLimit] = useState(20);
  const [upload, setUpload] = useState<{ n: number; open: boolean; files: File[]; target: string }>({
    n: 0,
    open: false,
    files: [],
    target: "genel",
  });
  const [folderDialog, setFolderDialog] = useState({ n: 0, open: false });
  const [dragging, setDragging] = useState(false);
  const pickRef = useRef<HTMLInputElement>(null);
  const pickTarget = useRef("genel");
  const listRef = useRef<HTMLElement>(null);
  const uploadOpen = useRef(false);

  useEffect(() => {
    uploadOpen.current = upload.open || folderDialog.open;
  }, [upload.open, folderDialog.open]);

  const folders: Folder[] = useMemo(
    () => [
      ...data.projects
        .filter((p) => p.status !== "DONE")
        .map((p) => {
          const art = `proje-${p.color}` as ArtPreset;
          return { key: `p:${p.id}`, label: p.name, art, swatch: `var(--chart-${p.color})` };
        }),
      ...userFolders.map((f) => ({ key: `f:${f.id}`, label: f.name, art: f.art, swatch: swatchOf(f.art) })),
    ],
    [data.projects, userFolders],
  );
  const folderName = (key: string) =>
    key === "genel"
      ? "Genel"
      : (folders.find((f) => f.key === key)?.label ?? data.projects.find((p) => `p:${p.id}` === key)?.name ?? "Genel");
  const folderSwatch = (key: string) =>
    folders.find((f) => f.key === key)?.swatch ??
    (key.startsWith("p:") ? `var(--chart-${data.projects.find((p) => `p:${p.id}` === key)?.color ?? 1})` : undefined);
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
        (where === "all" || locationOf(f) === where) &&
        (!cat || fileCategory(f.name, f.kind) === cat) &&
        (!n || norm(`${f.name} ${folderName(locationOf(f))} ${userOf(f.userId)?.name ?? ""}`).includes(n)),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files, q, cat, where, folders]);

  const opened = files.find((f) => f.id === openId);

  const targets: UploadTarget[] = [
    { value: "genel", label: "Klasörsüz (Genel)" },
    ...folders.map((f) => ({ value: f.key, label: f.label, swatch: f.swatch })),
  ];
  const whereOptions: SelectOption[] = [
    { value: "all", label: "Tüm klasörler", hint: String(files.length) },
    { value: "genel", label: "Genel (klasörsüz)", hint: String(files.filter((f) => locationOf(f) === "genel").length) },
    ...folders.map((f) => ({
      value: f.key,
      label: f.label,
      hint: String(files.filter((x) => locationOf(x) === f.key).length),
    })),
  ];

  /** Denetle → kaydet → bildir. Uymayanlar yüklenmez. */
  const commit = (list: File[], target: string) => {
    const checked = checkFiles(list, storage, usage.total);
    const ok = checked.filter((c) => !c.error);
    const bad = checked.filter((c) => c.error);
    if (ok.length) {
      addUploads(ok.map((c) => toUploaded(c.file, target, owner.id)).reverse());
      const place = folderName(target);
      toast(ok.length === 1 ? `“${ok[0].file.name}” → ${place}` : `${ok.length} dosya → ${place}`);
    }
    if (bad.length)
      toast(
        bad.length === 1
          ? `“${bad[0].file.name}” yüklenemedi: ${bad[0].error}`
          : `${bad.length} dosya yüklenemedi (sınır/kota)`,
        "info",
      );
  };

  const openUpload = (target = "genel", list: File[] = []) =>
    setUpload((u) => ({ n: u.n + 1, open: true, files: list, target }));

  /** Klasördeki + → doğrudan bilgisayardan seç, o klasöre yükle */
  const pickInto = (key: string) => {
    pickTarget.current = key;
    pickRef.current?.click();
  };

  // Sayfaya dosya sürükleyince yükleme penceresi
  useEffect(() => {
    let depth = 0;
    const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes("Files");
    const enter = (e: DragEvent) => {
      if (!hasFiles(e) || uploadOpen.current) return;
      depth++;
      setDragging(true);
    };
    const over = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault();
    };
    const leave = () => {
      depth = Math.max(0, depth - 1);
      if (!depth) setDragging(false);
    };
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      setDragging(false);
      if (uploadOpen.current) return;
      const list = Array.from(e.dataTransfer?.files ?? []);
      if (list.length) setUpload((u) => ({ n: u.n + 1, open: true, files: list, target: "genel" }));
    };
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragover", over);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragover", over);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("drop", drop);
    };
  }, []);

  const showFolder = (key: string) => {
    setWhere(key);
    setLimit(20);
    listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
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
    removeFiles([...selected]);
    setSelected(new Set());
    toast(`${count} dosya silindi · ${formatBytes(size)} yer açıldı`, "info");
  };

  const allShownSelected = shown.length > 0 && shown.every((f) => selected.has(f.id));

  return (
    <div className="space-y-8">
      <input
        ref={pickRef}
        type="file"
        multiple
        hidden
        data-testid="folder-input"
        onChange={(e) => {
          if (e.target.files?.length) commit(Array.from(e.target.files), pickTarget.current);
          e.target.value = "";
        }}
      />

      {/* Depolama özeti — Yükle düğmesi kartın içinde */}
      <StorageCard
        by={usage.by}
        total={usage.total}
        quota={quota}
        count={files.length}
        action={
          <Button onClick={() => openUpload()} className="shrink-0">
            <Upload className="size-4" />
            Yükle
          </Button>
        }
      />

      {/* Klasörler */}
      <section>
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="mb-1 font-display text-lg font-semibold tracking-tight">Klasörler</h2>
            <p className="text-xs text-muted-foreground">Aç, içindekilere dokun · + ile bilgisayardan dosya ekle.</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => setFolderDialog((d) => ({ n: d.n + 1, open: true }))}>
            <FolderPlus className="size-4" />
            Yeni klasör
          </Button>
        </div>
        <div className="-mx-4 mt-2 flex snap-x snap-mandatory scrollbar-none gap-3 overflow-x-auto px-4 pb-4 lg:mx-0 lg:grid lg:grid-cols-[repeat(auto-fill,minmax(20rem,1fr))] lg:justify-items-center lg:gap-x-6 lg:gap-y-4 lg:overflow-visible lg:px-0">
          {folders.map((fo, i) => {
            const own = files.filter((f) => locationOf(f) === fo.key);
            const latest = own.slice(0, 6).reverse();
            const folderFiles: FolderFile[] = latest.length
              ? latest.map((f) => {
                  // Tür adından da okunur: .png asla video çizilmez
                  const t = fileTypeOf(f.name, f.kind);
                  return {
                    id: f.id,
                    name: f.name,
                    meta: t === "image" || t === "video" ? formatBytes(f.size) : `${fileBadge(f.name)} · ${formatBytes(f.size)}`,
                    image: t === "image" ? f.url : undefined,
                    art: f.url ? undefined : t === "video" ? "gunbatimi" : t === "image" ? fo.art : undefined,
                  };
                })
              : [{ id: EMPTY_SHEET, name: "Henüz dosya yok", meta: "Dokun, yükle" }];
            return (
              <div key={fo.key} className="flex shrink-0 snap-center flex-col items-center">
                <GlassFolder
                  label={fo.label}
                  // Klasörün altında yalnızca adı: dosya sayısı ve boyutu kalabalık ediyordu (ekran okuyucu sayıyı yine duyar)
                  meta=""
                  art={fo.art}
                  seed={i * 7 + 3}
                  width={desktop ? 300 : 270}
                  appearDelay={Math.min(i, 6) * 120}
                  files={folderFiles}
                  labelPlacement="bottom-left"
                  onFileSelect={(f) => (f.id === EMPTY_SHEET ? pickInto(fo.key) : f.id && setOpenId(f.id))}
                  onAddClick={() => pickInto(fo.key)}
                />
                <button
                  onClick={() => showFolder(fo.key)}
                  className="-mt-1 rounded-full px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  {own.length ? `Tümünü gör (${own.length})` : "Boş klasör"}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Dosyalar */}
      <section ref={listRef} className="scroll-mt-28">
        {/* Başlık + tür filtresi aynı satırda (masaüstü); arama ve klasör sağda */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
          <div className="flex min-w-0 flex-col gap-2.5 lg:flex-row lg:items-center lg:gap-4">
            <h2 className="shrink-0 font-display text-lg font-semibold tracking-tight">
              {where === "all" ? "Son dosyalar" : folderName(where)}
            </h2>
            <div className="-mx-1 flex scrollbar-none gap-1.5 overflow-x-auto px-1">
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
          <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:items-center">
            <Select value={where} onChange={setWhere} options={whereOptions} label="Klasör" className="sm:w-56" />
            <label className="relative flex h-11 items-center rounded-xl border border-input bg-card px-3.5 focus-within:border-primary/50 sm:w-60">
              <Search className="size-4 text-muted-foreground" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Dosya, klasör veya kişi ara"
                className="h-full min-w-0 flex-1 bg-transparent px-2.5 text-sm outline-none placeholder:text-muted-foreground"
              />
              {q && (
                <button
                  onClick={() => setQ("")}
                  aria-label="Aramayı temizle"
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              )}
            </label>
          </div>
        </div>

        <Card className="mt-4 overflow-hidden">
          {/* Tablo başlığı (masaüstü) */}
          <div className="hidden grid-cols-[2rem_minmax(0,2.4fr)_minmax(0,1.2fr)_minmax(0,1.2fr)_6rem_7rem] items-center gap-4 border-b border-border px-5 py-3 text-xs font-medium text-muted-foreground lg:grid">
            <Checkbox
              checked={allShownSelected}
              onChange={() => setSelected(allShownSelected ? new Set() : new Set(shown.map((f) => f.id)))}
              label="Tümünü seç"
            />
            <span>Ad</span>
            <span>Klasör</span>
            <span>Yükleyen</span>
            <span className="text-right">Boyut</span>
            <span className="text-right">Tarih</span>
          </div>

          <ul className="divide-y divide-border">
            <AnimatePresence initial={false}>
              {shown.slice(0, limit).map((f) => {
                const loc = locationOf(f);
                const sw = folderSwatch(loc);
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
                        <FileTypeIcon
                          name={f.name}
                          kind={f.kind}
                          size="sm"
                          className="transition-transform group-hover:-rotate-3"
                        />
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium">{f.name}</span>
                          <span
                            className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-muted-foreground lg:hidden"
                            suppressHydrationWarning
                          >
                            {sw && <span className="size-2 rounded-full" style={{ background: sw }} />}
                            {folderName(loc)} · {formatBytes(f.size)} · {relativeTime(f.createdAt, data.now)}
                          </span>
                        </span>
                      </button>
                      <button
                        onClick={() => setWhere(loc)}
                        className="hidden min-w-0 items-center gap-2 truncate text-left text-sm text-muted-foreground hover:text-foreground lg:flex"
                      >
                        {sw ? <span className="size-2 shrink-0 rounded-full" style={{ background: sw }} /> : null}
                        <span className="truncate">{folderName(loc)}</span>
                      </button>
                      <span className="hidden min-w-0 items-center gap-2 text-sm lg:flex">
                        {u && <Avatar name={u.name} size="xs" />}
                        <span className="truncate">{u?.name}</span>
                      </span>
                      <span className="hidden text-right font-mono text-xs text-muted-foreground lg:block">
                        {formatBytes(f.size)}
                      </span>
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
            <div className="grid place-items-center pb-10">
              {where !== "all" && !q && !cat ? (
                <GuniEmpty
                  mood="relax"
                  title="Bu klasör boş"
                  text="Henüz dosya yok. İlk dosyayı yükle, Güni yerleştirsin."
                />
              ) : (
                <GuniEmpty
                  mood="search"
                  title="Bulamadım"
                  text="Bu aramaya uyan dosya yok. Başka bir kelime ya da tür dene."
                />
              )}
              {where !== "all" && (
                <Button size="sm" variant="outline" onClick={() => openUpload(where)}>
                  <Upload className="size-4" />
                  Dosya yükle
                </Button>
              )}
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
            className="shadow-soft fixed inset-x-4 bottom-28 z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-border bg-card/95 p-2 pl-4 backdrop-blur-xl lg:bottom-8"
          >
            <span className="grid size-7 place-items-center rounded-full bg-primary/12 font-mono text-xs font-semibold text-primary">
              {selected.size}
            </span>
            <span className="flex-1 text-sm">
              seçildi ·{" "}
              <span className="text-muted-foreground">
                {formatBytes(files.filter((f) => selected.has(f.id)).reduce((a, f) => a + f.size, 0))}
              </span>
            </span>
            <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
              Vazgeç
            </Button>
            <Button
              size="sm"
              onClick={deleteSelected}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              <Trash2 className="size-4" />
              Sil
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Sayfaya sürükleyince */}
      <AnimatePresence>
        {dragging && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none fixed inset-0 z-[70] grid place-items-center bg-background/70 p-6 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.94 }}
              animate={{ scale: 1 }}
              className="shadow-soft grid w-full max-w-lg place-items-center gap-3 rounded-[2rem] border-2 border-dashed border-primary bg-card/90 px-8 py-14 text-center"
            >
              <CloudUpload className="size-10 text-primary" />
              <p className="font-display text-xl font-semibold tracking-tight">Bırak, yükleyelim</p>
              <p className="text-sm text-muted-foreground">Sonra hangi klasöre gideceğini seçeceksin.</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <UploadDialog
        key={`up-${upload.n}`}
        open={upload.open}
        onClose={() => setUpload((u) => ({ ...u, open: false }))}
        initialFiles={upload.files}
        initialTarget={upload.target}
        targets={targets}
        storage={storage}
        used={usage.total}
        onUpload={commit}
      />

      <NewFolderDialog
        key={`nf-${folderDialog.n}`}
        open={folderDialog.open}
        onClose={() => setFolderDialog((d) => ({ ...d, open: false }))}
        taken={folders.map((f) => f.label)}
        onCreate={(name, art) => {
          addFolder({ id: `k${Date.now().toString(36)}`, name, art, createdAt: new Date().toISOString() });
          setFolderDialog((d) => ({ ...d, open: false }));
          toast(`“${name}” klasörü oluşturuldu`);
        }}
      />

      {/* Önizleme */}
      <Sheet open={!!opened} onClose={() => setOpenId(null)}>
        {opened && (
          <Preview
            file={opened}
            data={data}
            folder={folderName(locationOf(opened))}
            swatch={folderSwatch(locationOf(opened))}
            onDownload={() => toast(`“${opened.name}” indiriliyor`, "info")}
          />
        )}
      </Sheet>
    </div>
  );
}

function Preview({
  file: f,
  data,
  folder,
  swatch,
  onDownload,
}: {
  file: UploadedFile;
  data: FilesData;
  folder: string;
  swatch?: string;
  onDownload: () => void;
}) {
  const u = data.users.find((x) => x.id === f.userId);
  return (
    <div className="space-y-5 px-5 pt-2 pb-6 lg:pt-6">
      {f.kind === "FILE" ? (
        <div className="grid place-items-center rounded-2xl bg-muted/50 py-10">
          <motion.div
            initial={{ rotate: -8, y: 10, opacity: 0 }}
            animate={{ rotate: 0, y: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 18 }}
          >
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
          <dt className="text-xs text-muted-foreground">Klasör</dt>
          <dd className="mt-1 flex items-center gap-2 font-medium">
            {swatch && <span className="size-2 shrink-0 rounded-full" style={{ background: swatch }} />}
            <span className="truncate">{folder}</span>
          </dd>
        </div>
        <div className="col-span-2 rounded-xl bg-muted/60 p-3">
          <dt className="text-xs text-muted-foreground">Tarih</dt>
          <dd className="mt-1 font-medium" suppressHydrationWarning>
            {formatDate(f.createdAt, {
              day: "numeric",
              month: "long",
              weekday: "long",
              hour: "2-digit",
              minute: "2-digit",
            })}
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

function StorageCard({
  by,
  total,
  quota,
  count,
  action,
}: {
  by: Record<Category, number>;
  total: number;
  quota: number;
  count: number;
  action?: React.ReactNode;
}) {
  const pct = Math.min(100, (total / quota) * 100);
  return (
    <Card className="p-5 lg:p-6">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:gap-10">
        <div className="flex items-center gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
            <HardDrive className="size-5" />
          </span>
          <div>
            <p className="text-xs text-muted-foreground">Depolama</p>
            <p className="font-display text-xl font-semibold tracking-tight whitespace-nowrap sm:text-2xl">
              {formatBytes(total)}{" "}
              <span className="text-sm font-normal text-muted-foreground sm:text-base">/ {formatBytes(quota)}</span>
            </p>
            <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
              <span>
                {count} dosya · %{pct < 1 ? pct.toFixed(1) : Math.round(pct)} dolu
              </span>
              <Link
                href="/ayarlar?sekme=depolama"
                className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
              >
                <Settings2 className="size-3" />
                Kota
              </Link>
            </p>
          </div>
          {action && <div className="ml-auto lg:hidden">{action}</div>}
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
        {action && <div className="hidden lg:block">{action}</div>}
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
        active
          ? "border-primary/40 bg-primary/10 text-foreground"
          : "border-border bg-card text-muted-foreground hover:text-foreground",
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
        checked
          ? "border-primary bg-primary text-primary-foreground"
          : "border-input bg-card hover:border-muted-foreground/50",
      )}
    >
      <AnimatePresence>
        {checked && (
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0 }}
            transition={{ type: "spring", stiffness: 600, damping: 30 }}
          >
            <Check className="size-3.5" strokeWidth={3} />
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}
