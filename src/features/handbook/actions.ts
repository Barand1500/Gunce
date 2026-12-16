"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { activePeople } from "@/features/expenses/server";
import { getSession, viewOnlyBlock } from "@/server/auth/session";
import { getModules } from "@/server/modules";
import { canManage, canReview, reportPeople } from "./rules";
import {
  commitVersion,
  findPage,
  getVersion,
  listPages,
  listSections,
  listSignatures,
  listVersions,
  notify,
  readersOf,
  readsOf,
  removeSection,
  setStaleMonths,
  upsertSection,
  writePage,
  writeRead,
  writeSignature,
} from "./server";
import {
  BODY_MAX,
  NOTE_MAX,
  SECTION_MAX,
  STALE_OPTIONS,
  TITLE_MAX,
  slugify,
  type HbPage,
  type HbVersion,
  type StaleMonths,
} from "./types";

/*
 * El kitabı eylemleri. Yetki HER ZAMAN burada denetlenir. Bakış modunda (patron başkasının gözünden bakarken)
 * hiçbir şey yazılmaz; okundu bilgisi de tutulmaz (bakan patronun okuması çalışanın adına sayılmasın).
 */

type Fail = { ok: false; error: string };
const fail = (error: string): Fail => ({ ok: false, error });

async function actor() {
  const block = await viewOnlyBlock();
  if (block) return { error: block } as const;
  if (!(await getModules()).elkitabi) return { error: "El kitabı modülü kapalı" } as const;
  const s = (await getSession())!;
  return { user: s.user } as const;
}

const hrefOf = (id: string) => `/el-kitabi?sayfa=${encodeURIComponent(id)}`;
const refresh = () => revalidatePath("/el-kitabi");
const ID = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9_-]+$/);
const first = (name: string) => name.split(" ")[0];

/** Metindeki görünmez denetim karakterlerini atar (satır sonu ve sekme kalır) */
const clean = (s: string) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​-‏‪-‮⁦-⁩]/g, "");

async function uniquePageId(title: string) {
  const base = slugify(title).slice(0, 40) || "sayfa";
  const taken = new Set((await listPages({ archived: true })).map((p) => p.id));
  if (!taken.has(base)) return base;
  for (let i = 0; i < 20; i++) {
    const id = `${base}-${randomUUID().slice(0, 4)}`;
    if (!taken.has(id)) return id;
  }
  return randomUUID();
}

/** Sayfayı okumuş olanlara (yazan hariç) "güncellendi" bildirimi */
async function notifyReaders(page: HbPage, meId: string, body: string) {
  const readers = (await readersOf(page.id)).map((r) => r.userId).filter((id) => id !== meId);
  await notify(readers, { title: `El kitabında “${page.title}” güncellendi`, body, href: hrefOf(page.id) });
}

/** İmzalar yenilendi: herkese (yenileyen hariç) "bir daha bakar mısın" */
async function notifyResign(page: HbPage, meId: string) {
  const people = await activePeople();
  await notify(
    people.map((p) => p.id).filter((id) => id !== meId),
    {
      title: `“${page.title}” değişti`,
      body: "Önemli bir değişiklik var. Bir daha bakıp imzalar mısın?",
      href: hrefOf(page.id),
    },
  );
}

/* ─── Sayfa kaydet ──────────────────────────────────────── */

const pageSchema = z.object({
  id: ID.optional(),
  sectionId: ID,
  title: z.string().trim().min(2, "Başlık en az 2 harf olmalı").max(TITLE_MAX, "Başlık çok uzun"),
  body: z.string().max(BODY_MAX, "Sayfa çok uzun; ikiye bölmeyi dene"),
  note: z.string().trim().max(NOTE_MAX, "Not çok uzun").optional(),
  /** Düzenlemeye başlanan sürüm (yeni sayfada 0) */
  baseVersion: z.number().int().min(0),
  /** Önemli değişiklik: imzalar yenilensin (yalnızca patron/müdür, yalnızca gerekli sayfada) */
  important: z.boolean().optional(),
});

export async function savePage(
  input: unknown,
): Promise<{ ok: true; id: string; version: number; changed: boolean } | Fail> {
  const a = await actor();
  if ("error" in a) return fail(a.error!);
  const me = a.user;
  const parsed = pageSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Geçersiz sayfa");
  const v = parsed.data;
  const title = clean(v.title).replace(/\s+/g, " ").trim();
  const body = clean(v.body).replace(/\r\n?/g, "\n").replace(/\s+$/, "");
  const sections = await listSections();
  if (!sections.some((s) => s.id === v.sectionId)) return fail("Bölüm bulunamadı");

  const now = new Date().toISOString();
  const pages = await listPages();
  const nextOrder = (sectionId: string) =>
    Math.max(0, ...pages.filter((p) => p.sectionId === sectionId && p.id !== v.id).map((p) => p.order)) + 1;

  let page: HbPage;
  if (v.id) {
    const cur = await findPage(v.id);
    if (!cur || cur.archived) return fail("Sayfa bulunamadı");
    if (cur.version !== v.baseVersion) return conflict(cur, me.id);
    if (cur.title === title && cur.body === body && cur.sectionId === v.sectionId) {
      return { ok: true, id: cur.id, version: cur.version, changed: false };
    }
    page = {
      ...cur,
      sectionId: v.sectionId,
      order: cur.sectionId === v.sectionId ? cur.order : nextOrder(v.sectionId),
      // Düzenlemek de gözden geçirmektir: toz silinir
      reviewedAt: now,
      reviewedById: me.id,
      staleNotifiedAt: undefined,
    };
  } else {
    if (v.baseVersion !== 0) return fail("Geçersiz sayfa");
    page = {
      id: await uniquePageId(title),
      sectionId: v.sectionId,
      title,
      order: nextOrder(v.sectionId),
      body: "",
      version: 0,
      ownerId: me.id,
      required: false,
      signEpoch: 1,
      onboarding: false,
      onboardingOrder: 0,
      reviewedAt: now,
      reviewedById: me.id,
      refs: {},
      createdAt: now,
      createdById: me.id,
      updatedAt: now,
      updatedById: me.id,
    };
  }

  const important = !!v.important && !!v.id && page.required && canManage(me);
  if (important) page = { ...page, signEpoch: page.signEpoch + 1 };
  const saved = await commitVersion(page, v.baseVersion, {
    title,
    body,
    note: v.note || undefined,
    kind: v.id ? "edit" : "create",
    important,
    authorId: me.id,
  });
  if (!saved) {
    const cur = await findPage(page.id);
    return cur ? conflict(cur, me.id) : fail("Sayfa bulunamadı");
  }
  // Yazan kendi yazdığını okumuş sayılır (kendi değişikliği fosforla dönmesin)
  await writeRead({ pageId: saved.id, userId: me.id, version: saved.version, at: now });
  if (v.id) {
    if (important) await notifyResign(saved, me.id);
    else
      await notifyReaders(
        saved,
        me.id,
        v.note ? `${first(me.name)}: ${v.note}` : `${first(me.name)} düzenledi. Değişen yerler işaretli.`,
      );
  }
  refresh();
  return { ok: true, id: saved.id, version: saved.version, changed: true };
}

async function conflict(cur: HbPage, meId: string): Promise<Fail> {
  if (cur.updatedById === meId)
    return fail("Bu sayfayı başka bir sekmede değiştirmişsin. Yazdıklarını kopyala, sayfayı yenileyip tekrar dene.");
  const people = await activePeople();
  const who = people.find((p) => p.id === cur.updatedById)?.name;
  return fail(
    `Sen yazarken ${who ? first(who) : "biri"} bu sayfayı değiştirdi. Yazdıklarını kopyala, sayfayı yenileyip tekrar dene.`,
  );
}

/* ─── Eski sürüme dön ───────────────────────────────────── */

export async function restoreVersion(input: unknown): Promise<{ ok: true; version: number } | Fail> {
  const a = await actor();
  if ("error" in a) return fail(a.error!);
  const me = a.user;
  const p = z.object({ pageId: ID, n: z.number().int().min(1), baseVersion: z.number().int().min(1) }).safeParse(input);
  if (!p.success) return fail("Geçersiz istek");
  const page = await findPage(p.data.pageId);
  if (!page || page.archived) return fail("Sayfa bulunamadı");
  if (page.version !== p.data.baseVersion) return conflict(page, me.id);
  if (p.data.n >= page.version) return fail("Bu zaten son sürüm");
  const old = await getVersion(page.id, p.data.n);
  if (!old) return fail("Sürüm bulunamadı");
  const saved = await commitVersion(page, page.version, {
    title: old.title,
    body: old.body,
    note: `${old.n}. sürüme dönüldü`,
    kind: "restore",
    authorId: me.id,
  });
  if (!saved) return conflict((await findPage(page.id)) ?? page, me.id);
  await writeRead({ pageId: saved.id, userId: me.id, version: saved.version, at: new Date().toISOString() });
  await notifyReaders(saved, me.id, `${first(me.name)} sayfayı ${old.n}. sürümüne döndürdü.`);
  refresh();
  return { ok: true, version: saved.version };
}

/** Sayfanın sürüm geçmişi (okumak için; bakış modunda da açılır) */
export async function pageHistory(input: unknown): Promise<{ ok: true; versions: HbVersion[] } | Fail> {
  const s = await getSession();
  if (!s) return fail("Oturumun kapanmış. Tekrar giriş yap.");
  if (!(await getModules()).elkitabi) return fail("El kitabı modülü kapalı");
  const p = z.object({ pageId: ID }).safeParse(input);
  if (!p.success) return fail("Geçersiz istek");
  const page = await findPage(p.data.pageId);
  if (!page || page.archived) return fail("Sayfa bulunamadı");
  return { ok: true, versions: await listVersions(page.id) };
}

/* ─── Okundu, imza, gözden geçirme ──────────────────────── */

/** Sayfa açılıp okunduğunda: kişinin son okuduğu sürüm ilerler (geri gitmez) */
export async function markRead(input: unknown): Promise<{ ok: true } | Fail> {
  const s = await getSession();
  if (!s) return fail("Oturum yok");
  if (s.impersonatedBy) return { ok: true };
  if (!(await getModules()).elkitabi) return fail("El kitabı modülü kapalı");
  const p = z.object({ pageId: ID, version: z.number().int().min(1) }).safeParse(input);
  if (!p.success) return fail("Geçersiz istek");
  const page = await findPage(p.data.pageId);
  if (!page || page.archived) return fail("Sayfa bulunamadı");
  const version = Math.min(p.data.version, page.version);
  const prev = (await readsOf(s.user.id)).find((r) => r.pageId === page.id);
  if (prev && prev.version >= version) return { ok: true };
  await writeRead({ pageId: page.id, userId: s.user.id, version, at: new Date().toISOString() });
  return { ok: true };
}

export async function signPage(input: unknown): Promise<{ ok: true; at: string } | Fail> {
  const a = await actor();
  if ("error" in a) return fail(a.error!);
  const me = a.user;
  const p = z.object({ pageId: ID, version: z.number().int().min(1) }).safeParse(input);
  if (!p.success) return fail("Geçersiz istek");
  const page = await findPage(p.data.pageId);
  if (!page || page.archived) return fail("Sayfa bulunamadı");
  if (!page.required) return fail("Bu sayfa imza istemiyor");
  // Okuduğu hâl değiştiyse önce yenisini görsün
  if (p.data.version !== page.version) return fail("Sayfa bu arada değişti. Yenileyip son hâlini oku, sonra imzala.");
  const at = new Date().toISOString();
  await writeSignature({ pageId: page.id, userId: me.id, epoch: page.signEpoch, at });
  await writeRead({ pageId: page.id, userId: me.id, version: page.version, at });
  refresh();
  return { ok: true, at };
}

export async function markReviewed(input: unknown): Promise<{ ok: true; at: string } | Fail> {
  const a = await actor();
  if ("error" in a) return fail(a.error!);
  const me = a.user;
  const p = z.object({ pageId: ID }).safeParse(input);
  if (!p.success) return fail("Geçersiz istek");
  const page = await findPage(p.data.pageId);
  if (!page || page.archived) return fail("Sayfa bulunamadı");
  if (!canReview(page, me)) return fail("Bu sayfayı yalnızca sorumlusu ya da yöneticiler gözden geçirebilir");
  const at = new Date().toISOString();
  await writePage({ ...page, reviewedAt: at, reviewedById: me.id, staleNotifiedAt: undefined });
  refresh();
  return { ok: true, at };
}

/* ─── Yönetici: gerekli sayfa, sorumlu, imza yenileme ───── */

const metaSchema = z.object({
  pageId: ID,
  required: z.boolean().optional(),
  ownerId: z.string().max(36).nullable().optional(),
});

export async function setPageMeta(input: unknown): Promise<{ ok: true } | Fail> {
  const a = await actor();
  if ("error" in a) return fail(a.error!);
  const me = a.user;
  if (!canManage(me)) return fail("Bunu yalnızca patron ve müdür değiştirebilir");
  const p = metaSchema.safeParse(input);
  if (!p.success) return fail("Geçersiz istek");
  const page = await findPage(p.data.pageId);
  if (!page || page.archived) return fail("Sayfa bulunamadı");
  const people = await activePeople();
  let next = { ...page };
  if (p.data.ownerId !== undefined) {
    if (p.data.ownerId && !people.some((x) => x.id === p.data.ownerId)) return fail("Kişi bulunamadı");
    next.ownerId = p.data.ownerId ?? undefined;
  }
  if (p.data.required !== undefined) next.required = p.data.required;
  next = { ...next, updatedAt: page.updatedAt };
  await writePage(next);

  if (p.data.required && !page.required) {
    await notify(
      people.map((x) => x.id).filter((id) => id !== me.id),
      { title: `Okunması gerekli: “${page.title}”`, body: "Sonunda imzan isteniyor.", href: hrefOf(page.id) },
    );
  }
  if (next.ownerId && next.ownerId !== page.ownerId && next.ownerId !== me.id) {
    await notify([next.ownerId], {
      title: `“${page.title}” sayfasının sorumlusu artık sensin`,
      body: "Sorular sana gelecek; ara ara gözden geçirmeyi unutma.",
      href: hrefOf(page.id),
    });
  }
  refresh();
  return { ok: true };
}

export async function resetSignatures(input: unknown): Promise<{ ok: true; epoch: number } | Fail> {
  const a = await actor();
  if ("error" in a) return fail(a.error!);
  const me = a.user;
  if (!canManage(me)) return fail("İmzaları yalnızca patron ve müdür yenileyebilir");
  const p = z.object({ pageId: ID }).safeParse(input);
  if (!p.success) return fail("Geçersiz istek");
  const page = await findPage(p.data.pageId);
  if (!page || page.archived) return fail("Sayfa bulunamadı");
  if (!page.required) return fail("Bu sayfa imza istemiyor");
  const next = { ...page, signEpoch: page.signEpoch + 1 };
  await writePage(next);
  await notifyResign(next, me.id);
  refresh();
  return { ok: true, epoch: next.signEpoch };
}

/** İmzalamayanlara hatırlatma (yalnızca yöneticinin görebildiği kişiler) */
export async function remindUnsigned(input: unknown): Promise<{ ok: true; count: number } | Fail> {
  const a = await actor();
  if ("error" in a) return fail(a.error!);
  const me = a.user;
  if (!canManage(me)) return fail("Bunu yalnızca patron ve müdür yapabilir");
  const p = z.object({ pageId: ID }).safeParse(input);
  if (!p.success) return fail("Geçersiz istek");
  const page = await findPage(p.data.pageId);
  if (!page || page.archived || !page.required) return fail("Sayfa bulunamadı");
  const signed = new Set(
    (await listSignatures({ pageId: page.id })).filter((s) => s.epoch === page.signEpoch).map((s) => s.userId),
  );
  const targets = reportPeople(me, await activePeople())
    .map((x) => x.id)
    .filter((id) => id !== me.id && !signed.has(id));
  await notify(targets, {
    title: `“${page.title}” imzanı bekliyor`,
    body: `${first(me.name)} hatırlatıyor: okuyup sonunda imzalar mısın?`,
    href: hrefOf(page.id),
  });
  return { ok: true, count: targets.length };
}

/** Sayfayı kaldır / geri getir (arşiv; geçmişi silinmez) */
export async function archivePage(input: unknown): Promise<{ ok: true } | Fail> {
  const a = await actor();
  if ("error" in a) return fail(a.error!);
  const me = a.user;
  if (!canManage(me)) return fail("Sayfaları yalnızca patron ve müdür kaldırabilir");
  const p = z.object({ pageId: ID, archived: z.boolean() }).safeParse(input);
  if (!p.success) return fail("Geçersiz istek");
  const page = await findPage(p.data.pageId);
  if (!page) return fail("Sayfa bulunamadı");
  if (!p.data.archived && !(await listSections()).some((s) => s.id === page.sectionId)) return fail("Bölümü artık yok");
  await writePage({ ...page, archived: p.data.archived || undefined });
  refresh();
  return { ok: true };
}

/* ─── Bölümler ──────────────────────────────────────────── */

const sectionSchema = z.object({
  id: ID.optional(),
  title: z.string().trim().min(2, "Bölüm adı en az 2 harf").max(SECTION_MAX, "Bölüm adı çok uzun"),
  emoji: z.string().trim().min(1).max(16),
});

export async function saveSection(input: unknown): Promise<{ ok: true; id: string } | Fail> {
  const a = await actor();
  if ("error" in a) return fail(a.error!);
  const p = sectionSchema.safeParse(input);
  if (!p.success) return fail(p.error.issues[0]?.message ?? "Geçersiz bölüm");
  const title = clean(p.data.title);
  // Emoji alanına yalnızca kısa bir simge: harf/rakam girilmez
  const emoji = [...clean(p.data.emoji)].slice(0, 2).join("");
  if (!emoji || /[\p{L}\p{N}<>]/u.test(emoji)) return fail("Simge olarak bir emoji seç");
  const list = await listSections();
  if (p.data.id) {
    const cur = list.find((s) => s.id === p.data.id);
    if (!cur) return fail("Bölüm bulunamadı");
    await upsertSection({ ...cur, title, emoji });
    refresh();
    return { ok: true, id: cur.id };
  }
  if (list.length >= 30) return fail("En fazla 30 bölüm olabilir");
  const base = slugify(title).slice(0, 40) || "bolum";
  const id = list.some((s) => s.id === base) ? `${base}-${randomUUID().slice(0, 4)}` : base;
  await upsertSection({ id, title, emoji, order: Math.max(-1, ...list.map((s) => s.order)) + 1 });
  refresh();
  return { ok: true, id };
}

export async function deleteSection(input: unknown): Promise<{ ok: true } | Fail> {
  const a = await actor();
  if ("error" in a) return fail(a.error!);
  if (!canManage(a.user)) return fail("Bölümleri yalnızca patron ve müdür kaldırabilir");
  const p = z.object({ id: ID }).safeParse(input);
  if (!p.success) return fail("Geçersiz istek");
  if ((await listPages()).some((x) => x.sectionId === p.data.id))
    return fail("Önce bölümdeki sayfaları taşı ya da kaldır");
  await removeSection(p.data.id);
  refresh();
  return { ok: true };
}

/* ─── Yeni gelen rotası ─────────────────────────────────── */

export async function setOnboarding(input: unknown): Promise<{ ok: true } | Fail> {
  const a = await actor();
  if ("error" in a) return fail(a.error!);
  if (!canManage(a.user)) return fail("Rotayı yalnızca patron ve müdür düzenleyebilir");
  const p = z.object({ ids: z.array(ID).max(30) }).safeParse(input);
  if (!p.success) return fail("Geçersiz istek");
  const ids = [...new Set(p.data.ids)];
  const pages = await listPages();
  if (ids.some((id) => !pages.some((x) => x.id === id))) return fail("Sayfa bulunamadı");
  for (const page of pages) {
    const i = ids.indexOf(page.id);
    const onboarding = i >= 0;
    const onboardingOrder = onboarding ? i + 1 : 0;
    if (page.onboarding !== onboarding || page.onboardingOrder !== onboardingOrder)
      await writePage({ ...page, onboarding, onboardingOrder });
  }
  refresh();
  return { ok: true };
}

/* ─── Kararlardan kurala ────────────────────────────────── */

const decisionSchema = z.object({
  pageId: ID,
  decision: z.object({
    id: ID,
    text: z.string().trim().min(3).max(400),
    threadId: z.string().max(80).optional(),
    messageId: z.string().max(120).optional(),
    memberIds: z.array(z.string().max(36)).max(200).optional(),
    authorId: z.string().max(36),
    decidedAt: z.string().max(40),
  }),
});

export async function addDecisionRule(input: unknown): Promise<{ ok: true; title: string } | Fail> {
  const a = await actor();
  if ("error" in a) return fail(a.error!);
  const me = a.user;
  const p = decisionSchema.safeParse(input);
  if (!p.success) return fail("Geçersiz karar");
  const { pageId, decision: d } = p.data;
  const page = await findPage(pageId);
  if (!page || page.archived) return fail("Sayfa bulunamadı");
  if (page.refs[d.id] || page.body.includes(`(karar:${d.id})`))
    return fail(`Bu karar zaten “${page.title}” sayfasında`);
  // Konuşmadan gelen bir kararı yalnızca konuşmanın üyesi ekleyebilir (bağlantı onu göstermesin diye)
  if (d.threadId && d.memberIds && !d.memberIds.includes(me.id)) return fail("Bu karara ulaşamıyorsun");
  const text = clean(d.text)
    .replace(/\s+/g, " ")
    .replace(/\(karar:[^)]*\)/g, "")
    .trim();
  if (text.length < 3) return fail("Geçersiz karar");
  const body = `${page.body.replace(/\s+$/, "")}\n\n§ ${text} (karar:${d.id})`;
  if (body.length > BODY_MAX) return fail("Sayfa çok uzun; kararı başka bir sayfaya ekle");
  const decidedAt = Number.isNaN(Date.parse(d.decidedAt))
    ? new Date().toISOString()
    : new Date(d.decidedAt).toISOString();
  const withRef: HbPage = {
    ...page,
    refs: {
      ...page.refs,
      [d.id]: {
        threadId: d.threadId,
        messageId: d.messageId,
        memberIds: d.memberIds,
        authorId: d.authorId,
        decidedAt,
      },
    },
  };
  const saved = await commitVersion(withRef, page.version, {
    title: page.title,
    body,
    note: "Karar eklendi",
    kind: "decision",
    authorId: me.id,
  });
  if (!saved) return conflict((await findPage(page.id)) ?? page, me.id);
  await writeRead({ pageId: saved.id, userId: me.id, version: saved.version, at: new Date().toISOString() });
  await notifyReaders(saved, me.id, `${first(me.name)} bir kararı kural olarak ekledi: “${text.slice(0, 80)}”`);
  refresh();
  return { ok: true, title: saved.title };
}

/** Karar eklenebilecek sayfalar (seçici için; sohbet ve proje sayfasından çağrılır) */
export async function handbookTargets(): Promise<
  | {
      ok: true;
      sections: { id: string; title: string; emoji: string }[];
      pages: { id: string; title: string; sectionId: string }[];
    }
  | Fail
> {
  const s = await getSession();
  if (!s) return fail("Oturum yok");
  if (!(await getModules()).elkitabi) return fail("El kitabı modülü kapalı");
  const [sections, pages] = await Promise.all([listSections(), listPages()]);
  return {
    ok: true,
    sections: sections.map(({ id, title, emoji }) => ({ id, title, emoji })),
    pages: pages.sort((x, y) => x.order - y.order).map(({ id, title, sectionId }) => ({ id, title, sectionId })),
  };
}

/* ─── Şirket ayarı (Ayarlar › Çalışma saatleri) ─────────── */

export async function saveStaleMonths(input: unknown): Promise<{ ok: true } | Fail> {
  const a = await actor();
  if ("error" in a) return fail(a.error!);
  if (a.user.role !== "OWNER") return fail("Bunu yalnızca patron değiştirebilir");
  const p = z
    .number()
    .refine((x): x is StaleMonths => (STALE_OPTIONS as readonly number[]).includes(x))
    .safeParse(input);
  if (!p.success) return fail("Geçersiz süre");
  await setStaleMonths(p.data as StaleMonths, a.user.id);
  refresh();
  return { ok: true };
}

/**
 * Karşılama bitince nereye: el kitabının yeni gelen rotası bitmemişse oraya, yoksa panele.
 * (Modül kapalıysa ya da rota boşsa panel.)
 */
export async function welcomeNext(): Promise<string> {
  const s = await getSession();
  if (!s || s.impersonatedBy) return "/panel";
  if (!(await getModules()).elkitabi) return "/panel";
  const route = (await listPages()).filter((p) => p.onboarding);
  if (!route.length) return "/panel";
  const read = new Set((await readsOf(s.user.id)).map((r) => r.pageId));
  return route.every((p) => read.has(p.id)) ? "/panel" : "/el-kitabi?rota=1";
}
