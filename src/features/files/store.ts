"use client";

import { useEffect, useMemo } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ArtPreset } from "@/components/ui/glass-folder";
import type { FileItem } from "@/server/types";
import { audit, auditLookup, auditRegister } from "@/stores/audit";

const fmtSize = (b: number) =>
  b >= 1024 ** 2 ? `${(b / 1024 ** 2).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;
const names = (list: string[]) =>
  list.length > 3 ? `${list.slice(0, 3).join(", ")} +${list.length - 3}` : list.join(", ");

/**
 * Dosyalar: kullanıcının oluşturduğu klasörler ve yüklediği dosyalar.
 * Veritabanı bağlanana kadar tarayıcıda tutulur (dosyanın kendisi değil, bilgisi).
 * Önizleme adresleri (blob:) yalnızca oturum boyunca geçerli olduğu için saklanmaz.
 * TODO(Aşama 3): yüklemeler sunucuya (multipart) gidecek, klasörler `Folder` tablosuna yazılacak.
 */

export type UserFolder = { id: string; name: string; art: ArtPreset; createdAt: string };
/** Kullanıcının yüklediği dosya. `folderId` → kendi klasörü; `projectId` → proje klasörü; ikisi de yoksa Genel. */
export type UploadedFile = FileItem & { folderId?: string };

type State = {
  folders: UserFolder[];
  uploads: UploadedFile[];
  removed: string[];
  addFolder: (f: UserFolder) => void;
  addUploads: (items: UploadedFile[]) => void;
  remove: (ids: string[]) => void;
};

export const useFiles = create<State>()(
  persist(
    (set, get) => ({
      folders: [],
      uploads: [],
      removed: [],
      addFolder: (f) => {
        set((s) => ({ folders: [...s.folders, f] }));
        audit("folder.create", { type: "folder", id: f.id, name: f.name });
      },
      addUploads: (items) => {
        set((s) => ({ uploads: [...items, ...s.uploads] }));
        if (!items.length) return;
        const folder = items[0].folderId ? get().folders.find((x) => x.id === items[0].folderId)?.name : undefined;
        const project = items[0].projectId
          ? (auditLookup<{ name: string }>(items[0].projectId)?.name as string | undefined)
          : undefined;
        audit(
          "file.upload",
          { type: "file", id: items[0].id, name: items.length > 1 ? `${items.length} dosya` : items[0].name },
          [
            names(items.map((i) => i.name)),
            `Konum: ${folder ?? project ?? "Genel"}`,
            `Boyut: ${fmtSize(items.reduce((n, i) => n + i.size, 0))}`,
          ],
        );
      },
      remove: (ids) => {
        const s0 = get();
        const list = ids.map(
          (id) =>
            s0.uploads.find((u) => u.id === id)?.name ??
            (auditLookup<FileItem>(id)?.name as string | undefined) ??
            "dosya",
        );
        if (ids.length)
          audit("file.delete", { type: "file", id: ids[0], name: ids.length > 1 ? `${ids.length} dosya` : list[0] }, [
            names(list),
          ]);
        set((s) => ({
          uploads: s.uploads.filter((u) => !ids.includes(u.id)),
          removed: [...new Set([...s.removed, ...ids])],
        }));
      },
    }),
    {
      name: "gunce-files",
      skipHydration: true,
      partialize: (s) => ({
        folders: s.folders,
        removed: s.removed,
        uploads: s.uploads.map((u) => ({ ...u, url: undefined })),
      }),
    },
  ),
);

/** Sunucudaki dosyalar + yüklenenler − silinenler. */
export function useAllFiles(server: FileItem[]): UploadedFile[] {
  const uploads = useFiles((s) => s.uploads);
  const removed = useFiles((s) => s.removed);
  useEffect(() => auditRegister(server), [server]);
  return useMemo(() => {
    const gone = new Set(removed);
    return [...uploads, ...server].filter((f) => !gone.has(f.id));
  }, [uploads, removed, server]);
}

/** Dosyanın klasör anahtarı: "p:<proje>" | "f:<klasör>" | "genel" */
export function locationOf(f: UploadedFile): string {
  if (f.folderId) return `f:${f.folderId}`;
  if (f.projectId) return `p:${f.projectId}`;
  return "genel";
}
