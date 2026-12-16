"use client";

import { Send } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DateInput, Label, Segmented, TextArea } from "@/components/ui/form-bits";
import { Sheet } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import {
  addDays,
  KINDS,
  MAX_SPAN,
  spanDays,
  workdays,
  type HolidayLike,
  type Leave,
  type LeaveKind,
  type LeavePart,
} from "../types";
import { Petition } from "./petition";
import type { Piggy } from "./piggy";

const fmt = (n: number) => String(n).replace(".", ",");

/**
 * Dilekçe yaz: tür, günler (tek günse yarım gün seçilebilir), kısa not. Altında kâğıdın kendisi yazıldıkça
 * dolar; yıllık izinde kumbaradan kaç gün düşeceği hemen görünür.
 */
export function RequestSheet({
  open,
  onClose,
  today,
  name,
  to,
  piggy,
  holidays,
  onSend,
}: {
  open: boolean;
  onClose: () => void;
  today: string;
  name: string;
  to: string | null;
  piggy: Piggy | null;
  holidays: HolidayLike[];
  onSend: (v: { kind: LeaveKind; start: string; end: string; part: LeavePart; note?: string }) => Promise<boolean>;
}) {
  const [kind, setKind] = useState<LeaveKind>("ANNUAL");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [part, setPart] = useState<LeavePart>("FULL");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const single = !!start && (!end || end === start);
  const effPart: LeavePart = single ? part : "FULL";
  const last = effPart === "FULL" ? end || start : start;
  const days = start ? workdays(start, last, effPart, holidays) : 0;
  const tooLong = !!start && !!last && spanDays(start, last) > MAX_SPAN;
  const min = kind === "SICK" ? addDays(today, -30) : today;
  const after = piggy && kind === "ANNUAL" ? piggy.left - piggy.pending - days : null;
  const ready = !!start && days > 0 && !tooLong && last >= start && start >= min;

  const reset = () => {
    setKind("ANNUAL");
    setStart("");
    setEnd("");
    setPart("FULL");
    setNote("");
  };

  const send = async () => {
    if (!ready || busy) return;
    setBusy(true);
    const ok = await onSend({ kind, start, end: last, part: effPart, note: note.trim() || undefined });
    setBusy(false);
    if (ok) {
      reset();
      onClose();
    }
  };

  const draft: Pick<Leave, "kind" | "start" | "end" | "part" | "days" | "note" | "status" | "createdAt"> = {
    kind,
    start: start || today,
    end: last || start || today,
    part: effPart,
    days,
    note: note.trim() || undefined,
    status: "PENDING",
    createdAt: `${today}T12:00:00.000Z`,
  };

  return (
    <Sheet open={open} onClose={onClose} title="Dilekçe yaz">
      <div className="space-y-5 px-5 pb-6">
        <div>
          <Label>Ne için</Label>
          <div role="radiogroup" className="grid grid-cols-2 gap-2">
            {KINDS.map((k) => {
              const on = k.id === kind;
              return (
                <button
                  key={k.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => {
                    setKind(k.id);
                    if (k.id !== "SICK" && start && start < today) setStart("");
                  }}
                  className={cn(
                    "flex flex-col items-start rounded-xl border px-3 py-2.5 text-left transition-colors",
                    on ? "border-primary bg-primary/8" : "border-border hover:bg-muted/60",
                  )}
                >
                  <span className="flex items-center gap-1.5 text-sm font-medium">
                    <span aria-hidden>{k.emoji}</span> {k.label}
                  </span>
                  <span className="mt-0.5 text-xs leading-snug text-muted-foreground">{k.hint}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label>Başlangıç</Label>
            <DateInput
              value={start}
              min={min}
              max={addDays(today, 366)}
              onChange={(v) => {
                setStart(v);
                if (v && end && end < v) setEnd(v);
              }}
            />
          </div>
          <div>
            <Label>Bitiş</Label>
            <DateInput
              value={end}
              min={start || min}
              max={addDays(today, 366)}
              onChange={setEnd}
              placeholder="Tek gün"
            />
          </div>
        </div>

        {single && (
          <div>
            <Label>Gün</Label>
            <Segmented
              value={part}
              onChange={setPart}
              options={[
                { value: "FULL", label: "Tam gün" },
                { value: "AM", label: "Sabah" },
                { value: "PM", label: "Öğleden sonra" },
              ]}
            />
          </div>
        )}

        <div>
          <Label>Not (isteğe bağlı)</Label>
          <TextArea
            value={note}
            maxLength={300}
            onChange={(e) => setNote(e.target.value)}
            placeholder={kind === "ANNUAL" ? "İşlerini kime devrettin?" : "Kısaca neden?"}
          />
        </div>

        {start && (
          <p className={cn("text-sm", days === 0 || tooLong ? "text-warning" : "text-muted-foreground")}>
            {tooLong ? (
              "Tek dilekçe en fazla iki ay sürebilir."
            ) : days === 0 ? (
              "Seçtiğin günlerin hepsi hafta sonu ya da tatil; izin gerekmiyor 🙂"
            ) : (
              <>
                {days === 0.5 ? "Yarım gün" : `${fmt(days)} iş günü`}
                {after === null && " · kumbaraya dokunmaz"}
                {after !== null && (
                  <>
                    {" · "}kumbaranda{" "}
                    <span className={cn("font-medium text-foreground", after < 0 && "text-warning")}>
                      {after < 0 ? `${fmt(-after)} gün eksi` : `${fmt(after)} gün`}
                    </span>{" "}
                    {after < 0 ? "kalır, yöneticin karar verir" : "kalır"}
                  </>
                )}
              </>
            )}
          </p>
        )}

        <Petition leave={draft} name={name} to={to ?? undefined} draft className={cn(!start && "opacity-60")} />

        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Vazgeç
          </Button>
          <Button onClick={send} disabled={!ready || busy}>
            <Send /> {busy ? "Gönderiliyor…" : "Gönder"}
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
