"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSession, viewOnlyBlock } from "@/server/auth/session";
import { getModules } from "@/server/modules";
import {
  approversOf,
  canCloseMonth,
  canDecide,
  canEditExpense,
  canManageCards,
  canSeeExpense,
  canUseCard,
} from "./rules";
import {
  activePeople,
  addCategory,
  checkLimit,
  findCard,
  findExpense,
  getMonth,
  getReceipt,
  listCards,
  listCategories,
  listExpenses,
  monthIsClosed,
  notify,
  receiptInUse,
  removeExpense,
  removeReceipt,
  toView,
  upsertCard,
  upsertExpense,
  writeMonth,
} from "./server";
import {
  CARD_COLORS,
  formatTRY,
  isClosed,
  isDay,
  isMonth,
  LAST4,
  localYmd,
  monthLabel,
  monthOf,
  type Category,
  type CompanyCard,
  type Expense,
  type ExpenseView,
  type MonthClose,
} from "./types";

/*
 * Harcamalar eylemleri. Yetki HER ZAMAN burada, sunucuda denetlenir; arayüzde gizlemek yalnızca kolaylıktır.
 * Kapanan ayda hiçbir şey değişmez (yalnızca onaylanmış cepten masrafın "ödendi" işareti: ödeme ay bittikten
 * sonra yapılır). Bakış modunda hiçbir eylem çalışmaz.
 */

type Fail = { ok: false; error: string };
const fail = (error: string): Fail => ({ ok: false, error });

async function actor() {
  const block = await viewOnlyBlock();
  if (block) return { error: block } as const;
  if (!(await getModules()).harcamalar) return { error: "Harcamalar modülü kapalı" } as const;
  const s = (await getSession())!;
  return { user: s.user } as const;
}

const first = (name: string) => name.split(" ")[0];
const href = (e: Pick<Expense, "id" | "date">) => `/harcamalar?ay=${monthOf(e.date)}&masraf=${e.id}`;
const refresh = () => revalidatePath("/harcamalar");

/* ─── Harcama kaydet ────────────────────────────────────── */

const expenseSchema = z.object({
  id: z.string().max(64).optional(),
  kind: z.enum(["CARD", "POCKET"]),
  cardId: z.string().max(36).optional(),
  amount: z
    .number()
    .int("Tutar kuruş olarak tam sayı olmalı")
    .min(1, "Tutarı yaz")
    .max(1_000_000_000, "Tutar çok büyük"),
  date: z.string().refine(isDay, "Geçersiz tarih"),
  merchant: z.string().trim().min(1, "Nereden alındığını yaz").max(120),
  category: z.string().max(32),
  note: z.string().trim().max(1000).optional(),
  /** undefined: değişmez · null: fişi kaldır · string: yeni yüklenen fiş */
  receiptId: z.string().max(36).nullable().optional(),
});

export async function saveExpense(input: unknown): Promise<{ ok: true; expense: ExpenseView } | Fail> {
  const a = await actor();
  if ("error" in a) return fail(a.error!);
  const me = a.user;
  const parsed = expenseSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Geçersiz kayıt");
  const v = parsed.data;

  const today = localYmd(new Date());
  if (v.date > today) return fail("İleri tarihli harcama girilemez");
  if (v.date < "2000-01-01") return fail("Geçersiz tarih");
  if (await monthIsClosed(monthOf(v.date)))
    return fail(`${monthLabel(monthOf(v.date))} kapandı; değişiklik için patronun ayı yeniden açması gerekir`);
  if (!(await listCategories()).some((c) => c.id === v.category)) return fail("Kategori bulunamadı");

  const [people, cards] = await Promise.all([activePeople(), listCards()]);
  const prev = v.id ? await findExpense(v.id) : null;
  if (v.id && !prev) return fail("Harcama bulunamadı");
  if (prev) {
    if (!canSeeExpense(prev, me, cards, people)) return fail("Harcama bulunamadı");
    if (prev.kind !== v.kind) return fail("Harcamanın türü değiştirilemez");
    if (!canEditExpense(prev, me, await monthIsClosed(monthOf(prev.date)))) return fail("Bu harcamayı değiştiremezsin");
  }

  let userId = prev?.userId ?? me.id;
  let cardId: string | undefined;
  if (v.kind === "CARD") {
    const card = v.cardId ? cards.find((c) => c.id === v.cardId) : undefined;
    if (!card) return fail("Kart seç");
    if (card.id !== prev?.cardId && !canUseCard(card, me)) return fail("Bu kartla harcama giremezsin");
    cardId = card.id;
    userId = card.holderId;
  }

  // Fiş: yalnızca bu kişinin yüklediği ve başka kayda bağlanmamış fiş bağlanabilir
  let receiptId = prev?.receiptId;
  if (v.receiptId === null) receiptId = undefined;
  else if (v.receiptId && v.receiptId !== prev?.receiptId) {
    const r = await getReceipt(v.receiptId);
    if (!r || r.createdById !== me.id || (await receiptInUse(v.receiptId, prev?.id)))
      return fail("Fiş bulunamadı, yeniden yükle");
    receiptId = v.receiptId;
  }

  const now = new Date().toISOString();
  // Geri çevrilen masrafı sahibi düzeltirse yeniden onaya gider
  const resubmit = v.kind === "POCKET" && prev?.status === "REJECTED" && prev.userId === me.id;
  const status = v.kind === "CARD" ? "RECORDED" : !prev || resubmit ? "SUBMITTED" : prev.status;
  const e: Expense = {
    ...(prev ?? { id: randomUUID(), createdById: me.id, createdAt: now }),
    kind: v.kind,
    cardId,
    userId,
    amount: v.amount,
    date: v.date,
    merchant: v.merchant,
    category: v.category,
    note: v.note || undefined,
    receiptId,
    status,
    ...(resubmit ? { decidedById: undefined, decidedAt: undefined, decisionNote: undefined } : {}),
    updatedAt: now,
  } as Expense;
  await upsertExpense(e);
  if (prev?.receiptId && prev.receiptId !== receiptId) await removeReceipt(prev.receiptId);

  if (e.kind === "POCKET" && (!prev || resubmit)) {
    await notify(approversOf(e.userId, people), {
      title: `${first(me.name)} masraf gönderdi`,
      body: `${e.merchant} · ${formatTRY(e.amount)}${receiptId ? "" : " (fiş yok)"}`,
      href: href(e),
    });
  }
  if (e.kind === "CARD" && e.cardId) await checkLimit(e.cardId, monthOf(e.date), people);
  refresh();
  return { ok: true, expense: toView(e) };
}

export async function deleteExpense(id: string): Promise<{ ok: true } | Fail> {
  const a = await actor();
  if ("error" in a) return fail(a.error!);
  if (typeof id !== "string" || id.length > 64) return fail("Geçersiz istek");
  const [e, people, cards] = await Promise.all([findExpense(id), activePeople(), listCards()]);
  if (!e || !canSeeExpense(e, a.user, cards, people)) return fail("Harcama bulunamadı");
  if (await monthIsClosed(monthOf(e.date))) return fail(`${monthLabel(monthOf(e.date))} kapandı`);
  if (!canEditExpense(e, a.user, false)) return fail("Bu harcamayı silemezsin");
  await removeExpense(id);
  if (e.receiptId) await removeReceipt(e.receiptId);
  refresh();
  return { ok: true };
}

/* ─── Onay / ödeme ──────────────────────────────────────── */

const decisionSchema = z.object({
  id: z.string().max(64),
  decision: z.enum(["APPROVED", "REJECTED"]),
  note: z.string().trim().max(300).optional(),
});

export async function decideExpense(input: unknown): Promise<{ ok: true; expense: ExpenseView } | Fail> {
  const a = await actor();
  if ("error" in a) return fail(a.error!);
  const parsed = decisionSchema.safeParse(input);
  if (!parsed.success) return fail("Geçersiz istek");
  const v = parsed.data;
  const [e, people] = await Promise.all([findExpense(v.id), activePeople()]);
  if (!e || !canDecide(e, a.user, people)) return fail("Bu masrafa karar veremezsin");
  if (e.status !== "SUBMITTED") return fail("Bu masrafa zaten karar verilmiş");
  if (await monthIsClosed(monthOf(e.date))) return fail(`${monthLabel(monthOf(e.date))} kapandı`);
  if (v.decision === "REJECTED" && !v.note) return fail("Geri çevirirken kısa bir not yaz");
  const now = new Date().toISOString();
  const next: Expense = {
    ...e,
    status: v.decision,
    decidedById: a.user.id,
    decidedAt: now,
    decisionNote: v.note || undefined,
    updatedAt: now,
  };
  await upsertExpense(next);
  await notify([e.userId], {
    title: v.decision === "APPROVED" ? "Masrafın onaylandı" : "Masrafın geri çevrildi",
    body:
      v.decision === "APPROVED"
        ? `${e.merchant} · ${formatTRY(e.amount)}. Ödeme sırasına girdi.`
        : `${e.merchant} · ${formatTRY(e.amount)}. ${first(a.user.name)}: “${v.note}”`,
    href: href(e),
  });
  refresh();
  return { ok: true, expense: toView(next) };
}

export async function markPaid(id: string): Promise<{ ok: true; expense: ExpenseView } | Fail> {
  const a = await actor();
  if ("error" in a) return fail(a.error!);
  if (typeof id !== "string" || id.length > 64) return fail("Geçersiz istek");
  const [e, people] = await Promise.all([findExpense(id), activePeople()]);
  if (!e || !canDecide(e, a.user, people)) return fail("Bu masrafı ödendi yapamazsın");
  if (e.status !== "APPROVED") return fail("Önce onaylanmalı");
  const now = new Date().toISOString();
  const next: Expense = { ...e, status: "PAID", paidById: a.user.id, paidAt: now, updatedAt: now };
  await upsertExpense(next);
  await notify([e.userId], {
    title: "Masrafın ödendi 💸",
    body: `${e.merchant} · ${formatTRY(e.amount)} hesabına geçti.`,
    href: href(e),
  });
  refresh();
  return { ok: true, expense: toView(next) };
}

/* ─── Kartlar (yalnızca patron) ─────────────────────────── */

const cardSchema = z.object({
  id: z.string().max(36).optional(),
  name: z.string().trim().min(1, "Karta bir ad ver").max(60),
  // Tam kart numarası ASLA kabul edilmez: yalnızca 4 hane
  last4: z.string().regex(LAST4, "Yalnızca kartın son 4 hanesi"),
  color: z.enum(CARD_COLORS),
  holderId: z.string().max(36),
  monthlyLimit: z.number().int().min(100).max(1_000_000_000).nullable().optional(),
  active: z.boolean().optional(),
});

export async function saveCard(input: unknown): Promise<{ ok: true; card: CompanyCard } | Fail> {
  const a = await actor();
  if ("error" in a) return fail(a.error!);
  if (!canManageCards(a.user)) return fail("Kartları yalnızca patron ekler ve düzenler");
  const parsed = cardSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Geçersiz kart");
  const v = parsed.data;
  const holder = (await activePeople()).find((p) => p.id === v.holderId);
  if (!holder) return fail("Kartı taşıyacak kişiyi seç");
  const prev = v.id ? await findCard(v.id) : null;
  if (v.id && !prev) return fail("Kart bulunamadı");
  const now = new Date().toISOString();
  const card: CompanyCard = {
    id: prev?.id ?? randomUUID(),
    name: v.name,
    last4: v.last4,
    color: v.color,
    holderId: holder.id,
    branchId: holder.branchId,
    monthlyLimit: v.monthlyLimit ?? undefined,
    active: v.active ?? prev?.active ?? true,
    // Limit değişince uyarılar yeniden hesaplansın
    limitAlerts: prev && prev.monthlyLimit === (v.monthlyLimit ?? undefined) ? prev.limitAlerts : [],
    createdAt: prev?.createdAt ?? now,
    updatedAt: now,
  };
  await upsertCard(card);
  if (!prev || prev.holderId !== holder.id)
    await notify(
      [holder.id].filter((id) => id !== a.user.id),
      {
        title: "Sana bir şirket kartı verildi",
        body: `${card.name} · •••• ${card.last4}. Harcamaları Harcamalar'dan girebilirsin.`,
        href: "/harcamalar",
      },
    );
  refresh();
  return { ok: true, card };
}

const catSchema = z.object({
  label: z.string().trim().min(2, "Kategori adı kısa").max(24),
  emoji: z.string().trim().min(1).max(8),
});

export async function createCategory(input: unknown): Promise<{ ok: true; categories: Category[]; id: string } | Fail> {
  const a = await actor();
  if ("error" in a) return fail(a.error!);
  if (a.user.role !== "OWNER") return fail("Kategoriyi yalnızca patron ekler");
  const parsed = catSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Geçersiz kategori");
  const list = await listCategories();
  if (list.length >= 30) return fail("En fazla 30 kategori");
  const label = parsed.data.label;
  if (list.some((c) => c.label.toLocaleLowerCase("tr") === label.toLocaleLowerCase("tr")))
    return fail("Bu kategori zaten var");
  const id = `k-${randomUUID().slice(0, 8)}`;
  return { ok: true, categories: await addCategory({ id, label, emoji: parsed.data.emoji }, a.user.id), id };
}

/* ─── Ay sonu zarfı ─────────────────────────────────────── */

export async function closeMonth(month: string): Promise<{ ok: true; close: MonthClose } | Fail> {
  const a = await actor();
  if ("error" in a) return fail(a.error!);
  if (!canCloseMonth(a.user)) return fail("Ayı yalnızca patron kapatır");
  if (!isMonth(month) || month > monthOf(localYmd(new Date()))) return fail("Geçersiz ay");
  const prev = await getMonth(month);
  if (isClosed(prev)) return fail("Bu ay zaten kapalı");
  const waiting = (await listExpenses({ month })).filter((e) => e.status === "SUBMITTED").length;
  if (waiting) return fail(`Önce onay bekleyen ${waiting} masrafı karara bağla`);
  const close: MonthClose = { ...prev, month, closedAt: new Date().toISOString(), closedById: a.user.id };
  await writeMonth(close);
  refresh();
  return { ok: true, close };
}

export async function reopenMonth(month: string): Promise<{ ok: true; close: MonthClose } | Fail> {
  const a = await actor();
  if ("error" in a) return fail(a.error!);
  if (!canCloseMonth(a.user)) return fail("Ayı yalnızca patron yeniden açar");
  if (!isMonth(month)) return fail("Geçersiz ay");
  const prev = await getMonth(month);
  if (!prev || !isClosed(prev)) return fail("Bu ay zaten açık");
  const close: MonthClose = { ...prev, reopenedAt: new Date().toISOString(), reopenedById: a.user.id };
  await writeMonth(close);
  refresh();
  return { ok: true, close };
}
