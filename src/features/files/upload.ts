import type { ArtPreset } from "@/components/ui/glass-folder";
import { formatBytes } from "@/lib/format";
import type { FileItem } from "@/server/types";
import { GB, MB, type Storage } from "@/stores/settings";
import type { UploadedFile } from "./store";

export const kindOf = (f: File): FileItem["kind"] =>
  f.type.startsWith("image/") ? "IMAGE" : f.type.startsWith("video/") ? "VIDEO" : "FILE";

/** Tek dosyanın boyut sınırı (ayarlardan): video için video sınırı, diğerleri için dosya sınırı. */
export function limitFor(f: File, s: Storage) {
  return (kindOf(f) === "VIDEO" ? s.videoMb : s.fileMb) * MB;
}

export type Checked = { file: File; error?: string };

/**
 * Seçilen dosyaları ayarlara göre denetler. Sırayla kotaya eklenir; sığmayan ya da
 * tek başına sınırı aşan dosya hata alır (yüklenmez).
 */
export function checkFiles(files: File[], s: Storage, used: number): Checked[] {
  let total = used;
  const quota = s.quotaGb * GB;
  return files.map((file) => {
    const limit = limitFor(file, s);
    if (file.size > limit)
      return { file, error: `${kindOf(file) === "VIDEO" ? "Video" : "Dosya"} başına sınır ${formatBytes(limit)}` };
    if (total + file.size > quota) return { file, error: "Depolama kotası doluyor" };
    total += file.size;
    return { file };
  });
}

let seq = 0;

/** Yer anahtarı ("genel" | "p:<proje>" | "f:<klasör>") → dosya alanları */
export function toUploaded(file: File, target: string, userId: string): UploadedFile {
  const kind = kindOf(file);
  return {
    id: `up-${Date.now().toString(36)}-${++seq}`,
    kind,
    name: file.name,
    size: file.size,
    userId,
    createdAt: new Date().toISOString(),
    projectId: target.startsWith("p:") ? target.slice(2) : undefined,
    folderId: target.startsWith("f:") ? target.slice(2) : undefined,
    url: kind === "FILE" ? undefined : URL.createObjectURL(file),
  };
}

/** Yeni klasör için seçilebilir desenler */
export const FOLDER_ARTS: { id: ArtPreset; label: string; swatch: string }[] = [
  { id: "proje-1", label: "Kiremit", swatch: "linear-gradient(135deg, var(--chart-1), var(--sunset-3))" },
  { id: "proje-3", label: "Göl", swatch: "linear-gradient(135deg, var(--chart-3), var(--sunset-3))" },
  { id: "proje-4", label: "Bağ", swatch: "linear-gradient(135deg, var(--chart-4), var(--sunset-3))" },
  { id: "proje-5", label: "Lavanta", swatch: "linear-gradient(135deg, var(--chart-5), var(--sunset-3))" },
  { id: "proje-2", label: "Kum", swatch: "linear-gradient(135deg, var(--chart-2), var(--card))" },
  { id: "gunbatimi", label: "Gün batımı", swatch: "linear-gradient(135deg, var(--sunset-1), var(--sunset-2), var(--sunset-3))" },
  { id: "kizil", label: "Kızıl", swatch: "linear-gradient(135deg, var(--sunset-4), var(--chart-3), var(--sunset-1))" },
];
