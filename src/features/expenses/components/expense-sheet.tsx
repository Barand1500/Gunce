"use client";

import { motion } from "motion/react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import {
  Banknote,
  Camera,
  Check,
  CreditCard,
  ImageIcon,
  Loader2,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { DateInput, Label, TextArea, TextInput } from "@/components/ui/form-bits";
import { Sheet } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { compressReceipt, uploadReceipt } from "../compress";
import { playStamp } from "../sound";
import {
  amountInput,
  MONTH_NAMES,
  monthOf,
  parseAmount,
  type Category,
  type CompanyCard,
  type ExpenseKind,
  type ExpenseView,
} from "../types";
import { Money, PAPER_SHADOW, Stamp, cardBackground, typeAmount, zigzag } from "./bits";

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
 * Harcama penceresi. Yeni harcama: hızlı form (~10 sn: fiş fotoğrafı + tutar + nereden + kategori). Var olan
 * harcama: önce fişin kendisi açılır; onay, geri çevirme, ödendi ve düzenleme fişin altındadır.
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
  readOnly,
  canDecide,
  onSave,
  onDelete,
  onDecide,
  onPaid,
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
  readOnly: boolean;
  canDecide: (e: ExpenseView) => boolean;
  onSave: (input: Record<string, unknown>, isNew: boolean) => Promise<boolean>;
  onDelete: (e: ExpenseView) => Promise<boolean>;
  onDecide: (e: ExpenseView, decision: "APPROVED" | "REJECTED", note?: string) => Promise<boolean>;
  onPaid: (e: ExpenseView) => Promise<boolean>;
  onAddCategory: (label: string, emoji: string) => Promise<string | null>;
}) {
  const edit = open?.mode === "edit" ? open : null;
  // Hangi fiş düzenleniyor: pencere kapanınca ya da başka fişe geçilince kendiliğinden fiş görünümüne döner
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = !!edit && edit.editable && editingId === edit.expense.id;
  // Silme iki adımlı: ilk basışta simge kırmızıya döner, ikinci basış siler
  const [sure, setSure] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const close = () => {
    setEditingId(null);
    setSure(false);
    onClose();
  };
  const remove = async () => {
    if (!edit) return;
    if (!sure) return setSure(true);
    setDeleting(true);
    const ok = await onDelete(edit.expense);
    setDeleting(false);
    setSure(false);
    if (ok) close();
  };
  const iconBtn =
    "grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground";
  const actions = edit?.editable && (
    <>
      <button
        type="button"
        onClick={remove}
        onBlur={() => setSure(false)}
        disabled={deleting}
        aria-label={sure ? "Silmeyi onayla" : "Harcamayı sil"}
        title={sure ? "Silmek için bir kez daha bas" : "Sil"}
        className={cn(
          iconBtn,
          sure
            ? "bg-destructive text-destructive-foreground hover:bg-destructive hover:text-destructive-foreground"
            : "hover:bg-destructive/10 hover:text-destructive",
        )}
      >
        {deleting ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-[17px]" />}
      </button>
      {!editing && (
        <button
          type="button"
          onClick={() => setEditingId(edit.expense.id)}
          aria-label={edit.expense.status === "REJECTED" ? "Düzelt" : "Düzenle"}
          title={edit.expense.status === "REJECTED" ? "Düzelt" : "Düzenle"}
          className={iconBtn}
        >
          <Pencil className="size-[17px]" />
        </button>
      )}
    </>
  );
  return (
    <Sheet
      open={!!open}
      onClose={close}
      title={!open ? "" : !edit ? "Harcama ekle" : editing ? "Harcamayı düzenle" : "Harcama"}
      actions={actions}
    >
      {open &&
        (edit && !editing ? (
          <ReceiptView
            key={edit.expense.id}
            e={edit.expense}
            card={allCards.find((c) => c.id === edit.expense.cardId)}
            categories={categories}
            names={names}
            closed={closedMonths.includes(monthOf(edit.expense.date))}
            decidable={!readOnly && canDecide(edit.expense)}
            onDecide={(d, note) => onDecide(edit.expense, d, note)}
            onPaid={() => onPaid(edit.expense)}
          />
        ) : (
          <Form
            key={edit?.expense.id ?? `new-${open.mode === "new" ? `${open.kind}-${open.cardId}` : ""}`}
            open={open}
            usableCards={usableCards}
            allCards={allCards}
            categories={categories}
            today={today}
            closedMonths={closedMonths}
            isOwner={isOwner}
            onSave={onSave}
            onAddCategory={onAddCategory}
            onDone={edit ? () => setEditingId(null) : close}
          />
        ))}
    </Sheet>
  );
}

const longDay = (day: string) =>
  `${Number(day.slice(8, 10))} ${MONTH_NAMES[Number(day.slice(5, 7)) - 1]} ${day.slice(0, 4)}`;

function hashOf(s: string) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return h;
}

/** Fişin altındaki barkod: kimlikten türeyen, her fişte aynı kalan süs çizgileri (hiçbir bilgi taşımaz) */
function Barcode({ seed }: { seed: string }) {
  let h = hashOf(seed);
  const bars: { x: number; w: number }[] = [];
  let x = 0;
  while (x < 150) {
    h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
    const w = 1 + (h % 3);
    if ((h >>> 4) % 4 !== 0) bars.push({ x, w });
    x += w + 1 + ((h >>> 8) % 2);
  }
  return (
    <svg viewBox="0 0 150 30" preserveAspectRatio="none" aria-hidden className="mx-auto mt-4 h-9 w-44 opacity-80">
      {bars.map((b) => (
        <rect key={b.x} x={b.x} y={0} width={b.w} height={30} fill="currentColor" />
      ))}
    </svg>
  );
}

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <p className="flex justify-between gap-4">
      <span className="shrink-0 opacity-70">{k}</span>
      <span className="min-w-0 truncate text-right">{children}</span>
    </p>
  );
}

/** Var olan harcama: fişin kendisi + altında yapılabilecekler */
function ReceiptView({
  e,
  card,
  categories,
  names,
  closed,
  decidable,
  onDecide,
  onPaid,
}: {
  e: ExpenseView;
  card?: CompanyCard;
  categories: Category[];
  names: Record<string, string>;
  closed: boolean;
  decidable: boolean;
  onDecide: (d: "APPROVED" | "REJECTED", note?: string) => Promise<boolean>;
  onPaid: () => Promise<boolean>;
}) {
  const reduce = useReducedMotion();
  const cat = categories.find((c) => c.id === e.category);
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");
  const [bigPhoto, setBigPhoto] = useState(false);
  // Damga yalnızca pencere açıkken durum değişince "vurulur"; açılışta yerinde durur
  const [firstStatus] = useState(e.status);
  const stamped = e.status !== firstStatus;

  const run = async (fn: () => Promise<boolean>) => {
    setBusy(true);
    const ok = await fn();
    setBusy(false);
    return ok;
  };
  const decide = async (d: "APPROVED" | "REJECTED", n?: string) => {
    if (await run(() => onDecide(d, n))) {
      playStamp();
      setRejecting(false);
    }
  };

  const source = e.kind === "CARD" ? (card ? `${card.name} ••${card.last4}` : "Kart") : "Cepten";
  const canApprove = decidable && e.status === "SUBMITTED";
  const canPay = decidable && e.status === "APPROVED";

  return (
    <div className="space-y-5 px-5 pb-6">
      <div className="mx-auto w-full max-w-[22rem]" style={PAPER_SHADOW}>
        <div
          className="bg-thermal px-6 pt-8 pb-7 font-mono text-[13px] leading-relaxed text-thermal-ink"
          style={zigzag(6)}
        >
          <p className="text-center text-[15px] font-bold tracking-[0.12em] break-words uppercase">{e.merchant}</p>
          <p className="mt-0.5 text-center text-xs opacity-70">{longDay(e.date)}</p>
          <div className="my-3.5 border-t border-dashed border-thermal-ink/40" />
          <Row k="Kişi">{names[e.userId] ?? "—"}</Row>
          <Row k="Ödeme">{source}</Row>
          <Row k="Kategori">{cat ? `${cat.emoji} ${cat.label}` : e.category}</Row>
          {e.note && <p className="mt-2.5 opacity-80">“{e.note}”</p>}
          {e.status === "REJECTED" && e.decisionNote && <p className="mt-2 text-warning">↳ {e.decisionNote}</p>}
          <div className="my-3.5 border-t-[3px] border-double border-thermal-ink/50" />
          <p className="flex items-baseline justify-between gap-3">
            <span className="text-xs font-bold tracking-[0.2em]">TOPLAM</span>
            <Money kurus={e.amount} thermal className="text-[1.65rem] leading-none font-bold" />
          </p>
          <div className="mt-4 flex min-h-7 items-center justify-between gap-3">
            <motion.span
              key={e.status}
              initial={stamped && !reduce ? { scale: 1.8, opacity: 0, rotate: -12 } : false}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 520, damping: 22 }}
              className="inline-block"
            >
              <Stamp status={e.status} className="text-[11px]" />
            </motion.span>
            {e.receipt ? (
              <span className="flex items-center gap-1 text-[10.5px] tracking-wider uppercase opacity-60">
                <ImageIcon className="size-3" /> fiş ekli
              </span>
            ) : (
              <span className="flex items-center gap-1 text-[10.5px] font-bold tracking-wider text-destructive uppercase">
                <Camera className="size-3" /> fiş eksik
              </span>
            )}
          </div>
          <Barcode seed={e.id} />
          <p className="mt-1 text-center text-[10px] tracking-[0.35em] opacity-55">
            NO {String(hashOf(e.id) % 1_000_000).padStart(6, "0")}
          </p>
        </div>
      </div>

      {e.receipt && (
        <button
          type="button"
          onClick={() => setBigPhoto((b) => !b)}
          className="mx-auto block cursor-zoom-in rounded-lg"
          aria-label={bigPhoto ? "Fiş fotoğrafını küçült" : "Fiş fotoğrafını büyüt"}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/api/harcamalar/fis/${e.id}`}
            alt={`${e.merchant} fişinin fotoğrafı`}
            className={cn(
              "mx-auto rounded-lg border border-border transition-[max-height] duration-300",
              bigPhoto ? "max-h-[70dvh]" : "max-h-36",
            )}
          />
        </button>
      )}

      {closed && (
        <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
          <Lock className="size-3.5" /> Bu ay kapandı; değişiklik için patronun ayı yeniden açması gerekir.
        </p>
      )}

      {rejecting ? (
        <form
          className="mx-auto flex max-w-md gap-2"
          onSubmit={(ev) => {
            ev.preventDefault();
            if (note.trim()) void decide("REJECTED", note.trim());
          }}
        >
          <input
            autoFocus
            value={note}
            onChange={(ev) => setNote(ev.target.value)}
            maxLength={300}
            placeholder="Kısa bir not: neden?"
            aria-label="Geri çevirme notu"
            className="h-11 min-w-0 flex-1 rounded-full border border-input bg-card px-4 text-sm outline-none focus:border-warning"
          />
          <button
            type="button"
            onClick={() => setRejecting(false)}
            className="h-11 rounded-full px-3.5 text-sm text-muted-foreground hover:bg-muted"
          >
            Vazgeç
          </button>
          <button
            type="submit"
            disabled={!note.trim() || busy}
            className="h-11 rounded-full bg-warning px-4 text-sm font-medium text-white disabled:opacity-50"
          >
            Gönder
          </button>
        </form>
      ) : (
        (canApprove || canPay) && (
          <div className="flex flex-wrap items-center justify-end gap-2">
            {canApprove && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setRejecting(true);
                    setNote("");
                  }}
                  className="flex h-11 items-center gap-1.5 rounded-full border border-border px-4 text-sm font-medium text-muted-foreground transition-colors hover:border-warning hover:text-warning"
                >
                  <RotateCcw className="size-4" /> Geri çevir
                </button>
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  disabled={busy}
                  onClick={() => decide("APPROVED")}
                  className="flex h-11 items-center gap-1.5 rounded-full bg-success px-5 text-sm font-medium text-white shadow-[0_8px_20px_-8px_var(--success)] disabled:opacity-60"
                >
                  {busy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} Onayla
                </motion.button>
              </>
            )}
            {canPay && (
              <motion.button
                whileTap={{ scale: 0.96 }}
                type="button"
                disabled={busy}
                onClick={async () => {
                  if (await run(onPaid)) playStamp();
                }}
                className="flex h-11 items-center gap-1.5 rounded-full border border-success/50 px-4 text-sm font-medium text-success transition-colors hover:bg-success/10 disabled:opacity-60"
              >
                <Banknote className="size-4" /> Ödendi
              </motion.button>
            )}
          </div>
        )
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
  onAddCategory,
  onDone,
}: {
  open: SheetOpen;
  usableCards: CompanyCard[];
  allCards: CompanyCard[];
  categories: Category[];
  today: string;
  closedMonths: string[];
  isOwner: boolean;
  onSave: (input: Record<string, unknown>, isNew: boolean) => Promise<boolean>;
  onAddCategory: (label: string, emoji: string) => Promise<string | null>;
  /** Kaydedince (ya da düzenlemeden vazgeçince): yenide pencere kapanır, düzenlemede fişe dönülür */
  onDone: () => void;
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
      if (ok) onDone();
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
        <div className="-mx-5 flex gap-2.5 overflow-x-auto px-5 py-1.5">
          {cardChoices.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => set({ cardId: c.id })}
              aria-pressed={d.cardId === c.id}
              className={cn(
                "relative flex h-14 w-36 shrink-0 flex-col justify-between rounded-lg p-2 text-left text-plastic-ink transition-[opacity,box-shadow]",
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
        {/* Tutar: formun yıldızı. Boşken sakin, yazınca ₺ koyulaşır; odakta kırmızı çerçeve yok (hata gibi duruyordu) */}
        <label className="group flex min-h-[5.5rem] min-w-0 flex-1 cursor-text flex-col justify-center rounded-2xl border border-input bg-card/70 px-4 py-2.5 transition-[border-color,box-shadow] focus-within:border-foreground/25 focus-within:shadow-[0_0_0_4px_color-mix(in_srgb,var(--foreground)_6%,transparent)]">
          <span className="text-xs font-medium text-muted-foreground">Tutar</span>
          <span className="mt-0.5 flex items-baseline gap-2">
            <span
              className={cn(
                "font-display text-[1.65rem] leading-none font-medium transition-colors",
                d.amount ? "text-primary" : "text-muted-foreground/45",
              )}
            >
              ₺
            </span>
            <input
              ref={amountRef}
              value={d.amount}
              onChange={(e) => typeAmount(e, (amount) => set({ amount }))}
              onBlur={() => amount && set({ amount: amountInput(amount) })}
              inputMode="decimal"
              autoComplete="off"
              placeholder="0,00"
              aria-label="Tutar"
              className="h-11 w-full min-w-0 bg-transparent font-display text-[2.35rem] leading-none font-semibold tracking-tight tabular-nums outline-none placeholder:font-medium placeholder:text-muted-foreground/30"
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

      <div className="grid gap-3 sm:grid-cols-[1fr_13.5rem]">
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

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="flex items-center gap-3">
        <p className="min-w-0 flex-1 text-xs leading-snug text-muted-foreground">
          {d.kind === "POCKET" && !edit
            ? "Onaya gider; onaylanınca “Ödenecekler”e düşer."
            : !hasReceipt
              ? "Fişsiz de olur; ay sonu zarfında “fiş eksik” görünür."
              : null}
        </p>
        {edit && (
          <button
            type="button"
            onClick={onDone}
            className="h-11 shrink-0 rounded-full px-4 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            Vazgeç
          </button>
        )}
        <motion.button
          whileTap={{ scale: 0.97 }}
          type="submit"
          disabled={!valid || saving || preparing}
          className="flex h-11 shrink-0 items-center gap-2 rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground shadow-[0_8px_20px_-8px_var(--primary)] disabled:opacity-50 disabled:shadow-none"
        >
          {saving && <Loader2 className="size-4 animate-spin" />}
          {edit ? "Kaydet" : d.kind === "POCKET" ? "Onaya gönder" : "Kaydet"}
        </motion.button>
      </div>
    </form>
  );
}
