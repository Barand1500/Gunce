import "server-only";
import { randomUUID } from "node:crypto";
import { isDemo } from "@/server/auth/auth";
import { demo } from "@/server/auth/demo";
import { db, hasDatabase } from "@/server/db";
import type { Role } from "@/server/types";
import { demoReceiptPng } from "./demo-receipt";
import { canSeeCard, canSeeExpense, canDecide, visiblePeople, type Actor, type Person } from "./rules";
import {
  BASE_CATEGORIES,
  cardSpent,
  formatTRY0,
  isClosed,
  localYmd,
  monthOf,
  shiftMonth,
  type CardColor,
  type Category,
  type CompanyCard,
  type Expense,
  type ExpenseKind,
  type ExpenseStatus,
  type ExpenseView,
  type MonthClose,
} from "./types";

/*
 * Harcamalar — sunucu tarafı.
 *
 * Veritabanı varsa company_card / expense / expense_receipt / expense_month tabloları; yoksa (demo modu)
 * bellek (globalThis; sunucu yeniden başlayınca örnek kayıtlara döner). Kim neyi görür burada, SUNUCUDA
 * süzülür: çalışanın tarayıcısına başkasının harcaması, kartı ya da fişi hiç gitmez.
 */

type Receipt = {
  id: string;
  mime: string;
  size: number;
  data?: Buffer;
  demoSeed?: number;
  createdById: string;
  createdAt: string;
};
type Store = {
  cards: CompanyCard[];
  expenses: Expense[];
  receipts: Map<string, Receipt>;
  months: MonthClose[];
  categories: Category[];
};

const g = globalThis as unknown as { __gunceExpenses?: Store };

/* ─── Kişiler ───────────────────────────────────────────── */

export async function activePeople(): Promise<Person[]> {
  if (isDemo) {
    const d = demo();
    await d.ready;
    return (d.db.user as Record<string, unknown>[])
      .filter((u) => u.isActive !== false)
      .map((u) => ({
        id: String(u.id),
        name: String(u.name),
        role: (u.role as Role) ?? "EMPLOYEE",
        branchId: String(u.branchId ?? ""),
      }));
  }
  const rows = await db().user.findMany({
    where: { isActive: true },
    select: { id: true, name: true, role: true, branchId: true },
  });
  return rows.map((r) => ({ id: r.id, name: r.name, role: r.role as Role, branchId: r.branchId ?? "" }));
}

/* ─── Örnek veri (demo) ─────────────────────────────────── */

function seed(): Store {
  const now = new Date();
  const cur = localYmd(now).slice(0, 7);
  const prev = shiftMonth(cur, -1);
  const today = now.getDate();
  const stamp = now.toISOString();
  const receipts = new Map<string, Receipt>();
  let n = 0;

  const card = (
    c: Omit<CompanyCard, "createdAt" | "updatedAt" | "limitAlerts" | "active"> & { limitAlerts?: string[] },
  ): CompanyCard => ({
    active: true,
    limitAlerts: [],
    createdAt: stamp,
    updatedAt: stamp,
    ...c,
  });
  const cards = [
    card({
      id: "card-sube",
      name: "Şube kartı",
      last4: "4821",
      color: "chart-1",
      holderId: "u-mgr",
      branchId: "nev",
      monthlyLimit: 3_000_000,
    }),
    card({
      id: "card-yazilim",
      name: "Yazılım kartı",
      last4: "1907",
      color: "chart-3",
      holderId: "u-ahmet",
      branchId: "nev",
      monthlyLimit: 600_000,
      limitAlerts: [`${cur}:80`],
    }),
    card({
      id: "card-yonetim",
      name: "Yönetim kartı",
      last4: "3350",
      color: "ink",
      holderId: "u-owner",
      branchId: "ant",
    }),
  ];
  const holder = (id: string) => cards.find((c) => c.id === id)!.holderId;

  type Row = [
    m: 0 | 1,
    day: number,
    kind: ExpenseKind,
    who: string,
    tl: number,
    merchant: string,
    cat: string,
    extra?: Partial<Expense> & { noReceipt?: boolean },
  ];
  const rows: Row[] = [
    // Geçen ay
    [0, 2, "CARD", "card-yazilim", 1249.9, "Bulut depolama aboneliği", "yazilim"],
    [0, 3, "CARD", "card-sube", 2380, "Ofis Market", "ofis"],
    [0, 5, "CARD", "card-sube", 865.5, "Köşe Lokanta", "yemek"],
    [0, 7, "CARD", "card-yonetim", 4200, "Akşam yemeği · müşteri", "temsil"],
    [0, 9, "CARD", "card-yazilim", 2199, "Tasarım aracı lisansı", "yazilim"],
    [0, 11, "CARD", "card-sube", 1460, "Akaryakıt istasyonu", "yol", { noReceipt: true }],
    [0, 12, "POCKET", "u-elif", 240, "Taksi", "yol", { status: "PAID" }],
    [0, 14, "CARD", "card-sube", 3120, "Kırtasiye toptan", "ofis"],
    [0, 16, "CARD", "card-yonetim", 1875, "Kargo şubesi", "diger"],
    [0, 18, "POCKET", "u-burak", 689.9, "Kablo ve adaptör", "ofis", { status: "PAID" }],
    [0, 19, "CARD", "card-yazilim", 980, "E-posta barındırma", "yazilim"],
    [0, 21, "CARD", "card-sube", 1240, "Kahve ve ikram", "yemek"],
    [0, 23, "POCKET", "u-zeynep", 1150, "Fuar girişi", "temsil", { status: "PAID" }],
    [0, 24, "CARD", "card-sube", 5400, "Toplantı salonu kirası", "temsil"],
    [0, 26, "CARD", "card-yonetim", 2650, "Uçak bileti", "yol"],
    [0, 27, "POCKET", "u-can", 320, "Otopark", "yol", { status: "REJECTED", decisionNote: "Şirket otoparkı vardı" }],
    [0, 28, "CARD", "card-sube", 742.3, "Temizlik malzemesi", "ofis", { noReceipt: true }],
    // Bu ay
    [1, 1, "CARD", "card-yazilim", 1249.9, "Bulut depolama aboneliği", "yazilim"],
    [1, 2, "CARD", "card-sube", 1890, "Ofis Market", "ofis"],
    [1, 3, "CARD", "card-yazilim", 2199, "Tasarım aracı lisansı", "yazilim"],
    [1, 4, "CARD", "card-sube", 1120.75, "Köşe Lokanta", "yemek"],
    [1, 5, "CARD", "card-yonetim", 3600, "Müşteri ziyareti · otel", "temsil"],
    [1, 6, "CARD", "card-yazilim", 980, "E-posta barındırma", "yazilim", { noReceipt: true }],
    [1, 8, "CARD", "card-sube", 2240, "Akaryakıt istasyonu", "yol"],
    [1, 9, "POCKET", "u-zeynep", 420, "Kurye", "yol", { status: "APPROVED" }],
    [1, 10, "CARD", "card-yazilim", 799, "Kod deposu aboneliği", "yazilim"],
    [1, 10, "CARD", "card-sube", 655, "Kahve ve ikram", "yemek", { noReceipt: true }],
    [
      1,
      11,
      "POCKET",
      "u-can",
      1250,
      "Monitör kablosu",
      "ofis",
      { status: "REJECTED", decisionNote: "Fiş okunmuyor, yeniden çekebilir misin?" },
    ],
    [1, 12, "POCKET", "u-burak", 349.9, "Mouse", "ofis", { note: "Eskisi bozuldu" }],
    [1, 13, "POCKET", "u-elif", 185, "Taksi", "yol", { note: "Müşteriden dönüş, gece" }],
    [1, 14, "POCKET", "u-elif", 640, "Öğle yemeği · müşteri", "temsil", { noReceipt: true }],
    [1, 14, "CARD", "card-yonetim", 1450, "Kargo şubesi", "diger"],
  ];

  const expenses: Expense[] = rows.map(([m, day, kind, who, tl, merchant, category, extra = {}]) => {
    const month = m === 0 ? prev : cur;
    const d = m === 1 ? Math.min(day, today) : day;
    const date = `${month}-${String(d).padStart(2, "0")}`;
    const userId = kind === "CARD" ? holder(who) : who;
    const { noReceipt, ...rest } = extra;
    let receiptId: string | undefined;
    if (!noReceipt) {
      receiptId = `rcpt-demo-${++n}`;
      receipts.set(receiptId, {
        id: receiptId,
        mime: "image/png",
        size: 0,
        demoSeed: n * 7919,
        createdById: userId,
        createdAt: stamp,
      });
    }
    const status: ExpenseStatus = kind === "CARD" ? "RECORDED" : (rest.status ?? "SUBMITTED");
    const decided = status === "APPROVED" || status === "PAID" || status === "REJECTED";
    return {
      id: `exp-demo-${n}-${date}-${Math.round(tl)}`,
      kind,
      cardId: kind === "CARD" ? who : undefined,
      userId,
      createdById: userId,
      amount: Math.round(tl * 100),
      date,
      merchant,
      category,
      receiptId,
      createdAt: `${date}T12:00:00.000Z`,
      updatedAt: `${date}T12:00:00.000Z`,
      ...rest,
      status,
      ...(decided ? { decidedById: "u-mgr", decidedAt: `${date}T16:00:00.000Z` } : {}),
      ...(status === "PAID" ? { paidById: "u-owner", paidAt: `${month}-28T10:00:00.000Z` } : {}),
    } as Expense;
  });

  return { cards, expenses, receipts, months: [], categories: [] };
}

function memory(): Store {
  return (g.__gunceExpenses ??= seed());
}

/* ─── Satır dönüşümleri (veritabanı) ────────────────────── */

type CardRow = {
  id: string;
  name: string;
  last4: string;
  color: string;
  holderId: string;
  branchId: string;
  monthlyLimit: number | null;
  active: boolean;
  limitAlerts: unknown;
  createdAt: Date;
  updatedAt: Date;
};
const cardFromRow = (r: CardRow): CompanyCard => ({
  id: r.id,
  name: r.name,
  last4: r.last4,
  color: r.color as CardColor,
  holderId: r.holderId,
  branchId: r.branchId,
  monthlyLimit: r.monthlyLimit ?? undefined,
  active: r.active,
  limitAlerts: Array.isArray(r.limitAlerts) ? (r.limitAlerts as string[]) : [],
  createdAt: r.createdAt.toISOString(),
  updatedAt: r.updatedAt.toISOString(),
});

type ExpenseRow = {
  id: string;
  kind: string;
  cardId: string | null;
  userId: string;
  createdById: string;
  amount: number;
  date: string;
  merchant: string;
  category: string;
  note: string | null;
  receiptId: string | null;
  status: string;
  decidedById: string | null;
  decidedAt: Date | null;
  decisionNote: string | null;
  paidById: string | null;
  paidAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};
const expenseFromRow = (r: ExpenseRow): Expense => ({
  id: r.id,
  kind: r.kind as ExpenseKind,
  cardId: r.cardId ?? undefined,
  userId: r.userId,
  createdById: r.createdById,
  amount: r.amount,
  date: r.date,
  merchant: r.merchant,
  category: r.category,
  note: r.note ?? undefined,
  receiptId: r.receiptId ?? undefined,
  status: r.status as ExpenseStatus,
  decidedById: r.decidedById ?? undefined,
  decidedAt: r.decidedAt?.toISOString(),
  decisionNote: r.decisionNote ?? undefined,
  paidById: r.paidById ?? undefined,
  paidAt: r.paidAt?.toISOString(),
  createdAt: r.createdAt.toISOString(),
  updatedAt: r.updatedAt.toISOString(),
});

/* ─── Kartlar ───────────────────────────────────────────── */

export async function listCards(): Promise<CompanyCard[]> {
  if (!hasDatabase) return memory().cards;
  return (await db().companyCard.findMany({ orderBy: { createdAt: "asc" } })).map(cardFromRow);
}

export async function findCard(id: string): Promise<CompanyCard | null> {
  if (!hasDatabase) return memory().cards.find((c) => c.id === id) ?? null;
  const r = await db().companyCard.findUnique({ where: { id } });
  return r ? cardFromRow(r) : null;
}

export async function upsertCard(c: CompanyCard): Promise<CompanyCard> {
  if (!hasDatabase) {
    const list = memory().cards;
    const i = list.findIndex((x) => x.id === c.id);
    if (i >= 0) list[i] = c;
    else list.push(c);
    return c;
  }
  const data = {
    name: c.name,
    last4: c.last4,
    color: c.color,
    holderId: c.holderId,
    branchId: c.branchId,
    monthlyLimit: c.monthlyLimit ?? null,
    active: c.active,
    limitAlerts: c.limitAlerts,
  };
  return cardFromRow(
    await db().companyCard.upsert({ where: { id: c.id }, create: { id: c.id, ...data }, update: data }),
  );
}

/* ─── Harcamalar ────────────────────────────────────────── */

/** Ham liste (süzülmemiş!) — yalnızca sunucu içinde kullanılır */
export async function listExpenses(opts: { month?: string; pending?: boolean } = {}): Promise<Expense[]> {
  if (!hasDatabase) {
    return memory().expenses.filter(
      (e) =>
        (!opts.month || monthOf(e.date) === opts.month) &&
        (!opts.pending || (e.kind === "POCKET" && (e.status === "SUBMITTED" || e.status === "APPROVED"))),
    );
  }
  const rows = await db().expense.findMany({
    where: {
      ...(opts.month ? { date: { startsWith: opts.month } } : {}),
      ...(opts.pending ? { kind: "POCKET", status: { in: ["SUBMITTED", "APPROVED"] } } : {}),
    },
    orderBy: { date: "asc" },
  });
  return rows.map(expenseFromRow);
}

export async function findExpense(id: string): Promise<Expense | null> {
  if (!hasDatabase) return memory().expenses.find((e) => e.id === id) ?? null;
  const r = await db().expense.findUnique({ where: { id } });
  return r ? expenseFromRow(r) : null;
}

export async function upsertExpense(e: Expense): Promise<Expense> {
  if (!hasDatabase) {
    const list = memory().expenses;
    const i = list.findIndex((x) => x.id === e.id);
    if (i >= 0) list[i] = e;
    else list.push(e);
    return e;
  }
  const data = {
    kind: e.kind,
    cardId: e.cardId ?? null,
    userId: e.userId,
    createdById: e.createdById,
    amount: e.amount,
    date: e.date,
    merchant: e.merchant,
    category: e.category,
    note: e.note ?? null,
    receiptId: e.receiptId ?? null,
    status: e.status,
    decidedById: e.decidedById ?? null,
    decidedAt: e.decidedAt ? new Date(e.decidedAt) : null,
    decisionNote: e.decisionNote ?? null,
    paidById: e.paidById ?? null,
    paidAt: e.paidAt ? new Date(e.paidAt) : null,
  };
  return expenseFromRow(
    await db().expense.upsert({ where: { id: e.id }, create: { id: e.id, ...data }, update: data }),
  );
}

export async function removeExpense(id: string) {
  if (!hasDatabase) {
    const s = memory();
    const i = s.expenses.findIndex((x) => x.id === id);
    if (i >= 0) s.expenses.splice(i, 1);
    return;
  }
  await db()
    .expense.delete({ where: { id } })
    .catch(() => undefined);
}

/* ─── Fişler ────────────────────────────────────────────── */

export const RECEIPT_MAX = 2 * 1024 * 1024;

/** Yalnızca gerçek JPEG / PNG (PDF'e gömülebilen biçimler) (uzantıya ya da istemcinin söylediğine güvenilmez: ilk baytlar) */
export function sniffImage(b: Buffer): string | null {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return "image/png";
  return null;
}

export async function putReceipt(data: Buffer, mime: string, createdById: string): Promise<string> {
  const id = randomUUID();
  if (!hasDatabase) {
    memory().receipts.set(id, { id, mime, size: data.length, data, createdById, createdAt: new Date().toISOString() });
    return id;
  }
  await db().expenseReceipt.create({ data: { id, mime, size: data.length, data: new Uint8Array(data), createdById } });
  return id;
}

export async function getReceipt(id: string): Promise<{ mime: string; data: Buffer; createdById: string } | null> {
  if (!hasDatabase) {
    const r = memory().receipts.get(id);
    if (!r) return null;
    const data = r.data ?? demoReceiptPng(r.demoSeed ?? 1);
    return { mime: r.mime, data, createdById: r.createdById };
  }
  const r = await db().expenseReceipt.findUnique({ where: { id } });
  return r ? { mime: r.mime, data: Buffer.from(r.data), createdById: r.createdById } : null;
}

/** Fiş başka bir harcamaya bağlı mı (başkasının fişini kendi kaydına bağlamayı engeller) */
export async function receiptInUse(id: string, exceptExpenseId?: string): Promise<boolean> {
  if (!hasDatabase) return memory().expenses.some((e) => e.receiptId === id && e.id !== exceptExpenseId);
  const r = await db().expense.findFirst({
    where: { receiptId: id, NOT: exceptExpenseId ? { id: exceptExpenseId } : undefined },
  });
  return !!r;
}

export async function removeReceipt(id: string) {
  if (!hasDatabase) {
    memory().receipts.delete(id);
    return;
  }
  await db()
    .expenseReceipt.delete({ where: { id } })
    .catch(() => undefined);
}

/* ─── Ay kapanışı ───────────────────────────────────────── */

export async function listMonths(): Promise<MonthClose[]> {
  if (!hasDatabase) return memory().months;
  const rows = await db().expenseMonth.findMany();
  return rows.map((r) => ({
    month: r.month,
    closedAt: r.closedAt?.toISOString(),
    closedById: r.closedById ?? undefined,
    reopenedAt: r.reopenedAt?.toISOString(),
    reopenedById: r.reopenedById ?? undefined,
  }));
}

export async function getMonth(month: string): Promise<MonthClose | null> {
  return (await listMonths()).find((m) => m.month === month) ?? null;
}

export async function monthIsClosed(month: string) {
  return isClosed(await getMonth(month));
}

export async function writeMonth(m: MonthClose) {
  if (!hasDatabase) {
    const list = memory().months;
    const i = list.findIndex((x) => x.month === m.month);
    if (i >= 0) list[i] = m;
    else list.push(m);
    return m;
  }
  const data = {
    closedAt: m.closedAt ? new Date(m.closedAt) : null,
    closedById: m.closedById ?? null,
    reopenedAt: m.reopenedAt ? new Date(m.reopenedAt) : null,
    reopenedById: m.reopenedById ?? null,
  };
  await db().expenseMonth.upsert({ where: { month: m.month }, create: { month: m.month, ...data }, update: data });
  return m;
}

/* ─── Kategoriler ───────────────────────────────────────── */

const CAT_KEY = "expenseCategories";

export async function listCategories(): Promise<Category[]> {
  let custom: Category[] = [];
  if (!hasDatabase) custom = memory().categories;
  else {
    try {
      const row = await db().setting.findUnique({ where: { key: CAT_KEY } });
      custom = Array.isArray(row?.value) ? (row.value as Category[]) : [];
    } catch {
      custom = [];
    }
  }
  return [...BASE_CATEGORIES, ...custom.map((c) => ({ ...c, custom: true }))];
}

export async function addCategory(c: Category, by: string): Promise<Category[]> {
  const custom = (await listCategories()).filter((x) => x.custom).map(({ id, label, emoji }) => ({ id, label, emoji }));
  const next = [...custom, { id: c.id, label: c.label, emoji: c.emoji }];
  if (!hasDatabase) memory().categories = next;
  else
    await db().setting.upsert({
      where: { key: CAT_KEY },
      create: { key: CAT_KEY, value: next, updatedBy: by },
      update: { value: next, updatedBy: by },
    });
  return listCategories();
}

/* ─── Bildirimler ───────────────────────────────────────── */

export async function notify(userIds: string[], n: { title: string; body: string; href: string }) {
  const ids = [...new Set(userIds)];
  if (!ids.length) return;
  const now = new Date();
  if (isDemo) {
    const list = demo().notifications;
    for (const userId of ids) list.unshift({ id: randomUUID(), userId, type: "EXPENSE", ...n, createdAt: now });
    if (list.length > 300) list.length = 300;
    return;
  }
  await db().notification.createMany({
    data: ids.map((userId) => ({ id: randomUUID(), userId, type: "EXPENSE", ...n, createdAt: now })),
  });
}

/**
 * Kart limiti: %80 ve %100 eşikleri her ay bir kez kartı taşıyana ve patrona bildirilir.
 * Harcama kaydedildikten sonra çağrılır.
 */
export async function checkLimit(cardId: string, month: string, people: Person[]) {
  const card = await findCard(cardId);
  if (!card?.monthlyLimit) return;
  const spent = cardSpent(card.id, month, await listExpenses({ month }));
  const pct = (spent / card.monthlyLimit) * 100;
  const due = [80, 100].filter((t) => pct >= t && !card.limitAlerts.includes(`${month}:${t}`));
  if (!due.length) return;
  const top = Math.max(...due);
  await upsertCard({ ...card, limitAlerts: [...card.limitAlerts, ...due.map((t) => `${month}:${t}`)] });
  const owners = people.filter((p) => p.role === "OWNER").map((p) => p.id);
  await notify([card.holderId, ...owners], {
    title: top >= 100 ? `${card.name} limiti doldu` : `${card.name} limitin %80'inde`,
    body: `Bu ay ${formatTRY0(spent)} / ${formatTRY0(card.monthlyLimit)} harcandı.`,
    href: `/harcamalar?ay=${month}&kart=${card.id}`,
  });
}

/* ─── Kişiye göre süzülmüş görünüm ──────────────────────── */

export const toView = ({ receiptId, ...e }: Expense): ExpenseView => ({ ...e, receipt: !!receiptId });

/**
 * Kişinin görebildiği her şey: o ayın harcamaları, kartları, bekleyen masraflar (Ödenecekler).
 * Sayfa, PDF ve CSV aynı süzgeçten geçer.
 */
export async function scopedExpenses(viewer: Actor, month: string, opts: { card?: string; person?: string } = {}) {
  const [people, cards, monthRows, pendingRows, months, categories] = await Promise.all([
    activePeople(),
    listCards(),
    listExpenses({ month }),
    listExpenses({ pending: true }),
    listMonths(),
    listCategories(),
  ]);
  const myCards = cards.filter((c) => canSeeCard(c, viewer));
  const visible = (e: Expense) => canSeeExpense(e, viewer, cards, people);
  let expenses = monthRows.filter(visible);
  if (opts.card) expenses = expenses.filter((e) => e.cardId === opts.card);
  if (opts.person) expenses = expenses.filter((e) => e.userId === opts.person);
  expenses.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));

  // Ödenecekler: karar verebildiğim (onay bekleyen / ödenecek) + benim bekleyenlerim
  const queue = pendingRows
    .filter(visible)
    .filter((e) => e.userId === viewer.id || canDecide(e, viewer, people))
    .sort((a, b) => a.date.localeCompare(b.date));

  const close = months.find((m) => m.month === month) ?? null;
  return {
    month,
    people,
    cards: myCards,
    /** Kart kartı üstündeki "bu ay" tutarı: kartın tamamı (o kartı görebilen herkes kartın tümünü görür) */
    cardSpent: Object.fromEntries(myCards.map((c) => [c.id, cardSpent(c.id, month, monthRows)])),
    expenses,
    queue,
    close,
    closedMonths: months.filter(isClosed).map((m) => m.month),
    categories,
    filterPeople: visiblePeople(viewer, people),
  };
}
