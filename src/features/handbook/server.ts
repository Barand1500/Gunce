import "server-only";
import { randomUUID } from "node:crypto";
import { isDemo } from "@/server/auth/auth";
import { demo } from "@/server/auth/demo";
import { db, hasDatabase } from "@/server/db";
import { skeleton } from "./seed";
import {
  DEFAULT_STALE,
  isStaleMonths,
  type DecisionRef,
  type HbPage,
  type HbRead,
  type HbSection,
  type HbSignature,
  type HbVersion,
  type StaleMonths,
  type VersionKind,
} from "./types";

/*
 * El kitabı — sunucu tarafı.
 *
 * Veritabanı varsa handbook_section / handbook_page / handbook_version / handbook_read / handbook_signature
 * tabloları; yoksa (demo modu) bellek (globalThis; sunucu yeniden başlayınca örnek kitaba döner).
 * Veritabanı ilk kez boş açıldığında hazır iskelet bir kez yazılır (sonra silinenler geri gelmez).
 */

type Store = {
  sections: HbSection[];
  pages: HbPage[];
  versions: HbVersion[];
  reads: HbRead[];
  signatures: HbSignature[];
  stale: StaleMonths;
  /** Örnek kitabın sürümü: değişince geliştirmede bellek yeniden kurulur */
  seed: number;
};

const SEED = 2;

const g = globalThis as unknown as { __gunceHandbook?: Store };

function memory(): Store {
  if (g.__gunceHandbook?.seed !== SEED)
    g.__gunceHandbook = { ...skeleton(new Date(), isDemo), stale: DEFAULT_STALE, seed: SEED };
  return g.__gunceHandbook;
}

/* ─── İlk açılış (veritabanı) ───────────────────────────── */

const SEEDED_KEY = "handbookSeeded";
let seeding: Promise<void> | null = null;

async function ensureSeeded() {
  if (!hasDatabase) return;
  seeding ??= (async () => {
    const flag = await db().setting.findUnique({ where: { key: SEEDED_KEY } });
    if (flag) return;
    const s = skeleton(new Date(), false);
    await db().$transaction([
      db().handbookSection.createMany({ data: s.sections }),
      db().handbookPage.createMany({ data: s.pages.map(pageToRow) }),
      db().handbookVersion.createMany({
        data: s.versions.map((v) => ({
          ...v,
          note: v.note ?? null,
          important: !!v.important,
          createdAt: new Date(v.createdAt),
        })),
      }),
      db().setting.create({ data: { key: SEEDED_KEY, value: true, updatedBy: "sistem" } }),
    ]);
  })().catch((e) => {
    seeding = null;
    throw e;
  });
  await seeding;
}

/* ─── Satır dönüşümleri ─────────────────────────────────── */

type PageRow = {
  id: string;
  sectionId: string;
  title: string;
  order: number;
  body: string;
  version: number;
  ownerId: string | null;
  required: boolean;
  signEpoch: number;
  onboarding: boolean;
  onboardingOrder: number;
  reviewedAt: Date;
  reviewedById: string | null;
  staleNotifiedAt: Date | null;
  refs: unknown;
  createdAt: Date;
  createdById: string;
  updatedAt: Date;
  updatedById: string;
  archived: boolean;
};

function pageToRow(p: HbPage) {
  return {
    id: p.id,
    sectionId: p.sectionId,
    title: p.title,
    order: p.order,
    body: p.body,
    version: p.version,
    ownerId: p.ownerId ?? null,
    required: p.required,
    signEpoch: p.signEpoch,
    onboarding: p.onboarding,
    onboardingOrder: p.onboardingOrder,
    reviewedAt: new Date(p.reviewedAt),
    reviewedById: p.reviewedById ?? null,
    staleNotifiedAt: p.staleNotifiedAt ? new Date(p.staleNotifiedAt) : null,
    refs: p.refs as object,
    createdAt: new Date(p.createdAt),
    createdById: p.createdById,
    updatedAt: new Date(p.updatedAt),
    updatedById: p.updatedById,
    archived: !!p.archived,
  };
}

const pageFromRow = (r: PageRow): HbPage => ({
  id: r.id,
  sectionId: r.sectionId,
  title: r.title,
  order: r.order,
  body: r.body,
  version: r.version,
  ownerId: r.ownerId ?? undefined,
  required: r.required,
  signEpoch: r.signEpoch,
  onboarding: r.onboarding,
  onboardingOrder: r.onboardingOrder,
  reviewedAt: r.reviewedAt.toISOString(),
  reviewedById: r.reviewedById ?? undefined,
  staleNotifiedAt: r.staleNotifiedAt?.toISOString(),
  refs: r.refs && typeof r.refs === "object" ? (r.refs as Record<string, DecisionRef>) : {},
  createdAt: r.createdAt.toISOString(),
  createdById: r.createdById,
  updatedAt: r.updatedAt.toISOString(),
  updatedById: r.updatedById,
  archived: r.archived || undefined,
});

type VersionRow = {
  id: string;
  pageId: string;
  n: number;
  title: string;
  body: string;
  note: string | null;
  kind: string;
  important: boolean;
  authorId: string;
  createdAt: Date;
};
const versionFromRow = (r: VersionRow): HbVersion => ({
  id: r.id,
  pageId: r.pageId,
  n: r.n,
  title: r.title,
  body: r.body,
  note: r.note ?? undefined,
  kind: r.kind as VersionKind,
  important: r.important || undefined,
  authorId: r.authorId,
  createdAt: r.createdAt.toISOString(),
});

/* ─── Bölümler ──────────────────────────────────────────── */

export async function listSections(): Promise<HbSection[]> {
  if (!hasDatabase) return [...memory().sections].sort((a, b) => a.order - b.order);
  await ensureSeeded();
  return db().handbookSection.findMany({ orderBy: { order: "asc" } });
}

export async function upsertSection(s: HbSection) {
  if (!hasDatabase) {
    const list = memory().sections;
    const i = list.findIndex((x) => x.id === s.id);
    if (i >= 0) list[i] = s;
    else list.push(s);
    return s;
  }
  const { id, ...data } = s;
  await db().handbookSection.upsert({ where: { id }, create: s, update: data });
  return s;
}

export async function removeSection(id: string) {
  if (!hasDatabase) {
    const list = memory().sections;
    const i = list.findIndex((x) => x.id === id);
    if (i >= 0) list.splice(i, 1);
    return;
  }
  await db()
    .handbookSection.delete({ where: { id } })
    .catch(() => undefined);
}

/* ─── Sayfalar ──────────────────────────────────────────── */

/** Arşivlenenler dahil değil (opts.archived ile dahil) */
export async function listPages(opts: { archived?: boolean } = {}): Promise<HbPage[]> {
  if (!hasDatabase) return memory().pages.filter((p) => opts.archived || !p.archived);
  await ensureSeeded();
  const rows = await db().handbookPage.findMany({ where: opts.archived ? {} : { archived: false } });
  return rows.map(pageFromRow);
}

export async function findPage(id: string): Promise<HbPage | null> {
  if (!hasDatabase) return memory().pages.find((p) => p.id === id) ?? null;
  await ensureSeeded();
  const r = await db().handbookPage.findUnique({ where: { id } });
  return r ? pageFromRow(r) : null;
}

export async function writePage(p: HbPage): Promise<HbPage> {
  if (!hasDatabase) {
    const list = memory().pages;
    const i = list.findIndex((x) => x.id === p.id);
    if (i >= 0) list[i] = p;
    else list.push(p);
    return p;
  }
  const row = pageToRow(p);
  const { id, ...data } = row;
  await db().handbookPage.upsert({ where: { id }, create: row, update: data });
  return p;
}

/**
 * Yeni sürüm: sayfanın sürüm numarası `expected` değilse (bu arada başkası kaydetti) yazmaz, null döner.
 * Sayfa ve sürüm birlikte yazılır.
 */
export async function commitVersion(
  page: HbPage,
  expected: number,
  v: { title: string; body: string; note?: string; kind: VersionKind; important?: boolean; authorId: string },
): Promise<HbPage | null> {
  const now = new Date().toISOString();
  const n = expected + 1;
  const next: HbPage = { ...page, title: v.title, body: v.body, version: n, updatedAt: now, updatedById: v.authorId };
  const version: HbVersion = {
    id: randomUUID(),
    pageId: page.id,
    n,
    title: v.title,
    body: v.body,
    note: v.note,
    kind: v.kind,
    important: v.important || undefined,
    authorId: v.authorId,
    createdAt: now,
  };
  if (!hasDatabase) {
    const s = memory();
    const cur = s.pages.find((p) => p.id === page.id);
    if (cur && cur.version !== expected) return null;
    const i = s.pages.findIndex((p) => p.id === page.id);
    if (i >= 0) s.pages[i] = next;
    else s.pages.push(next);
    s.versions.push(version);
    return next;
  }
  const row = pageToRow(next);
  const { id, ...data } = row;
  try {
    await db().$transaction(async (tx) => {
      if (expected === 0) await tx.handbookPage.create({ data: row });
      else {
        // İyimser kilit: sürüm numarası beklenen değilse hiçbir satır değişmez
        const r = await tx.handbookPage.updateMany({ where: { id, version: expected }, data });
        if (r.count !== 1) throw new Error("conflict");
      }
      await tx.handbookVersion.create({
        data: { ...version, note: version.note ?? null, important: !!version.important, createdAt: new Date(now) },
      });
    });
  } catch (e) {
    if (e instanceof Error && e.message === "conflict") return null;
    throw e;
  }
  return next;
}

/* ─── Sürümler ──────────────────────────────────────────── */

export async function listVersions(pageId: string): Promise<HbVersion[]> {
  if (!hasDatabase)
    return memory()
      .versions.filter((v) => v.pageId === pageId)
      .sort((a, b) => b.n - a.n);
  const rows = await db().handbookVersion.findMany({ where: { pageId }, orderBy: { n: "desc" }, take: 60 });
  return rows.map(versionFromRow);
}

export async function getVersion(pageId: string, n: number): Promise<HbVersion | null> {
  if (!hasDatabase) return memory().versions.find((v) => v.pageId === pageId && v.n === n) ?? null;
  const r = await db().handbookVersion.findFirst({ where: { pageId, n } });
  return r ? versionFromRow(r) : null;
}

/** Son N sürüm (tüm sayfalar; "Son değişenler") */
export async function recentVersions(limit = 8): Promise<HbVersion[]> {
  if (!hasDatabase)
    return [...memory().versions].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit);
  const rows = await db().handbookVersion.findMany({ orderBy: { createdAt: "desc" }, take: limit });
  return rows.map(versionFromRow);
}

/* ─── Okumalar ve imzalar ───────────────────────────────── */

export async function readsOf(userId: string): Promise<HbRead[]> {
  if (!hasDatabase) return memory().reads.filter((r) => r.userId === userId);
  const rows = await db().handbookRead.findMany({ where: { userId } });
  return rows.map((r) => ({ pageId: r.pageId, userId: r.userId, version: r.version, at: r.at.toISOString() }));
}

export async function readersOf(pageId: string): Promise<HbRead[]> {
  if (!hasDatabase) return memory().reads.filter((r) => r.pageId === pageId);
  const rows = await db().handbookRead.findMany({ where: { pageId } });
  return rows.map((r) => ({ pageId: r.pageId, userId: r.userId, version: r.version, at: r.at.toISOString() }));
}

export async function writeRead(r: HbRead) {
  if (!hasDatabase) {
    const list = memory().reads;
    const i = list.findIndex((x) => x.pageId === r.pageId && x.userId === r.userId);
    if (i >= 0) list[i] = r;
    else list.push(r);
    return;
  }
  const at = new Date(r.at);
  await db().handbookRead.upsert({
    where: { pageId_userId: { pageId: r.pageId, userId: r.userId } },
    create: { pageId: r.pageId, userId: r.userId, version: r.version, at },
    update: { version: r.version, at },
  });
}

export async function listSignatures(opts: { pageId?: string; userId?: string } = {}): Promise<HbSignature[]> {
  if (!hasDatabase)
    return memory().signatures.filter(
      (s) => (!opts.pageId || s.pageId === opts.pageId) && (!opts.userId || s.userId === opts.userId),
    );
  const rows = await db().handbookSignature.findMany({
    where: { ...(opts.pageId ? { pageId: opts.pageId } : {}), ...(opts.userId ? { userId: opts.userId } : {}) },
  });
  return rows.map((r) => ({ pageId: r.pageId, userId: r.userId, epoch: r.epoch, at: r.at.toISOString() }));
}

/** Kişinin sayfadaki imzası (her dönem için ayrı; aynı dönemde ikinci imza yazılmaz) */
export async function writeSignature(s: HbSignature) {
  if (!hasDatabase) {
    const list = memory().signatures;
    if (!list.some((x) => x.pageId === s.pageId && x.userId === s.userId && x.epoch === s.epoch)) list.push(s);
    return;
  }
  await db()
    .handbookSignature.create({ data: { pageId: s.pageId, userId: s.userId, epoch: s.epoch, at: new Date(s.at) } })
    .catch(() => undefined);
}

/* ─── Şirket ayarı: tozlanma süresi ─────────────────────── */

const STALE_KEY = "handbookStaleMonths";

export async function getStaleMonths(): Promise<StaleMonths> {
  if (!hasDatabase) return memory().stale;
  try {
    const row = await db().setting.findUnique({ where: { key: STALE_KEY } });
    return isStaleMonths(row?.value) ? row.value : DEFAULT_STALE;
  } catch {
    return DEFAULT_STALE;
  }
}

export async function setStaleMonths(v: StaleMonths, by: string) {
  if (!hasDatabase) {
    memory().stale = v;
    return;
  }
  await db().setting.upsert({
    where: { key: STALE_KEY },
    create: { key: STALE_KEY, value: v, updatedBy: by },
    update: { value: v, updatedBy: by },
  });
}

/* ─── Bildirimler ───────────────────────────────────────── */

/** Aynı sayfadan 12 saat içinde gelen bildirimler üst üste binmez: eskisi güncellenip en üste çıkar */
const COLLAPSE_MS = 12 * 3_600_000;

export async function notify(userIds: string[], n: { title: string; body: string; href: string }) {
  const ids = [...new Set(userIds)].filter(Boolean);
  if (!ids.length) return;
  const now = new Date();
  if (isDemo) {
    const list = demo().notifications;
    for (const userId of ids) {
      const i = list.findIndex(
        (x) =>
          x.userId === userId &&
          x.type === "HANDBOOK" &&
          x.href === n.href &&
          now.getTime() - x.createdAt.getTime() < COLLAPSE_MS,
      );
      if (i >= 0) list.splice(i, 1);
      list.unshift({ id: randomUUID(), userId, type: "HANDBOOK", ...n, createdAt: now });
    }
    if (list.length > 300) list.length = 300;
    return;
  }
  const since = new Date(now.getTime() - COLLAPSE_MS);
  await db().notification.deleteMany({
    where: { userId: { in: ids }, type: "HANDBOOK", href: n.href, readAt: null, createdAt: { gte: since } },
  });
  await db().notification.createMany({
    data: ids.map((userId) => ({ id: randomUUID(), userId, type: "HANDBOOK", ...n, createdAt: now })),
  });
}
