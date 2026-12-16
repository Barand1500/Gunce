"use client";

import { Loader2, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Label, TextInput } from "@/components/ui/form-bits";
import { Select } from "@/components/ui/select";
import { Sheet } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { amountInput, CARD_COLORS, LAST4, parseAmount, type CardColor, type CompanyCard } from "../types";
import { CardFace, cardTone, typeAmount } from "./bits";

/**
 * Şirket kartı ekle / düzenle (yalnızca patron). Kart numarasından YALNIZCA son 4 hane alınır:
 * alan 4 haneden fazlasını kabul etmez, tam numara yapıştırılırsa reddedilir (tarayıcıdan da çıkmaz).
 */
export function CardEditor({
  card,
  open,
  people,
  names,
  onClose,
  onSave,
}: {
  card: CompanyCard | null;
  open: boolean;
  people: { id: string; name: string }[];
  names: Record<string, string>;
  onClose: () => void;
  onSave: (input: Record<string, unknown>) => Promise<boolean>;
}) {
  return (
    <Sheet open={open} onClose={onClose} title={card ? "Kartı düzenle" : "Şirket kartı ekle"}>
      {open && (
        <Body key={card?.id ?? "new"} card={card} people={people} names={names} onSave={onSave} onClose={onClose} />
      )}
    </Sheet>
  );
}

function Body({
  card,
  people,
  names,
  onSave,
  onClose,
}: {
  card: CompanyCard | null;
  people: { id: string; name: string }[];
  names: Record<string, string>;
  onSave: (input: Record<string, unknown>) => Promise<boolean>;
  onClose: () => void;
}) {
  const [name, setName] = useState(card?.name ?? "");
  const [last4, setLast4] = useState(card?.last4 ?? "");
  const [color, setColor] = useState<CardColor>(card?.color ?? "chart-1");
  const [holderId, setHolderId] = useState(card?.holderId ?? people[0]?.id ?? "");
  const [limit, setLimit] = useState(card?.monthlyLimit ? amountInput(card.monthlyLimit).replace(/,00$/, "") : "");
  const [active, setActive] = useState(card?.active ?? true);
  const [warn, setWarn] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const limitK = limit.trim() ? parseAmount(limit) : null;
  const valid = name.trim() && LAST4.test(last4) && holderId && (!limit.trim() || limitK);

  return (
    <form
      className="space-y-5 px-5 pb-6"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!valid || saving) return;
        setSaving(true);
        const ok = await onSave({
          id: card?.id,
          name: name.trim(),
          last4,
          color,
          holderId,
          monthlyLimit: limitK,
          active,
        });
        setSaving(false);
        if (ok) onClose();
      }}
    >
      <div className="mx-auto w-full max-w-[19rem]">
        <CardFace
          card={{
            name: name || "Kart adı",
            last4: last4.padEnd(4, "•"),
            color,
            active,
            monthlyLimit: limitK ?? undefined,
          }}
          holder={names[holderId]}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
        <div>
          <Label>Kartın adı</Label>
          <TextInput
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            placeholder="Ör. Yazılım kartı"
          />
        </div>
        <div>
          <Label>Son 4 hane</Label>
          <TextInput
            value={last4}
            inputMode="numeric"
            autoComplete="off"
            maxLength={4}
            placeholder="1234"
            aria-describedby="last4-hint"
            className="font-mono tracking-[0.3em]"
            onPaste={(e) => {
              const digits = e.clipboardData.getData("text").replace(/\D/g, "");
              if (digits.length > 4) {
                e.preventDefault();
                setWarn("Güvenliğin için tam kart numarası alınmaz. Yalnızca son 4 haneyi yaz.");
              }
            }}
            onChange={(e) => {
              setWarn(null);
              setLast4(e.target.value.replace(/\D/g, "").slice(0, 4));
            }}
          />
        </div>
      </div>
      <p
        id="last4-hint"
        className={cn("-mt-3 flex items-start gap-1.5 text-xs", warn ? "text-destructive" : "text-muted-foreground")}
      >
        <ShieldCheck className="mt-px size-3.5 shrink-0" />
        {warn ?? "Kart numarası, son kullanma tarihi ve güvenlik kodu Günce'de tutulmaz; yalnızca son 4 hane."}
      </p>

      <div>
        <Label>Renk</Label>
        <div className="flex gap-2">
          {CARD_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              aria-label={`Renk ${c}`}
              aria-pressed={color === c}
              className={cn(
                "size-8 rounded-full transition-transform",
                color === c ? "scale-110 ring-2 ring-ring ring-offset-2 ring-offset-card" : "hover:scale-105",
              )}
              style={{ background: cardTone(c) }}
            />
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label>Kartı taşıyan</Label>
          <Select
            value={holderId}
            onChange={setHolderId}
            options={people.map((p) => ({ value: p.id, label: p.name }))}
            label="Kartı taşıyan"
          />
        </div>
        <div>
          <Label>Aylık limit (isteğe bağlı)</Label>
          <label className="relative block">
            <span
              aria-hidden
              className={cn(
                "pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm transition-colors",
                limit ? "text-foreground" : "text-muted-foreground/60",
              )}
            >
              ₺
            </span>
            <TextInput
              value={limit}
              onChange={(e) => typeAmount(e, setLimit)}
              inputMode="decimal"
              autoComplete="off"
              placeholder="Limitsiz"
              aria-label="Aylık limit"
              className="pl-8 tabular-nums"
            />
          </label>
        </div>
      </div>
      {card && <Switch checked={active} onChange={setActive} label="Kart etkin (pasif kartla harcama girilemez)" />}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={!valid || saving}
          className="flex h-11 items-center gap-2 rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground shadow-[0_8px_20px_-8px_var(--primary)] disabled:opacity-50 disabled:shadow-none"
        >
          {saving && <Loader2 className="size-4 animate-spin" />}
          {card ? "Kaydet" : "Kartı ekle"}
        </button>
      </div>
    </form>
  );
}
