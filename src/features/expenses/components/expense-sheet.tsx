"use client";

import { motion } from "motion/react";
import { Camera, Check, CreditCard, Loader2, Lock, Plus, Trash2, Wallet, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { DateInput, Label, TextArea, TextInput } from "@/components/ui/form-bits";
import { Sheet } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { compressReceipt, uploadReceipt } from "../compress";
import {
  amountInput,
  monthOf,
  parseAmount,
  shortDay,
  type Category,
  type CompanyCard,
  type ExpenseKind,
  type ExpenseView,
} from "../types";
import { Money, PAPER_SHADOW, Stamp, cardBackground, zigzag } from "./bits";

export type SheetOpen =
  { mode: "new"; kind?: ExpenseKind; cardId?: string } | { mode: "edit"; expense: ExpenseView; editable: boolean };

type Draft = {
  kind: ExpenseKind;
  cardId: string;
  amount: string;
  merchant: string;
  category: string;
  date: string;
  note: string;
};

/**
 * Hızlı harcama (~10 sn): fiş fotoğrafı + tutar + nereden + kategori (+ not). Mobilde alttan açılır.
 * Var olan kayıt düzenlenemiyorsa (kapalı ay, karar verilmiş masraf…) fişin okunur hali gösterilir.
 */
export function ExpenseSheet({
  open,
  onClose,
  usableCards,
  allCards,
  categories,
  names,
  today,
  closedMonths,
  isOwner,
  onSave,
  onDelete,
  onAddCategory,
}: {
  open: SheetOpen | null;
  onClose: () => void;
  usableCards: CompanyCard[];
  allCards: CompanyCard[];
  categories: Category[];
  names: Record<string, string>;
  today: string;
  closedMonths: string[];
  isOwner: boolean;
  onSave: (input: Record<string, unknown>, isNew: boolean) => Promise<boolean>;
  onDelete: (e: ExpenseView) => Promise<boolean>;
  onAddCategory: (label: string, emoji: string) => Promise<string | null>;
}) {
  const edit = open?.mode === "edit" ? open.expense : null;
  const readOnly = open?.mode === "edit" && !open.editable;
  return (
    <Sheet
      open={!!open}
      onClose={onClose}
      title={!open ? "" : readOnly ? "Harcama" : edit ? "Harcamayı düzenle" : "Harcama ekle"}
    >
      {open &&
        (readOnly && edit ? (
          <ReadView
            e={edit}
            card={allCards.find((c) => c.id === edit.cardId)}
            categories={categories}
            names={names}
            closed={closedMonths.includes(monthOf(edit.date))}
          />
        ) : (
          <Form
            key={edit?.id ?? `new-${open.mode === "new" ? `${open.kind}-${open.cardId}` : ""}`}
            open={open}
            usableCards={usableCards}
            allCards={allCards}
            categories={categories}
            today={today}
            closedMonths={closedMonths}
            isOwner={isOwner}
            onSave={onSave}
            onDelete={onDelete}
            onAddCategory={onAddCategory}
            onClose={onClose}
          />
        ))}
    </Sheet>
  );
}

function ReadView({
  e,
  card,
  categories,
  names,
  closed,
}: {
  e: ExpenseView;
  card?: CompanyCard;
  categories: Category[];
  names: Record<string, string>;
  closed: boolean;
}) {
  const cat = categories.find((c) => c.id === e.category);
  return (
    <div className="space-y-4 px-5 pb-6">
      <div className="mx-auto max-w-sm" style={PAPER_SHADOW}>
        <div
          className="bg-thermal px-5 pt-6 pb-7 font-mono text-[13px] leading-relaxed text-thermal-ink"
          style={zigzag(6)}
        >
          <p className="text-center font-bold tracking-[0.15em] uppercase">{e.merchant}</p>
          <p className="text-center text-xs opacity-70">
            {shortDay(e.date)} · {e.kind === "CARD" ? (card ? `${card.name} ••${card.last4}` : "Kart") : "Cepten"}
          </p>
          <div className="my-3 border-t border-dashed border-thermal-ink/40" />
          <p className="flex justify-between">
            <span>Kişi</span>
            <span>{names[e.userId] ?? "—"}</span>
          </p>
          <p className="flex justify-between">
            <span>Kategori</span>
            <span>{cat ? `${cat.emoji} ${cat.label}` : e.category}</span>
          </p>
          {e.note && <p className="mt-2 opacity-80">“{e.note}”</p>}
          {e.decisionNote && <p className="mt-2 text-warning">↳ {e.decisionNote}</p>}
          <div className="my-3 border-t-[3px] border-double border-thermal-ink/50" />
          <p className="flex items-end justify-between text-base font-bold">
            <Stamp status={e.status} className="text-[11px]" />
            <Money kurus={e.amount} className="ml-auto" />
          </p>
        </div>
      </div>
      {e.receipt ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/api/harcamalar/fis/${e.id}`}
          alt={`${e.merchant} fişi`}
          className="mx-auto max-h-[50dvh] rounded-lg border border-border"
        />
      ) : (
        <p className="text-center text-sm text-destructive">Fiş fotoğrafı eklenmemiş.</p>
      )}
      {closed && (
        <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
          <Lock className="size-3.5" /> Bu ay kapandı; değişiklik için patronun ayı yeniden açması gerekir.
        </p>
      )}
    </div>
  );
}

function Form({
  open,
  usableCards,
  allCards,
  categories,
  today,
  closedMonths,
  isOwner,
  onSave,
  onDelete,
  onAddCategory,
  onClose,
}: {
  open: SheetOpen;
  usableCards: CompanyCard[];
  allCards: CompanyCard[];
  categories: Category[];
  today: string;
  closedMonths: string[];
  isOwner: boolean;
  onSave: (input: Record<string, unknown>, isNew: boolean) => Promise<boolean>;
  onDelete: (e: ExpenseView) => Promise<boolean>;
  onAddCategory: (label: string, emoji: string) => Promise<string | null>;
  onClose: () => void;
}) {
  const edit = open.mode === "edit" ? open.expense : null;
  const defaultKind: ExpenseKind =
    edit?.kind ?? (open.mode === "new" ? open.kind : undefined) ?? (usableCards.length ? "CARD" : "POCKET");
  const [d, setD] = useState<Draft>(() => ({
    kind: defaultKind,
    cardId: edit?.cardId ?? (open.mode === "new" ? open.cardId : undefined) ?? usableCards[0]?.id ?? "",
    amount: edit ? amountInput(edit.amount) : "",
    merchant: edit?.merchant ?? "",
    category: edit?.category ?? "",
    date: edit?.date ?? today,
    note: edit?.note ?? "",
  }));
  const set = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [dropExisting, setDropExisting] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [catOpen, setCatOpen] = useState(false);
  const [sure, setSure] = useState(false);
  const [catLabel, setCatLabel] = useState("");
  const [catEmoji, setCatEmoji] = useState("🏷️");
  const file = useRef<HTMLInputElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);

  useEffect(
    () => () => {
      if (photo) URL.revokeObjectURL(photo.url);
    },
    [photo],
  );

  // Kartı seçili olan kart listede yoksa (patron başkasının kartında) yine de gösterilsin
  const cardChoices =
    edit?.cardId && !usableCards.some((c) => c.id === edit.cardId)
      ? [...usableCards, ...allCards.filter((c) => c.id === edit.cardId)]
      : usableCards;
  const amount = parseAmount(d.amount);
  const closedMonth = closedMonths.includes(monthOf(d.date));
  const hasReceipt = !!photo || (!!edit?.receipt && !dropExisting);
  const valid = !!amount && d.merchant.trim() && d.category && (d.kind === "POCKET" || d.cardId) && !closedMonth;

  const pick = async (f?: File | null) => {
    if (!f) return;
    setError(null);
    setPreparing(true);
    try {
      const blob = await compressReceipt(f);
      setPhoto({ blob, url: URL.createObjectURL(blob) });
      setDropExisting(false);
      // Fotoğraftan sonra doğrudan tutara geç
      setTimeout(() => amountRef.current?.focus(), 50);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Fotoğraf okunamadı");
    } finally {
      setPreparing(false);
    }
  };

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!valid || saving) return;
    setSaving(true);
    setError(null);
    try {
      let receiptId: string | null | undefined;
      if (photo) receiptId = await uploadReceipt(photo.blob);
      else if (dropExisting) receiptId = null;
      const ok = await onSave(
        {
          id: edit?.id,
          kind: d.kind,
          cardId: d.kind === "CARD" ? d.cardId : undefined,
          amount,
          date: d.date,
          merchant: d.merchant.trim(),
          category: d.category,
          note: d.note.trim() || undefined,
          receiptId,
        },
        !edit,
      );
      if (ok) onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Kaydedilemedi");
    } finally {
      setSaving(false);
    }
  };

  const addCat = async () => {
    const id = await onAddCategory(catLabel.trim(), catEmoji.trim() || "🏷️");
    if (id) {
      set({ category: id });
      setCatOpen(false);
      setCatLabel("");
    }
  };

  const canUseCard = cardChoices.length > 0;

  return (
    <form onSubmit={submit} className="space-y-5 px-5 pb-6">
      {edit?.status === "REJECTED" && edit.decisionNote && (
        <p className="rounded-xl bg-warning/12 px-3.5 py-2.5 text-sm text-warning">
          Geri çevrildi: “{edit.decisionNote}”. Düzeltip kaydedince yeniden onaya gider.
        </p>
      )}

      {/* Tür */}
      {!edit && (
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Harcama türü">
          {(
            [
              { v: "CARD", label: "Şirket kartı", icon: CreditCard, off: !canUseCard },
              { v: "POCKET", label: "Kendi cebimden", icon: Wallet, off: false },
            ] as const
          ).map((o) => (
            <button
              key={o.v}
              type="button"
              role="radio"
              aria-checked={d.kind === o.v}
              disabled={o.off}
              onClick={() => set({ kind: o.v })}
              className={cn(
                "flex h-12 items-center justify-center gap-2 rounded-xl border text-sm font-medium transition-colors disabled:opacity-40",
                d.kind === o.v
                  ? "border-primary bg-primary/8 text-foreground"
                  : "border-border text-muted-foreground hover:text-foreground",
              )}
            >
              <o.icon className="size-4" /> {o.label}
            </button>
          ))}
        </div>
      )}

      {/* Kart seçimi: küçük kart yüzleri */}
      {d.kind === "CARD" && (
        <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
          {cardChoices.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => set({ cardId: c.id })}
              aria-pressed={d.cardId === c.id}
              className={cn(
                "relative flex h-14 w-36 shrink-0 flex-col justify-between rounded-lg p-2 text-left text-plastic-ink transition-[transform,box-shadow]",
                d.cardId === c.id
                  ? "ring-2 ring-primary ring-offset-2 ring-offset-card"
                  : "opacity-75 hover:opacity-100",
              )}
              style={cardBackground(c.color)}
            >
              <span className="truncate text-xs font-semibold">{c.name}</span>
              <span className="font-mono text-[11px] tracking-[0.15em]">•••• {c.last4}</span>
              {d.cardId === c.id && <Check className="absolute top-1.5 right-1.5 size-3.5" />}
            </button>
          ))}
        </div>
      )}

      {/* Fiş + tutar */}
      <div className="flex items-stretch gap-3">
        <input
          ref={file}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            void pick(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          onClick={() => file.current?.click()}
          className={cn(
            "relative grid w-24 shrink-0 place-items-center overflow-hidden rounded-xl border border-dashed text-xs text-muted-foreground transition-colors",
            hasReceipt ? "border-transparent" : "border-input hover:border-primary hover:text-primary",
          )}
          aria-label={hasReceipt ? "Fişi değiştir" : "Fiş fotoğrafı ekle"}
        >
          {preparing ? (
            <Loader2 className="size-5 animate-spin" />
          ) : photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo.url} alt="Fiş önizleme" className="absolute inset-0 size-full object-cover" />
          ) : edit?.receipt && !dropExisting ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/harcamalar/fis/${edit.id}`} alt="Fiş" className="absolute inset-0 size-full object-cover" />
          ) : (
            <span className="flex flex-col items-center gap-1">
              <Camera className="size-5" /> Fiş
            </span>
          )}
        </button>
        <label className="flex min-w-0 flex-1 flex-col justify-center rounded-xl border border-input bg-card/70 px-4 focus-within:border-primary focus-within:shadow-[0_0_0_4px_color-mix(in_srgb,var(--primary)_14%,transparent)]">
          <span className="text-xs text-muted-foreground">Tutar</span>
          <span className="flex items-baseline gap-1">
            <span className="font-display text-2xl text-muted-foreground">₺</span>
            <input
              ref={amountRef}
              value={d.amount}
              onChange={(e) => set({ amount: e.target.value.replace(/[^\d.,]/g, "") })}
              onBlur={() => amount && set({ amount: amountInput(amount) })}
              inputMode="decimal"
              autoComplete="off"
              placeholder="0,00"
              aria-label="Tutar"
              className="h-11 w-full min-w-0 bg-transparent font-display text-3xl font-semibold tabular-nums outline-none placeholder:text-muted-foreground/40"
            />
          </span>
        </label>
      </div>
      {hasReceipt && (photo || edit?.receipt) && (
        <button
          type="button"
          onClick={() => {
            setPhoto(null);
            setDropExisting(true);
          }}
          className="-mt-3 flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive"
        >
          <X className="size-3" /> Fişi kaldır
        </button>
      )}

      <div className="grid gap-3 sm:grid-cols-[1fr_11rem]">
        <div>
          <Label>Nereden</Label>
          <TextInput
            value={d.merchant}
            onChange={(e) => set({ merchant: e.target.value })}
            maxLength={120}
            placeholder="Ör. Kırtasiye, taksi, yazılım aboneliği"
          />
        </div>
        <div>
          <Label>Tarih</Label>
          <DateInput value={d.date} onChange={(v) => set({ date: v })} max={today} invalid={closedMonth} />
        </div>
      </div>
      {closedMonth && (
        <p className="-mt-2 flex items-center gap-1.5 text-xs text-destructive">
          <Lock className="size-3.5" /> Bu ay kapandı. Açık bir aya ait tarih seç.
        </p>
      )}

      <div>
        <Label>Kategori</Label>
        <div className="flex flex-wrap gap-1.5">
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => set({ category: c.id })}
              aria-pressed={d.category === c.id}
              className={cn(
                "flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors",
                d.category === c.id
                  ? "border-primary bg-primary/10 font-medium"
                  : "border-border text-muted-foreground hover:text-foreground",
              )}
            >
              <span aria-hidden>{c.emoji}</span> {c.label}
            </button>
          ))}
          {isOwner && !catOpen && (
            <button
              type="button"
              onClick={() => setCatOpen(true)}
              className="flex h-9 items-center gap-1 rounded-full border border-dashed border-border px-3 text-sm text-muted-foreground hover:text-foreground"
            >
              <Plus className="size-3.5" /> Kategori
            </button>
          )}
        </div>
        {catOpen && (
          <div className="mt-2 flex gap-2">
            <TextInput
              value={catEmoji}
              onChange={(e) => setCatEmoji(e.target.value)}
              maxLength={8}
              aria-label="Simge"
              className="w-14 text-center"
            />
            <TextInput
              autoFocus
              value={catLabel}
              onChange={(e) => setCatLabel(e.target.value)}
              maxLength={24}
              placeholder="Ör. Kargo"
              aria-label="Kategori adı"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void addCat();
                }
              }}
            />
            <button
              type="button"
              onClick={addCat}
              disabled={catLabel.trim().length < 2}
              className="h-11 shrink-0 rounded-xl bg-foreground px-3.5 text-sm font-medium text-background disabled:opacity-40"
            >
              Ekle
            </button>
          </div>
        )}
      </div>

      <div>
        <Label>Not (isteğe bağlı)</Label>
        <TextArea
          value={d.note}
          onChange={(e) => set({ note: e.target.value })}
          maxLength={1000}
          className="min-h-16"
          placeholder="Kimle, ne için?"
        />
      </div>

      {d.kind === "POCKET" && !edit && (
        <p className="text-xs text-muted-foreground">Kaydedince onaya gider; onaylanınca “Ödenecekler”e düşer.</p>
      )}
      {!hasReceipt && (
        <p className="text-xs text-muted-foreground">
          Fişsiz de kaydedebilirsin; ay sonu zarfında “fiş eksik” görünür.
        </p>
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="flex items-center gap-2 pt-1">
        {edit &&
          (sure ? (
            <button
              type="button"
              onClick={async () => {
                if (await onDelete(edit)) onClose();
                else setSure(false);
              }}
              onBlur={() => setSure(false)}
              autoFocus
              className="flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-destructive px-4 text-sm font-medium text-destructive-foreground"
            >
              <Trash2 className="size-4" /> Silinsin mi?
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setSure(true)}
              className="grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
              aria-label="Harcamayı sil"
            >
              <Trash2 className="size-[18px]" />
            </button>
          ))}
        {amount ? (
          <span className="text-sm text-muted-foreground">
            <Money kurus={amount} />
          </span>
        ) : null}
        <motion.button
          whileTap={{ scale: 0.97 }}
          type="submit"
          disabled={!valid || saving || preparing}
          className="ml-auto flex h-11 items-center gap-2 rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground shadow-[0_8px_20px_-8px_var(--primary)] disabled:opacity-50 disabled:shadow-none"
        >
          {saving && <Loader2 className="size-4 animate-spin" />}
          {edit ? "Kaydet" : d.kind === "POCKET" ? "Onaya gönder" : "Kaydet"}
        </motion.button>
      </div>
    </form>
  );
}
