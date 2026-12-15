"use client";

import { useState } from "react";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { savePayday } from "@/features/calendar/actions";
import { longDay, parseYmd } from "@/features/calendar/dates";
import { DEFAULT_PAYDAY, paydayOf, type Payday } from "@/features/calendar/payday";
import { useWorkspace } from "@/stores/workspace";
import { Row } from "./parts";

const OPTIONS = [
  ...Array.from({ length: 28 }, (_, i) => ({ value: String(i + 1), label: `Her ayın ${i + 1}'${suffix(i + 1)}` })),
  { value: "last", label: "Ayın son iş günü" },
];

/** "1'i, 2'si, 3'ü…" (yalın tamlama eki) */
function suffix(n: number) {
  const map: Record<number, string> = {
    1: "i",
    2: "si",
    3: "ü",
    4: "ü",
    5: "i",
    6: "sı",
    7: "si",
    8: "i",
    9: "u",
    0: "u",
  };
  if (n === 20) return "si";
  return map[n % 10];
}

/**
 * Maaş günü (Ayarlar › Çalışma saatleri). Takvimde herkes yalnızca GÜNÜ görür; tutar hiçbir yerde yok.
 * Hafta sonuna ya da resmî tatile denk gelirse önceki iş gününe çekilir.
 */
export function PaydayRow({ initial, now }: { initial?: Payday; now: string }) {
  const toast = useWorkspace((s) => s.toast);
  const [p, setP] = useState<Payday>(initial ?? DEFAULT_PAYDAY);
  const d = parseYmd(now.slice(0, 10));
  const thisMonth = paydayOf(p, d.getFullYear(), d.getMonth());

  const save = async (next: Payday) => {
    const prev = p;
    setP(next);
    const r = await savePayday(next).catch(() => ({ ok: false as const, error: "Bağlantı koptu" }));
    if (!r.ok) {
      setP(prev);
      return toast(r.error, "info");
    }
    toast(next.enabled ? "Maaş günü kaydedildi 💸" : "Maaş günü takvimden kaldırıldı", "success");
  };

  return (
    <Row
      label="Maaş günü"
      hint="Takvimde herkes yalnızca günü görür, tutar asla. Hafta sonuna ya da tatile denk gelirse önceki iş gününe çekilir."
    >
      <Select
        label="Maaş günü"
        value={String(p.day)}
        onChange={(v) => save({ ...p, day: v === "last" ? "last" : Number(v) })}
        options={OPTIONS}
        className="w-52"
      />
      <span className="flex items-center gap-2 text-sm">
        <Switch checked={p.enabled} onChange={(enabled) => save({ ...p, enabled })} label="Takvimde göster" />
        Takvimde göster
      </span>
      {thisMonth && <span className="text-xs text-muted-foreground">Bu ay: {longDay(thisMonth)}</span>}
    </Row>
  );
}
