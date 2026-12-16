"use client";

import { useCallback, useSyncExternalStore } from "react";
import type { LayerId } from "./types";

/* Takvim tercihleri (bu tarayıcıda): açık katmanlar ve görünüm. */

export type CalView = "ay" | "hafta" | "gun" | "ajanda";
const VIEWS: CalView[] = ["ay", "hafta", "gun", "ajanda"];
const LAYER_IDS: LayerId[] = ["personal", "desk", "company", "meetings", "tasks", "away", "payday", "holidays"];

const KEY_LAYERS = "gunce-takvim-katman";
const KEY_VIEW = "gunce-takvim-gorunum";

const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  const onStorage = (e: StorageEvent) => (e.key === KEY_LAYERS || e.key === KEY_VIEW) && fn();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", onStorage);
  };
};
const emit = () => listeners.forEach((fn) => fn());

/** Kapalı katmanlar virgülle ayrılmış dizi olarak saklanır (string: useSyncExternalStore için kararlı) */
export function useLayers() {
  const raw = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(KEY_LAYERS) ?? "",
    () => "",
  );
  const off = new Set(raw.split(",").filter((x): x is LayerId => (LAYER_IDS as string[]).includes(x)));
  const toggle = useCallback((id: LayerId) => {
    const cur = new Set((localStorage.getItem(KEY_LAYERS) ?? "").split(",").filter(Boolean));
    if (cur.has(id)) cur.delete(id);
    else cur.add(id);
    localStorage.setItem(KEY_LAYERS, [...cur].join(","));
    emit();
  }, []);
  return { isOn: (id: LayerId) => !off.has(id), toggle };
}

export function useCalView(): [CalView, (v: CalView) => void] {
  const raw = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(KEY_VIEW) ?? "ay",
    () => "ay",
  );
  const view = (VIEWS as string[]).includes(raw) ? (raw as CalView) : "ay";
  const set = useCallback((v: CalView) => {
    localStorage.setItem(KEY_VIEW, v);
    emit();
  }, []);
  return [view, set];
}
