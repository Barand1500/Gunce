"use client";

import { useEffect, useMemo } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { audit } from "@/stores/audit";
import { compareVersion, seedReleases, type Release } from "./model";

/**
 * Sürüm notları — veritabanı bağlanana kadar tarayıcıda tutulur.
 * Örnek notlar sunucu saatinden türetilir; silinenler `removed` ile gizlenir.
 * TODO(Aşama 1): `Release` tablosuna taşınacak.
 */

type State = {
  added: Release[];
  removed: string[];
  add: (r: Release, projectName: string) => void;
  remove: (r: Release, projectName: string) => void;
  restore: (r: Release, projectName: string) => void;
  shared: (r: Release, projectName: string, where: string) => void;
};

const entity = (r: Release, projectName: string) => ({
  type: "release" as const,
  id: r.id,
  name: `${projectName} ${r.version}`,
});

export const useReleases = create<State>()(
  persist(
    (set) => ({
      added: [],
      removed: [],
      add: (r, projectName) => {
        set((s) => ({ added: [r, ...s.added] }));
        audit("release.create", entity(r, projectName), [
          `${r.items.length} madde`,
          r.tone === "customer" ? "Dil: Müşteriye" : "Dil: Teknik",
        ]);
      },
      remove: (r, projectName) => {
        set((s) => ({ removed: [...s.removed, r.id] }));
        audit("release.delete", entity(r, projectName));
      },
      restore: (r, projectName) => {
        set((s) => ({ removed: s.removed.filter((id) => id !== r.id) }));
        audit("release.restore", entity(r, projectName));
      },
      shared: (r, projectName, where) => audit("release.share", entity(r, projectName), [`Konuşma: ${where}`]),
    }),
    { name: "gunce-releases", skipHydration: true, partialize: (s) => ({ added: s.added, removed: s.removed }) },
  ),
);

/** Örnekler + bu tarayıcıda yazılanlar; yeniden eskiye */
export function useAllReleases(nowIso: string) {
  useEffect(() => {
    void useReleases.persist.rehydrate();
  }, []);
  const added = useReleases((s) => s.added);
  const removed = useReleases((s) => s.removed);
  return useMemo(
    () =>
      [...added, ...seedReleases(nowIso)]
        .filter((r) => !removed.includes(r.id))
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || compareVersion(b.version, a.version)),
    [added, removed, nowIso],
  );
}
