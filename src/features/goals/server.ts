import "server-only";
import { randomUUID } from "node:crypto";
import { isDemo } from "@/server/auth/auth";
import { demo } from "@/server/auth/demo";
import { db, hasDatabase } from "@/server/db";
import { branches as allBranches, buildMockData } from "@/server/mock/data";
import { activePeople } from "@/features/expenses/server";
import { withProgress } from "@/features/projects/progress";
import type { PageContext } from "@/server/repo";
import { canCreateIn, canEditGoal, canNoteGoal, canSeeGoal, canUpdateResult, type Actor } from "./rules";
import {
  goalPercent,
  isPeriod,
  periodOf,
  resultPercent,
  shiftPeriod,
  type Checkin,
  type Goal,
  type GoalView,
  type KeyResult,
  type Mood,
  type ResultKind,
} from "./types";

/*
 * Hedefler — sunucu tarafı.
 *
 * Veritabanı varsa goal / goal_result / goal_checkin tabloları; yoksa (demo modu) bellek (globalThis;
 * sunucu yeniden başlayınca örnek hedeflere döner). Kim neyi görür burada, SUNUCUDA süzülür:
 * çalışanın tarayıcısına başka şubenin hedefi hiç gitmez.
 *
 * Projeler henüz veritabanında değil (Aşama 3): projeye bağlı anahtar sonucun ilerlemesi örnek veriden
 * (buildMockData) hesaplanır; projeler tabloya taşınınca burası proje sorgusuna döner.
 */

export { activePeople };

type Store = { goals: Goal[]; checkins: Checkin[]; v?: number };
const g = globalThis as unknown as { __gunceGoals?: Store };
const SEED_V = 1;

/* ─── Örnek veri (demo) ─────────────────────────────────── */

function seed(): Store {
  const now = new Date();
  const cur = periodOf(now);
  const prev = shiftPeriod(cur, -1);
  const next = shiftPeriod(cur, 1);
  const day = 86_400_000;
  const ago = (n: number) => new Date(now.getTime() - n * day).toISOString();
  let n = 0;
  const id = (p: string) => `${p}-${++n}`;
  const R = (r: Omit<KeyResult, "id">): KeyResult => ({ id: id("kr"), ...r });
  const G = (gl: Omit<Goal, "id" | "createdById" | "createdAt"> & { createdAt?: string }): Goal => ({
    id: id("goal"),
    createdById: gl.branchId === "nev" ? "u-mgr" : "u-owner",
    createdAt: gl.createdAt ?? ago(80),
    ...gl,
  });

  const goals: Goal[] = [
    // ── Bu dönem ──
    G({
      period: cur,
      title: "Müşteri memnuniyetini yükselt",
      why: "Bizi tavsiye eden müşteri, en ucuz satış ekibidir.",
      branchId: null,
      ownerId: "u-owner",
      results: [
        R({
          title: "Memnuniyet puanı",
          kind: "NUMBER",
          start: 7.2,
          target: 8.5,
          current: 8.1,
          unit: "puan",
          ownerId: "u-owner",
        }),
        R({
          title: "Destek yanıt süresi",
          kind: "NUMBER",
          start: 12,
          target: 4,
          current: 5,
          unit: "saat",
          ownerId: "u-mgr",
        }),
        R({ title: "Her müşteriyle yüz yüze görüşme turu", kind: "CHECK", done: true, ownerId: "u-owner" }),
      ],
    }),
    G({
      period: cur,
      title: "Yeni 20 müşteri kazan",
      why: "Yıl sonunda iki şubenin de kendi ayakları üstünde durması için.",
      branchId: null,
      ownerId: "u-owner",
      results: [
        R({
          title: "Yeni müşteri",
          kind: "NUMBER",
          start: 0,
          target: 20,
          current: 17,
          unit: "müşteri",
          ownerId: "u-owner",
        }),
        R({
          title: "Aylık yinelenen gelir",
          kind: "NUMBER",
          start: 180_000,
          target: 240_000,
          current: 226_000,
          unit: "₺",
          ownerId: "u-owner",
        }),
      ],
    }),
    G({
      period: cur,
      title: "Bayi Portalı'nı yayına al",
      why: "Bayiler siparişi telefonla değil, portaldan versin.",
      branchId: "nev",
      ownerId: "u-mgr",
      results: [
        R({ title: "Bayi Portalı tamamlansın", kind: "PROJECT", projectId: "bayi-portali", ownerId: "u-elif" }),
        R({ title: "İlk 5 bayi pilot kullanımda", kind: "CHECK", done: false, ownerId: "u-ahmet" }),
        R({
          title: "Sipariş ekranı hata oranı",
          kind: "NUMBER",
          start: 8,
          target: 2,
          current: 4,
          unit: "%",
          ownerId: "u-selin",
        }),
      ],
    }),
    G({
      period: cur,
      title: "Mobil Sipariş mağazalarda",
      branchId: "nev",
      ownerId: "u-burak",
      results: [
        R({ title: "Mobil Sipariş tamamlansın", kind: "PROJECT", projectId: "mobil-siparis", ownerId: "u-burak" }),
        R({ title: "Play Store'da yayında", kind: "CHECK", done: true, ownerId: "u-burak" }),
        R({ title: "App Store incelemesi geçti", kind: "CHECK", done: false, ownerId: "u-burak" }),
      ],
    }),
    G({
      period: cur,
      title: "El kitabını herkes okusun",
      why: "Yeni gelen biri soruyu kimseye sormadan cevabı bulabilsin.",
      branchId: null,
      ownerId: "u-mgr",
      celebratedAt: ago(9),
      results: [
        R({ title: "Yeni gelen rotası yazıldı", kind: "CHECK", done: true, ownerId: "u-mgr" }),
        R({ title: "Kod inceleme kuralları yazıldı", kind: "CHECK", done: true, ownerId: "u-can" }),
        R({ title: "İmzalayan kişi", kind: "NUMBER", start: 0, target: 8, current: 8, unit: "kişi", ownerId: "u-mgr" }),
      ],
    }),
    G({
      period: cur,
      title: "Antalya'da bayi ziyaretleri",
      why: "Bölgedeki bayileri tek tek tanımadan büyüyemeyiz.",
      branchId: "ant",
      ownerId: "u-owner",
      results: [
        R({
          title: "Ziyaret edilen bayi",
          kind: "NUMBER",
          start: 0,
          target: 10,
          current: 4,
          unit: "adet",
          ownerId: "u-owner",
        }),
      ],
    }),

    // ── Gelecek dönem (planlanıyor) ──
    G({
      period: next,
      title: "Herkes Günce'de",
      why: "Raporlar, izinler, kararlar tek yerde dursun; AnyDesk'e gerek kalmasın.",
      branchId: null,
      ownerId: "u-owner",
      createdAt: ago(3),
      results: [
        R({
          title: "Her gün rapor yazan kişi",
          kind: "NUMBER",
          start: 0,
          target: 8,
          current: 0,
          unit: "kişi",
          ownerId: "u-mgr",
        }),
        R({ title: "Eski Excel takibi kapatıldı", kind: "CHECK", done: false, ownerId: "u-owner" }),
      ],
    }),
    G({
      period: next,
      title: "Kasa Pro v3'ü 30 mağazaya kur",
      branchId: "nev",
      ownerId: "u-mgr",
      createdAt: ago(2),
      results: [
        R({ title: "Kasa Pro v3 tamamlansın", kind: "PROJECT", projectId: "kasa-pro", ownerId: "u-ahmet" }),
        R({
          title: "Kurulan mağaza",
          kind: "NUMBER",
          start: 0,
          target: 30,
          current: 0,
          unit: "adet",
          ownerId: "u-mgr",
        }),
      ],
    }),
    G({
      period: next,
      title: "Yeni 25 müşteri",
      branchId: null,
      ownerId: "u-owner",
      createdAt: ago(2),
      results: [
        R({
          title: "Yeni müşteri",
          kind: "NUMBER",
          start: 0,
          target: 25,
          current: 0,
          unit: "müşteri",
          ownerId: "u-owner",
        }),
      ],
    }),

    // ── Geçen dönem (arşiv) ──
    G({
      period: prev,
      title: "Kasa Pro v2 bakımını kapat",
      branchId: "nev",
      ownerId: "u-mgr",
      createdAt: ago(170),
      celebratedAt: ago(100),
      results: [
        R({
          title: "Açık hata kaydı",
          kind: "NUMBER",
          start: 46,
          target: 0,
          current: 0,
          unit: "adet",
          ownerId: "u-selin",
        }),
        R({ title: "Son sürüm mağazalarda", kind: "CHECK", done: true, ownerId: "u-ahmet" }),
      ],
    }),
    G({
      period: prev,
      title: "Mobil Sipariş'in ilk sürümü",
      branchId: "nev",
      ownerId: "u-burak",
      createdAt: ago(170),
      celebratedAt: ago(95),
      results: [R({ title: "Deneme sürümü 3 restoranda", kind: "CHECK", done: true, ownerId: "u-burak" })],
    }),
    G({
      period: prev,
      title: "Yeni 15 müşteri",
      branchId: null,
      ownerId: "u-owner",
      createdAt: ago(170),
      results: [
        R({
          title: "Yeni müşteri",
          kind: "NUMBER",
          start: 0,
          target: 15,
          current: 11,
          unit: "müşteri",
          ownerId: "u-owner",
        }),
      ],
    }),
  ];

  const byTitle = (t: string) => goals.find((x) => x.title === t)!;
  const C = (
    t: string,
    daysAgo: number,
    userId: string,
    mood: Mood,
    note?: string,
    r?: { title: string; value?: number; done?: boolean },
  ): Checkin => {
    const gl = byTitle(t);
    const res = r ? gl.results.find((x) => x.title === r.title) : undefined;
    return {
      id: id("ci"),
      goalId: gl.id,
      resultId: res?.id,
      userId,
      at: ago(daysAgo),
      value: r?.value,
      done: r?.done,
      mood,
      note,
    };
  };

  const checkins: Checkin[] = [
    C("Müşteri memnuniyetini yükselt", 62, "u-owner", "ON", "Anket gönderildi, ilk dönüşler iyi.", {
      title: "Memnuniyet puanı",
      value: 7.6,
    }),
    C("Müşteri memnuniyetini yükselt", 30, "u-mgr", "RISK", "Destek kuyruğu bir hafta uzadı; nöbet listesi kurduk.", {
      title: "Destek yanıt süresi",
      value: 9,
    }),
    C(
      "Müşteri memnuniyetini yükselt",
      14,
      "u-owner",
      "ON",
      "Görüşme turu bitti. En çok istenen: toplu fiyat güncelleme.",
      { title: "Her müşteriyle yüz yüze görüşme turu", done: true },
    ),
    C("Müşteri memnuniyetini yükselt", 4, "u-mgr", "ON", "Nöbet listesi işe yaradı.", {
      title: "Destek yanıt süresi",
      value: 5,
    }),
    C("Yeni 20 müşteri kazan", 45, "u-owner", "ON", undefined, { title: "Yeni müşteri", value: 9 }),
    C("Yeni 20 müşteri kazan", 6, "u-owner", "ON", "Fuar dönüşü üç sözleşme imzalandı 🎉", {
      title: "Yeni müşteri",
      value: 17,
    }),
    C("Bayi Portalı'nı yayına al", 40, "u-mgr", "ON", "Analiz bitti, yetkilendirme başladı."),
    C("Bayi Portalı'nı yayına al", 18, "u-selin", "RISK", "Sipariş ekranında tarayıcıya özel hatalar çıktı.", {
      title: "Sipariş ekranı hata oranı",
      value: 6,
    }),
    C("Bayi Portalı'nı yayına al", 3, "u-selin", "RISK", "Hata oranı düşüyor ama pilot bayiler hâlâ bekliyor.", {
      title: "Sipariş ekranı hata oranı",
      value: 4,
    }),
    C("Mobil Sipariş mağazalarda", 11, "u-burak", "ON", "Play Store'da yayında!", {
      title: "Play Store'da yayında",
      done: true,
    }),
    C(
      "Mobil Sipariş mağazalarda",
      2,
      "u-burak",
      "RISK",
      "App Store ekran görüntüleri yüzünden geri döndü, düzeltip yeniden gönderdim.",
    ),
    C("El kitabını herkes okusun", 20, "u-can", "ON", undefined, {
      title: "Kod inceleme kuralları yazıldı",
      done: true,
    }),
    C("El kitabını herkes okusun", 9, "u-mgr", "ON", "Son imza da geldi. Teşekkürler herkese!", {
      title: "İmzalayan kişi",
      value: 8,
    }),
    C("Antalya'da bayi ziyaretleri", 35, "u-owner", "ON", undefined, { title: "Ziyaret edilen bayi", value: 2 }),
    C("Antalya'da bayi ziyaretleri", 8, "u-owner", "OFF", "Fuar haftası ziyaretleri erteledi. Ocak'a sarkacak gibi.", {
      title: "Ziyaret edilen bayi",
      value: 4,
    }),
    C("Yeni 15 müşteri", 95, "u-owner", "OFF", "11'de kaldık; yaz durgunluğu. Hedefi bu çeyreğe taşıdık.", {
      title: "Yeni müşteri",
      value: 11,
    }),
    C("Kasa Pro v2 bakımını kapat", 100, "u-selin", "ON", "Son hata da kapandı.", {
      title: "Açık hata kaydı",
      value: 0,
    }),
  ];
  return { goals, checkins, v: SEED_V };
}

function memory(): Store {
  const s = g.__gunceGoals;
  if (!s || s.v !== SEED_V) return (g.__gunceGoals = seed());
  return s;
}

/* ─── Satır dönüşümü (veritabanı) ───────────────────────── */

type ResultRow = {
  id: string;
  order: number;
  title: string;
  kind: string;
  ownerId: string | null;
  projectId: string | null;
  start: number | null;
  target: number | null;
  current: number | null;
  unit: string | null;
  done: boolean;
};
type GoalRow = {
  id: string;
  period: string;
  title: string;
  why: string | null;
  branchId: string | null;
  ownerId: string;
  createdById: string;
  celebratedAt: Date | null;
  createdAt: Date;
  results: ResultRow[];
};
const u = <T>(v: T | null): T | undefined => (v === null ? undefined : v);
const fromRow = (r: GoalRow): Goal => ({
  id: r.id,
  period: r.period,
  title: r.title,
  why: u(r.why),
  branchId: r.branchId,
  ownerId: r.ownerId,
  createdById: r.createdById,
  createdAt: r.createdAt.toISOString(),
  celebratedAt: r.celebratedAt?.toISOString(),
  results: [...r.results]
    .sort((a, b) => a.order - b.order)
    .map((x) => ({
      id: x.id,
      title: x.title,
      kind: x.kind as ResultKind,
      ownerId: u(x.ownerId),
      projectId: u(x.projectId),
      start: u(x.start),
      target: u(x.target),
      current: u(x.current),
      unit: u(x.unit),
      done: x.done,
    })),
});

/* ─── Kayıtlar (süzülmemiş! yalnızca sunucu içinde) ─────── */

export async function listGoals(where?: { period?: string }): Promise<Goal[]> {
  if (!hasDatabase) return memory().goals.filter((x) => !where?.period || x.period === where.period);
  const rows = await db().goal.findMany({
    where: where?.period ? { period: where.period } : undefined,
    include: { results: true },
    orderBy: { createdAt: "asc" },
  });
  return rows.map(fromRow);
}

/** Hedefi olan dönemler (yeniden eskiye) */
export async function listPeriods(): Promise<string[]> {
  if (!hasDatabase) return [...new Set(memory().goals.map((x) => x.period))].sort().reverse();
  const rows = await db().goal.findMany({
    distinct: ["period"],
    select: { period: true },
    orderBy: { period: "desc" },
  });
  return rows.map((r) => r.period);
}

export async function findGoal(id: string): Promise<Goal | null> {
  if (!hasDatabase) return memory().goals.find((x) => x.id === id) ?? null;
  const r = await db().goal.findUnique({ where: { id }, include: { results: true } });
  return r ? fromRow(r) : null;
}

export async function saveGoal(goal: Goal): Promise<Goal> {
  if (!hasDatabase) {
    const list = memory().goals;
    const i = list.findIndex((x) => x.id === goal.id);
    if (i >= 0) list[i] = goal;
    else list.push(goal);
    return goal;
  }
  const data = {
    period: goal.period,
    title: goal.title,
    why: goal.why ?? null,
    branchId: goal.branchId,
    ownerId: goal.ownerId,
    celebratedAt: goal.celebratedAt ? new Date(goal.celebratedAt) : null,
  };
  const results = goal.results.map((r, order) => ({
    id: r.id,
    order,
    title: r.title,
    kind: r.kind,
    ownerId: r.ownerId ?? null,
    projectId: r.projectId ?? null,
    start: r.start ?? null,
    target: r.target ?? null,
    current: r.current ?? null,
    unit: r.unit ?? null,
    done: !!r.done,
  }));
  await db().$transaction([
    db().goal.upsert({
      where: { id: goal.id },
      create: { id: goal.id, createdById: goal.createdById, ...data },
      update: data,
    }),
    db().goalResult.deleteMany({ where: { goalId: goal.id, id: { notIn: results.map((r) => r.id) } } }),
    ...results.map((r) =>
      db().goalResult.upsert({ where: { id: r.id }, create: { goalId: goal.id, ...r }, update: r }),
    ),
  ]);
  return (await findGoal(goal.id))!;
}

export async function deleteGoal(id: string) {
  if (!hasDatabase) {
    const s = memory();
    s.goals = s.goals.filter((x) => x.id !== id);
    s.checkins = s.checkins.filter((c) => c.goalId !== id);
    return;
  }
  await db().goal.delete({ where: { id } });
}

export async function listCheckins(goalIds: string[]): Promise<Checkin[]> {
  if (!goalIds.length) return [];
  if (!hasDatabase)
    return memory()
      .checkins.filter((c) => goalIds.includes(c.goalId))
      .sort((a, b) => b.at.localeCompare(a.at));
  const rows = await db().goalCheckin.findMany({
    where: { goalId: { in: goalIds } },
    orderBy: { createdAt: "desc" },
  });
  return rows.map((r) => ({
    id: r.id,
    goalId: r.goalId,
    resultId: u(r.resultId),
    userId: r.userId,
    at: r.createdAt.toISOString(),
    value: u(r.value),
    done: u(r.done),
    mood: r.mood as Mood,
    note: u(r.note),
  }));
}

export async function addCheckin(c: Checkin) {
  if (!hasDatabase) {
    memory().checkins.unshift(c);
    return;
  }
  await db().goalCheckin.create({
    data: {
      id: c.id,
      goalId: c.goalId,
      resultId: c.resultId ?? null,
      userId: c.userId,
      value: c.value ?? null,
      done: c.done ?? null,
      mood: c.mood,
      note: c.note ?? null,
      createdAt: new Date(c.at),
    },
  });
}

/* ─── Projeler (ilerleme) ───────────────────────────────── */

export type ProjectInfo = { id: string; name: string; color: number; customColor?: string; percent: number | null };

/** Tüm projelerin ilerlemesi (hedef şirket genelinde olabilir; bakanın kapsamı dışındaki proje bağlantısız gösterilir) */
export function projectInfo(now: string): Map<string, ProjectInfo> {
  const d = buildMockData(new Date(now));
  return new Map(
    d.projects.map((p) => {
      const w = withProgress(p, d.tasks, now);
      return [p.id, { id: p.id, name: p.name, color: p.color, customColor: p.customColor, percent: w.progress }];
    }),
  );
}

/* ─── Görünüm ───────────────────────────────────────────── */

export function viewOf(
  goal: Goal,
  checkins: Checkin[],
  actor: Actor,
  projects: Map<string, ProjectInfo>,
  linkable: Set<string>,
): GoalView {
  const results = goal.results.map((r) => {
    const p = r.projectId ? projects.get(r.projectId) : undefined;
    return {
      ...r,
      percent: resultPercent(r, p?.percent),
      project: p
        ? { id: p.id, name: p.name, color: p.color, customColor: p.customColor, linkable: linkable.has(p.id) }
        : undefined,
      canUpdate: canUpdateResult(goal, r, actor),
    };
  });
  const own = checkins.filter((c) => c.goalId === goal.id).sort((a, b) => b.at.localeCompare(a.at));
  return {
    ...goal,
    results,
    percent: goalPercent(results.map((r) => r.percent)),
    mood: own[0]?.mood ?? "ON",
    checkins: own,
    canEdit: canEditGoal(goal, actor),
    canNote: canNoteGoal(goal, actor),
  };
}

const actorOf = (v: { id: string; role: Actor["role"]; branchId: string }): Actor => ({
  id: v.id,
  role: v.role,
  branchId: v.branchId,
});

/**
 * Sayfa verisi: seçili dönemin, bakanın görebildiği hedefleri; düzenleme için kişi ve proje listeleri.
 * Çalışana başka şubenin hedefi ya da düzenleme listeleri gitmez.
 */
export async function getGoalsPage(ctx: PageContext, wanted?: string) {
  const { viewer, scope, users, now } = ctx;
  const actor = actorOf(viewer);
  const current = periodOf(now);
  const stored = await listPeriods();
  // Seçici: hedefi olan dönemler + bu dönem + gelecek dönem (plan yapılabilsin)
  const periods = [...new Set([shiftPeriod(current, 1), current, ...stored])].sort().reverse();
  const period = isPeriod(wanted) && periods.includes(wanted) ? wanted : current;

  const goals = (await listGoals({ period })).filter((x) => canSeeGoal(x, actor));
  const checkins = await listCheckins(goals.map((x) => x.id));
  const projects = projectInfo(now);
  const linkable = new Set(scope.projects.map((p) => p.id));
  const views = goals.map((x) => viewOf(x, checkins, actor, projects, linkable));

  const editor = viewer.role !== "EMPLOYEE";
  const branchList = allBranches
    .filter((b) => b.isActive && (viewer.role === "OWNER" || b.id === viewer.branchId))
    .map(({ id, name }) => ({ id, name }));
  // Avatarlar: görünen hedeflerdeki kişiler + (düzenleyebilenlere) seçilebilecek kişiler
  const shown = new Set(
    views.flatMap((v) => [v.ownerId, ...v.results.map((r) => r.ownerId ?? ""), ...v.checkins.map((c) => c.userId)]),
  );
  const people = users
    .filter((p) => shown.has(p.id) || (editor && (viewer.role === "OWNER" || p.branchId === viewer.branchId)))
    .map((p) => ({ id: p.id, name: p.name, title: p.title, avatar: p.avatar, branchId: p.branchId, role: p.role }));

  return {
    viewer: { id: viewer.id, name: viewer.name, role: viewer.role, branchId: viewer.branchId },
    viewOnly: scope.viewOnly,
    now,
    current,
    period,
    periods,
    goals: views,
    people,
    branches: branchList,
    /** Bakanın hedef koyabildiği kapsamlar (null = şirket geneli) */
    scopes: [null, ...branchList.map((b) => b.id)].filter((b) => canCreateIn(b, actor)),
    /** Anahtar sonuca bağlanabilecek projeler (yalnızca düzenleyebilene) */
    projects: editor
      ? scope.projects
          .filter((p) => p.status !== "DONE")
          .map((p) => ({ id: p.id, name: p.name, color: p.color, customColor: p.customColor }))
      : [],
  };
}

export type GoalsData = Awaited<ReturnType<typeof getGoalsPage>>;

/** Proje sayfasındaki küçük etiket: bu projeye bağlı, bakanın görebildiği güncel hedefler */
export async function goalsOfProject(projectId: string, actor: Actor, now: string) {
  const cur = periodOf(now);
  const list = [...(await listGoals({ period: cur })), ...(await listGoals({ period: shiftPeriod(cur, 1) }))];
  return list
    .filter((x) => canSeeGoal(x, actor) && x.results.some((r) => r.kind === "PROJECT" && r.projectId === projectId))
    .map((x) => ({ id: x.id, title: x.title, period: x.period }));
}

/* ─── Bildirimler ───────────────────────────────────────── */

export async function notify(userIds: string[], n: { title: string; body: string; href: string }) {
  const ids = [...new Set(userIds)];
  if (!ids.length) return;
  const now = new Date();
  if (isDemo) {
    const list = demo().notifications;
    for (const userId of ids) list.unshift({ id: randomUUID(), userId, type: "GOAL", ...n, createdAt: now });
    if (list.length > 300) list.length = 300;
    return;
  }
  await db().notification.createMany({
    data: ids.map((userId) => ({ id: randomUUID(), userId, type: "GOAL", ...n, createdAt: now })),
  });
}
