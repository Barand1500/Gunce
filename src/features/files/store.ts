"use client";

import { useMemo } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ArtPreset } from "@/components/ui/glass-folder";
import type { FileItem } from "@/server/types";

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
    (set) => ({
      folders: [],
      uploads: [],
      removed: [],
      addFolder: (f) => set((s) => ({ folders: [...s.folders, f] })),
      addUploads: (items) => set((s) => ({ uploads: [...items, ...s.uploads] })),
      remove: (ids) =>
        set((s) => ({
          uploads: s.uploads.filter((u) => !ids.includes(u.id)),
          removed: [...new Set([...s.removed, ...ids])],
        })),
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
