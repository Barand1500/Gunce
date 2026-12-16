"use client";

import { useSyncExternalStore } from "react";
import type { SceneId } from "./types";

/**
 * Manzara tercihi: kişiye özel ama yalnızca bu tarayıcıda saklanır (giriş ekranında oturum yok,
 * sahne tarayıcıyı izler). Sekmeler arasında anında eşitlenir.
 */

const KEY = "gunce-scene";
export const SCENE_IDS: SceneId[] = ["nevsehir", "antalya", "new-york", "istanbul", "paris", "tokyo"];
export const DEFAULT_SCENE: SceneId = "nevsehir";

const listeners = new Set<() => void>();

function read(): SceneId {
  try {
    const v = localStorage.getItem(KEY) as SceneId | null;
    return v && SCENE_IDS.includes(v) ? v : DEFAULT_SCENE;
  } catch {
    return DEFAULT_SCENE;
  }
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

export function setScene(id: SceneId) {
  try {
    localStorage.setItem(KEY, id);
  } catch {
    /* gizli sekme vb.: yalnızca bu oturumda değişmez, sorun değil */
  }
  listeners.forEach((l) => l());
}

/** Seçili manzara (sunucuda ve ilk çizimde varsayılan) */
export function useScene(): SceneId {
  return useSyncExternalStore(subscribe, read, () => DEFAULT_SCENE);
}
