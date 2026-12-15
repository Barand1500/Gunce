"use client";

import { create } from "zustand";
import { useWorkspace } from "@/stores/workspace";

/**
 * Masam → Rapor yaz köprüsü: nottaki metin bugünkü rapor taslağına eklenir.
 * Rapor penceresi bu kuyruğa abone olur; gelen metni kendi taslağının sonuna yazar.
 */
type Prefill = { text: string | null; push: (t: string) => void; clear: () => void };
export const useReportPrefill = create<Prefill>()((set) => ({
  text: null,
  push: (text) => set({ text }),
  clear: () => set({ text: null }),
}));

/** Not metnini rapora uygun hale getirir: "[ ]" / "[x]" → madde, #etiketler kalkar */
export function noteToReport(text: string) {
  return text
    .split("\n")
    .map((l) =>
      l
        .replace(/^\s*\[[xX]\]\s*/, "• ✓ ")
        .replace(/^\s*\[\s\]\s*/, "• ")
        .replace(/(^|\s)#[\p{L}\p{N}_-]+/gu, "")
        .trimEnd(),
    )
    .filter((l, i, a) => l.trim() || (i > 0 && a[i - 1].trim()))
    .join("\n")
    .trim();
}

export function sendToReport(text: string) {
  const t = noteToReport(text);
  if (!t) return;
  useReportPrefill.getState().push(t);
  useWorkspace.getState().setComposer(true);
}
