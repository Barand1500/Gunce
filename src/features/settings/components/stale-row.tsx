"use client";

import { useState } from "react";
import { saveStaleMonths } from "@/features/handbook/actions";
import { STALE_OPTIONS, type StaleMonths } from "@/features/handbook/types";
import { useWorkspace } from "@/stores/workspace";
import { Chips, Row } from "./parts";

/** El kitabı: sayfa kaç ay gözden geçirilmezse "tozlanıyor" sayılsın (Ayarlar › Çalışma saatleri) */
export function StaleRow({ initial }: { initial: StaleMonths }) {
  const toast = useWorkspace((s) => s.toast);
  const [v, setV] = useState<StaleMonths>(initial);
  const save = async (next: StaleMonths) => {
    if (next === v) return;
    const prev = v;
    setV(next);
    const r = await saveStaleMonths(next).catch(() => ({ ok: false as const, error: "Bağlantı koptu" }));
    if (!r.ok) {
      setV(prev);
      return toast(r.error, "info");
    }
    toast(`El kitabı sayfaları ${next} ayda bir gözden geçirilecek`, "success");
  };
  return (
    <Row
      label="El kitabında tozlanma"
      hint="Bu kadar süredir kimsenin gözden geçirmediği sayfa işaretlenir, sorumlusuna hatırlatılır."
    >
      <Chips
        label="Gözden geçirme sıklığı"
        value={v}
        onChange={(n) => void save(n)}
        options={STALE_OPTIONS.map((n) => ({ value: n, label: n === 12 ? "Yılda bir" : `${n} ayda bir` }))}
      />
    </Row>
  );
}
