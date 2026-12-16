"use client";

import { motion } from "motion/react";
import { Camera, ChevronLeft, ChevronRight, CreditCard, Download, Lock, Pencil, Plus, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Select } from "@/components/ui/select";
import { Sheet } from "@/components/ui/sheet";
import { useIsDesktop } from "@/hooks/use-media";
import { cn } from "@/lib/utils";
import type { ExpensesData } from "@/server/repo";
import { audit } from "@/stores/audit";
import { useWorkspace } from "@/stores/workspace";
import {
  closeMonth,
  createCategory,
  decideExpense,
  deleteExpense,
  markPaid,
  reopenMonth,
  saveCard,
  saveExpense,
} from "../actions";
import { canDecide, canEditExpense, canUseCard } from "../rules";
import { initSound, playPrint } from "../sound";
import { counts, formatTRY, isClosed, monthLabel, monthOf, shiftMonth, type ExpenseView } from "../types";
import { cardTone, HideMoney, LimitBar, Money } from "./bits";
import { CardEditor } from "./card-editor";
import { Envelope } from "./envelope";
import { ExpenseSheet, type SheetOpen } from "./expense-sheet";
import { Payables } from "./payables";
import { ReceiptStrip } from "./receipt-strip";
import { Wallet } from "./wallet";

/**
 * Harcamalar: deri cüzdandaki şirket kartları, masaya saçılmış termal fişler (harcamalar),
 * fiş yazıcılı ay sonu zarfı ve cepten masrafların "Ödenecekler" sırası.
 * Veri sunucuda kişinin yetkisine göre süzülmüş gelir; burada yalnızca görünüm süzgeçleri var.
 */
export function ExpensesView({
  data,
  initialCard,
  initialExpense,
}: {
  data: ExpensesData;
  initialCard?: string;
  initialExpense?: string;
}) {
  const router = useRouter();
  const toast = useWorkspace((s) => s.toast);
  const desktop = useIsDesktop();
  const v = data.viewer;
  const isOwner = v.role === "OWNER";
  const ro = data.viewOnly;

  // Sunucudan gelen; eylemlerden sonra yerelde hemen güncellenir, ardından sayfa tazelenir
  const [base, setBase] = useState(data);
  const [expenses, setExpenses] = useState(data.expenses);
  const [queue, setQueue] = useState(data.queue);
  const [categories, setCategories] = useState(data.categories);
  if (base !== data) {
    setBase(data);
    setExpenses(data.expenses);
    setQueue(data.queue);
    setCategories(data.categories);
  }

  const [hidden, setHidden] = useState(false);
  const [card, setCard] = useState<string | null>(
    initialCard && data.cards.some((c) => c.id === initialCard) ? initialCard : null,
  );
  const [person, setPerson] = useState("");
  const [cat, setCat] = useState("");
  const [q, setQ] = useState("");
  const [missingOnly, setMissingOnly] = useState(false);
  const editable = (e: ExpenseView) =>
    !ro && canEditExpense({ ...e, receiptId: undefined }, v, data.closedMonths.includes(monthOf(e.date)));
  // Bildirimden gelinen harcama açık başlar (sayfa ?masraf= değişince yeniden kurulur)
  const [sheet, setSheet] = useState<SheetOpen | null>(() => {
    const e = initialExpense
      ? (data.expenses.find((x) => x.id === initialExpense) ?? data.queue.find((x) => x.id === initialExpense))
      : undefined;
    return e ? { mode: "edit", expense: e, editable: editable(e) } : null;
  });
  const [cardEdit, setCardEdit] = useState<{ card: CompanyCardOrNull } | null>(null);
  const [lightbox, setLightbox] = useState<ExpenseView | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);

  useEffect(() => initSound(v.id), [v.id]);

  const closed = isClosed(data.close);
  const thisMonth = monthOf(data.today);
  const people = data.people;
  const ctxPeople = people.map((p) => ({ ...p, role: (p.id === v.id ? v.role : "EMPLOYEE") as typeof v.role }));
  const usable = data.cards.filter((c) => canUseCard(c, v));
  const catOf = (id: string) => categories.find((c) => c.id === id);
  const cardOf = (id?: string) => data.cards.find((c) => c.id === id);
  const selected = card ? cardOf(card) : undefined;

  const list = useMemo(() => {
    const needle = q.trim().toLocaleLowerCase("tr");
    return expenses.filter(
      (e) =>
        (!card || e.cardId === card) &&
        (!person || e.userId === person) &&
        (!cat || e.category === cat) &&
        (!missingOnly || !e.receipt) &&
        (!needle ||
          [
            e.merchant,
            e.note ?? "",
            catOf(e.category)?.label ?? "",
            data.names[e.userId] ?? "",
            cardOf(e.cardId)?.name ?? "",
          ]
            .join(" ")
            .toLocaleLowerCase("tr")
            .includes(needle)),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expenses, card, person, cat, missingOnly, q, categories]);

  const openExpense = (e: ExpenseView) => setSheet({ mode: "edit", expense: e, editable: editable(e) });
  /** Açık fişe karar verilince fiş yerinde kalır, damgası yenisiyle değişir */
  const refreshSheet = (n: ExpenseView) =>
    setSheet((s) => (s?.mode === "edit" && s.expense.id === n.id ? { ...s, expense: n, editable: editable(n) } : s));
  const decidable = (e: ExpenseView) => canDecide(e, v, ctxPeople);

  const goMonth = (m: string) => router.push(`/harcamalar?ay=${m}`);
  const qs = (extra: Record<string, string | undefined>) => {
    const p = new URLSearchParams({ ay: data.month });
    for (const [k, val] of Object.entries(extra)) if (val) p.set(k, val);
    return p.toString();
  };
  const pdfHref = `/api/harcamalar/zarf?${qs({})}`;
  const csvHref = `/api/harcamalar/csv?${qs({})}`;

  const fail = (error: string) => {
    toast(error, "info");
    return false;
  };

  /* ─── Eylemler ─── */
  const onSave = async (input: Record<string, unknown>, isNew: boolean) => {
    const r = await saveExpense(input).catch(() => null);
    if (!r) return fail("Bağlantı koptu, tekrar dene");
    if (!r.ok) return fail(r.error);
    const e = r.expense;
    if (monthOf(e.date) === data.month)
      setExpenses((l) => [e, ...l.filter((x) => x.id !== e.id)].sort((a, b) => b.date.localeCompare(a.date)));
    else setExpenses((l) => l.filter((x) => x.id !== e.id));
    if (e.kind === "POCKET")
      setQueue((l) => [...l.filter((x) => x.id !== e.id), ...(e.status === "SUBMITTED" ? [e] : [])]);
    audit(isNew ? "expense.create" : "expense.update", { type: "expense", id: e.id, name: e.merchant }, [
      formatTRY(e.amount),
    ]);
    if (isNew) {
      setFresh(e.id);
      playPrint(0.8);
    } else refreshSheet(e);
    toast(isNew ? (e.kind === "POCKET" ? "Masraf onaya gönderildi" : "Harcama eklendi") : "Kaydedildi", "success");
    if (monthOf(e.date) !== data.month) toast(`${monthLabel(monthOf(e.date))} ayına eklendi`, "info");
    router.refresh();
    return true;
  };

  const onDelete = async (e: ExpenseView) => {
    const r = await deleteExpense(e.id).catch(() => null);
    if (!r) return fail("Bağlantı koptu, tekrar dene");
    if (!r.ok) return fail(r.error);
    setExpenses((l) => l.filter((x) => x.id !== e.id));
    setQueue((l) => l.filter((x) => x.id !== e.id));
    audit("expense.delete", { type: "expense", id: e.id, name: e.merchant }, [formatTRY(e.amount)]);
    toast("Harcama silindi", "info");
    router.refresh();
    return true;
  };

  const onDecide = async (e: ExpenseView, decision: "APPROVED" | "REJECTED", note?: string) => {
    const r = await decideExpense({ id: e.id, decision, note }).catch(() => null);
    if (!r) return fail("Bağlantı koptu, tekrar dene");
    if (!r.ok) return fail(r.error);
    const n = r.expense;
    setQueue((l) => (decision === "APPROVED" ? l.map((x) => (x.id === n.id ? n : x)) : l.filter((x) => x.id !== n.id)));
    setExpenses((l) => l.map((x) => (x.id === n.id ? n : x)));
    refreshSheet(n);
    audit(
      decision === "APPROVED" ? "expense.approve" : "expense.reject",
      { type: "expense", id: n.id, name: n.merchant },
      [`${data.names[n.userId] ?? ""} · ${formatTRY(n.amount)}`, ...(note ? [`Not: ${note}`] : [])],
    );
    toast(
      decision === "APPROVED" ? "Masraf onaylandı" : `${(data.names[n.userId] ?? "").split(" ")[0]} için geri çevrildi`,
      decision === "APPROVED" ? "success" : "info",
    );
    router.refresh();
    return true;
  };

  const onPaid = async (e: ExpenseView) => {
    const r = await markPaid(e.id).catch(() => null);
    if (!r) return fail("Bağlantı koptu, tekrar dene");
    if (!r.ok) return fail(r.error);
    setQueue((l) => l.filter((x) => x.id !== e.id));
    setExpenses((l) => l.map((x) => (x.id === e.id ? r.expense : x)));
    refreshSheet(r.expense);
    audit("expense.paid", { type: "expense", id: e.id, name: e.merchant }, [
      `${data.names[e.userId] ?? ""} · ${formatTRY(e.amount)}`,
    ]);
    toast("Ödendi olarak işaretlendi 💸", "success");
    router.refresh();
    return true;
  };

  const onClose = async () => {
    const r = await closeMonth(data.month).catch(() => null);
    if (!r) return fail("Bağlantı koptu, tekrar dene");
    if (!r.ok) return fail(r.error);
    audit("expense.monthClose", { type: "expense", id: data.month, name: monthLabel(data.month) }, []);
    setTimeout(() => {
      toast(`${monthLabel(data.month)} mühürlendi, zarf iniyor`, "success");
      router.refresh();
    }, 2400);
    return true;
  };

  const onReopen = async () => {
    const r = await reopenMonth(data.month).catch(() => null);
    if (!r) return void fail("Bağlantı koptu, tekrar dene");
    if (!r.ok) return void fail(r.error);
    audit("expense.monthReopen", { type: "expense", id: data.month, name: monthLabel(data.month) }, []);
    toast(`${monthLabel(data.month)} yeniden açıldı`, "info");
    router.refresh();
  };

  const onSaveCard = async (input: Record<string, unknown>) => {
    const r = await saveCard(input).catch(() => null);
    if (!r) return fail("Bağlantı koptu, tekrar dene");
    if (!r.ok) return fail(r.error);
    audit(
      input.id ? "card.update" : "card.create",
      { type: "card", id: r.card.id, name: `${r.card.name} •••• ${r.card.last4}` },
      [
        `Taşıyan: ${data.names[r.card.holderId] ?? ""}`,
        r.card.monthlyLimit ? `Limit: ${formatTRY(r.card.monthlyLimit)}` : "Limitsiz",
      ],
    );
    toast(input.id ? "Kart güncellendi" : "Kart cüzdana eklendi", "success");
    router.refresh();
    return true;
  };

  const onAddCategory = async (label: string, emoji: string) => {
    const r = await createCategory({ label, emoji }).catch(() => null);
    if (!r) return (fail("Bağlantı koptu, tekrar dene"), null);
    if (!r.ok) return (fail(r.error), null);
    setCategories(r.categories);
    audit("settings.update", { type: "settings", id: "expense-categories", name: "Harcama kategorileri" }, [
      `Eklendi: ${emoji} ${label}`,
    ]);
    return r.id;
  };

  /* ─── Parçalar ─── */
  // Karar verebildiğim, onay bekleyen masraflar: başlıktan Ödenecekler'e kestirme
  const waitingMe = ro ? 0 : queue.filter((e) => e.status === "SUBMITTED" && decidable(e)).length;
  const header = (
    <motion.header
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col gap-4 pt-2 lg:flex-row lg:items-end lg:justify-between lg:pt-0"
    >
      <div>
        <h1 className="font-display text-[2rem] leading-tight font-semibold tracking-tight lg:text-[2.75rem]">
          Harcamalar
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {(() => {
            const counted = expenses.filter(
              (e) => e.status === "RECORDED" || e.status === "APPROVED" || e.status === "PAID",
            );
            const missing = counted.filter((e) => !e.receipt).length;
            return (
              <>
                {monthLabel(data.month)}:{" "}
                <Money
                  kurus={counted.reduce((s, e) => s + e.amount, 0)}
                  round
                  className="font-medium text-foreground"
                />
                {missing > 0 && (
                  <>
                    {" "}
                    · <span className="text-destructive">{missing} fiş eksik</span>
                  </>
                )}
                {waitingMe > 0 && (
                  <>
                    {" "}
                    ·{" "}
                    <button
                      type="button"
                      onClick={() =>
                        document
                          .getElementById("odenecek-baslik")
                          ?.scrollIntoView({ behavior: "smooth", block: "start" })
                      }
                      className="font-medium text-primary underline-offset-4 hover:underline"
                    >
                      {waitingMe} onay bekliyor
                    </button>
                  </>
                )}
                {closed && <> · mühürlendi</>}
              </>
            );
          })()}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <div className="flex h-11 items-center rounded-full border border-border bg-card">
          <button
            type="button"
            onClick={() => goMonth(shiftMonth(data.month, -1))}
            aria-label="Önceki ay"
            className="grid size-11 place-items-center rounded-full text-muted-foreground hover:text-foreground"
          >
            <ChevronLeft className="size-4" />
          </button>
          <span className="flex min-w-[8.5rem] items-center justify-center gap-1.5 text-sm font-medium tabular-nums">
            {closed && <Lock className="size-3.5 text-primary" aria-label="Kapalı ay" />}
            {monthLabel(data.month)}
          </span>
          <button
            type="button"
            onClick={() => goMonth(shiftMonth(data.month, 1))}
            disabled={data.month >= thisMonth}
            aria-label="Sonraki ay"
            className="grid size-11 place-items-center rounded-full text-muted-foreground hover:text-foreground disabled:opacity-30"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
        {!ro && (
          <motion.button
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={() =>
              setSheet({
                mode: "new",
                cardId: card && usable.some((c) => c.id === card) ? card : undefined,
                kind: card && usable.some((c) => c.id === card) ? "CARD" : undefined,
              })
            }
            className="flex h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground shadow-[0_8px_20px_-8px_var(--primary)]"
          >
            <Plus className="size-4" />
            <span className="hidden sm:inline">Harcama</span>
            <Camera className="size-4 sm:hidden" />
          </motion.button>
        )}
      </div>
    </motion.header>
  );

  const walletBlock = (data.cards.length > 0 || (isOwner && !ro)) && (
    <section aria-label="Şirket kartları" className="@container">
      <div className="grid items-start gap-8 @2xl:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
        <Wallet
          cards={data.cards}
          spent={data.cardSpent}
          names={data.names}
          selected={card}
          onSelect={setCard}
          hidden={hidden}
          onToggleHidden={() => setHidden((h) => !h)}
          onAddCard={isOwner && !ro ? () => setCardEdit({ card: null }) : undefined}
        />
        {selected ? (
          <motion.div
            key={selected.id}
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            className="min-w-0 space-y-4 @2xl:pt-2"
          >
            <div>
              <p className="font-mono text-[11px] tracking-[0.2em] text-muted-foreground uppercase">
                {data.names[selected.holderId]}
              </p>
              <h2 className="font-display text-2xl font-semibold tracking-tight">
                {selected.name}{" "}
                <span className="font-mono text-base font-normal text-muted-foreground">•••• {selected.last4}</span>
              </h2>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{monthLabel(data.month)} harcaması</p>
              <Money kurus={data.cardSpent[selected.id] ?? 0} className="font-display text-3xl font-semibold" />
            </div>
            <LimitBar spent={data.cardSpent[selected.id] ?? 0} limit={selected.monthlyLimit} />
            {(() => {
              const last = expenses.filter((e) => e.cardId === selected.id).slice(0, 3);
              return last.length ? (
                <ul className="divide-y divide-border/70 text-sm">
                  {last.map((e) => (
                    <li key={e.id}>
                      <button
                        type="button"
                        onClick={() => openExpense(e)}
                        className="flex w-full items-baseline gap-3 py-2 text-left hover:text-primary"
                      >
                        <span className="w-12 shrink-0 font-mono text-xs text-muted-foreground">
                          {e.date.slice(8)}.{e.date.slice(5, 7)}
                        </span>
                        <span className="min-w-0 flex-1 truncate">{e.merchant}</span>
                        {!e.receipt && <Camera className="size-3.5 shrink-0 text-destructive" aria-label="Fiş eksik" />}
                        <Money kurus={e.amount} className="shrink-0 font-medium" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">Bu ay bu kartla harcama yok.</p>
              );
            })()}
            <div className="flex flex-wrap gap-2">
              {!ro && canUseCard(selected, v) && !closed && (
                <button
                  type="button"
                  onClick={() => setSheet({ mode: "new", kind: "CARD", cardId: selected.id })}
                  className="flex h-9 items-center gap-1.5 rounded-full bg-foreground px-3.5 text-sm font-medium text-background"
                >
                  <Plus className="size-3.5" /> Bu kartla ekle
                </button>
              )}
              <a
                href={`/api/harcamalar/zarf?${qs({ kart: selected.id })}`}
                download
                className="flex h-9 items-center gap-1.5 rounded-full border border-border px-3.5 text-sm text-muted-foreground hover:text-foreground"
              >
                <Download className="size-3.5" /> Kartın zarfı
              </a>
              {isOwner && !ro && (
                <button
                  type="button"
                  onClick={() => setCardEdit({ card: selected })}
                  className="flex h-9 items-center gap-1.5 rounded-full border border-border px-3.5 text-sm text-muted-foreground hover:text-foreground"
                >
                  <Pencil className="size-3.5" /> Düzenle
                </button>
              )}
              <button
                type="button"
                onClick={() => setCard(null)}
                className="h-9 rounded-full px-3 text-sm text-muted-foreground hover:bg-muted"
              >
                Cebe koy
              </button>
            </div>
          </motion.div>
        ) : (
          data.cards.length > 0 && (
            <div className="hidden min-w-0 @2xl:block @2xl:pt-2">
              <h2 className="font-display text-xl font-semibold tracking-tight">Kartlar bu ay</h2>
              <ul className="mt-2 divide-y divide-border/70">
                {data.cards.map((c) => (
                  <li key={c.id}>
                    <button type="button" onClick={() => setCard(c.id)} className="block w-full py-3 text-left">
                      <span className="mb-1.5 flex items-baseline justify-between gap-3">
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="size-2.5 shrink-0 rounded-full" style={{ background: cardTone(c.color) }} />
                          <span className="truncate text-sm font-medium">{c.name}</span>
                          <span className="shrink-0 font-mono text-xs text-muted-foreground">•••• {c.last4}</span>
                        </span>
                        <span className="truncate text-xs text-muted-foreground">{data.names[c.holderId]}</span>
                      </span>
                      <LimitBar spent={data.cardSpent[c.id] ?? 0} limit={c.monthlyLimit} />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )
        )}
      </div>
    </section>
  );

  // Büyük tutar = zarfa giren (kartla + onaylanmış/ödenmiş); onay bekleyen ayrıca yazılır, geri çevrilen hiçbirine girmez
  const total = list.filter(counts).reduce((s, e) => s + e.amount, 0);
  const waitingSum = list.filter((e) => e.status === "SUBMITTED").reduce((s, e) => s + e.amount, 0);
  const listBlock = (
    <section aria-labelledby="fis-baslik" className="space-y-4">
      {/* Tek satır, boşluksuz: başlık + toplam, aradaki tüm yeri arama doldurur, süzgeçler eşit genişlikte.
          Sığmayınca süzgeçler alt satıra iner ve o satırı da kendileri doldurur (grow oranı aramada çok yüksek). */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5">
        <div className="mr-1 flex max-w-full min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 id="fis-baslik" className="font-display text-xl font-semibold tracking-tight">
            Fişler
          </h2>
          {/* Süzgece uyan fişlerin toplamı: sonuçla birlikte değişir. Sayılar dürüst: onaylı ayrı, bekleyen ayrı */}
          <p className="flex flex-wrap items-baseline gap-x-1.5" aria-live="polite">
            <Money kurus={total} round className="font-display text-xl leading-none font-semibold tracking-tight" />
            <span className="text-sm text-muted-foreground">onaylı</span>
            {waitingSum > 0 && (
              <span className="text-sm text-muted-foreground">
                · <Money kurus={waitingSum} round className="font-medium text-foreground" /> bekliyor
              </span>
            )}
            <span className="text-sm text-muted-foreground">· {list.length} fiş</span>
          </p>
        </div>
        <label className="relative flex h-11 min-w-[15rem] grow-[100] basis-60 items-center">
          <Search className="pointer-events-none absolute left-3.5 size-4 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Nereden, not, kişi…"
            aria-label="Harcamalarda ara"
            className="h-11 w-full rounded-full border border-border bg-card pr-9 pl-10 text-sm outline-none focus:ring-2 focus:ring-ring/40"
          />
          {q && (
            <button
              type="button"
              aria-label="Aramayı temizle"
              onClick={() => setQ("")}
              className="absolute right-2 grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-muted"
            >
              <X className="size-4" />
            </button>
          )}
        </label>
        <div className="flex grow flex-wrap items-center gap-2">
          {people.length > 1 && (
            <Select
              value={person}
              onChange={setPerson}
              label="Kişi"
              className="min-w-40 flex-1 basis-40"
              options={[{ value: "", label: "Herkes" }, ...people.map((p) => ({ value: p.id, label: p.name }))]}
            />
          )}
          <Select
            value={cat}
            onChange={setCat}
            label="Kategori"
            className="min-w-40 flex-1 basis-40"
            options={[
              { value: "", label: "Tüm kategoriler" },
              ...categories.map((c) => ({ value: c.id, label: `${c.emoji} ${c.label}` })),
            ]}
          />
          <button
            type="button"
            onClick={() => setMissingOnly((m) => !m)}
            aria-pressed={missingOnly}
            className={cn(
              "flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-full border px-4 text-sm transition-colors max-sm:grow",
              missingOnly
                ? "border-destructive/60 bg-destructive/10 text-destructive"
                : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            <Camera className="size-3.5" /> Fiş eksik
          </button>
          {selected && (
            <button
              type="button"
              onClick={() => setCard(null)}
              className="flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-foreground px-4 text-sm text-background"
            >
              <CreditCard className="size-3.5" /> {selected.name} <X className="size-3.5" />
            </button>
          )}
        </div>
      </div>
      {list.length ? (
        <ul className="grid grid-cols-1 gap-x-5 gap-y-6 pt-2 sm:grid-cols-2 2xl:grid-cols-3">
          {list.map((e) => (
            <ReceiptStrip
              key={e.id}
              e={e}
              card={cardOf(e.cardId)}
              category={catOf(e.category)}
              person={e.userId !== v.id ? data.names[e.userId] : undefined}
              fresh={e.id === fresh}
              onOpen={() => openExpense(e)}
              onReceipt={() => setLightbox(e)}
            />
          ))}
        </ul>
      ) : (
        <p className="py-10 text-center text-sm text-muted-foreground">
          {expenses.length ? "Bu süzgeçle eşleşen fiş yok." : `${monthLabel(data.month)} için henüz harcama yok.`}
        </p>
      )}
    </section>
  );

  const payables = (queue.length > 0 || v.role !== "EMPLOYEE") && (
    <Payables
      items={queue}
      viewerId={v.id}
      names={data.names}
      categories={categories}
      canDecide={decidable}
      readOnly={ro}
      onDecide={onDecide}
      onPaid={onPaid}
      onOpen={openExpense}
      onReceipt={(e) => setLightbox(e)}
    />
  );

  const envelope = (
    <Envelope
      month={data.month}
      expenses={expenses}
      cards={data.cards}
      categories={categories}
      names={data.names}
      close={data.close}
      canClose={isOwner && !ro}
      canReopen={isOwner && !ro}
      pdfHref={pdfHref}
      csvHref={csvHref}
      onClose={onClose}
      onReopen={onReopen}
    />
  );

  return (
    <HideMoney.Provider value={hidden}>
      <div className="space-y-8">
        {header}
        {desktop ? (
          <div className="grid grid-cols-[minmax(0,1fr)_21rem] gap-10 xl:grid-cols-[minmax(0,1fr)_23rem]">
            <div className="min-w-0 space-y-10">
              {walletBlock}
              {listBlock}
            </div>
            <aside className="space-y-12">
              {envelope}
              {payables}
            </aside>
          </div>
        ) : (
          <div className="space-y-10">
            {walletBlock}
            {payables}
            {listBlock}
            {envelope}
          </div>
        )}
      </div>

      <ExpenseSheet
        open={sheet}
        onClose={() => setSheet(null)}
        usableCards={usable}
        allCards={data.cards}
        categories={categories}
        names={data.names}
        today={data.today}
        closedMonths={data.closedMonths}
        isOwner={isOwner}
        readOnly={ro}
        canDecide={decidable}
        onSave={onSave}
        onDelete={onDelete}
        onDecide={onDecide}
        onPaid={onPaid}
        onAddCategory={onAddCategory}
      />
      <CardEditor
        open={!!cardEdit}
        card={cardEdit?.card ?? null}
        people={people}
        names={data.names}
        onClose={() => setCardEdit(null)}
        onSave={onSaveCard}
      />
      <Sheet open={!!lightbox} onClose={() => setLightbox(null)} title={lightbox ? `${lightbox.merchant} · fiş` : ""}>
        {lightbox && (
          <div className="px-5 pb-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/harcamalar/fis/${lightbox.id}`}
              alt={`${lightbox.merchant} fişi`}
              className="mx-auto max-h-[70dvh] rounded-lg border border-border"
            />
          </div>
        )}
      </Sheet>
    </HideMoney.Provider>
  );
}

type CompanyCardOrNull = ExpensesData["cards"][number] | null;
