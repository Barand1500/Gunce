"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSession, viewOnlyBlock } from "@/server/auth/session";
import { getModules } from "@/server/modules";
import { pageContext } from "@/server/repo";
import { audienceOf, canCreateIn, canEditGoal, canNoteGoal, canSeeGoal, canUpdateResult, type Actor } from "./rules";
import {
  activePeople,
  addCheckin,
  deleteGoal as removeGoal,
  findGoal,
  goalsOfProject,
  listCheckins,
  notify,
  projectInfo,
  saveGoal as writeGoal,
  viewOf,
} from "./server";
import {
  isPeriod,
  MAX_RESULTS,
  NOTE_MAX,
  periodOf,
  RESULT_TITLE_MAX,
  shiftPeriod,
  TITLE_MAX,
  UNITS,
  WHY_MAX,
  type Checkin,
  type Goal,
  type GoalView,
  type KeyResult,
} from "./types";

/*
 * Hedefler eylemleri. Yetki HER ZAMAN burada, sunucuda denetlenir (bkz. rules.ts); arayüzde gizlemek
 * yalnızca kolaylıktır. Kimin yaptığı oturumdan gelir. Bakış modunda hiçbir eylem çalışmaz.
 */

type Fail = { ok: false; error: string };
const fail = (error: string): Fail => ({ ok: false, error });
const first = (name: string) => name.split(" ")[0];
const href = (g: Pick<Goal, "id" | "period">) => `/hedefler?donem=${g.period}&hedef=${g.id}`;

async function context() {
  const block = await viewOnlyBlock();
  if (block) return { error: block } as const;
  if (!(await getModules()).hedefler) return { error: "Hedefler modülü kapalı" } as const;
  if (!(await getSession())) return { error: "Oturum bulunamadı" } as const;
  const ctx = await pageContext();
  const actor: Actor = { id: ctx.viewer.id, role: ctx.viewer.role, branchId: ctx.viewer.branchId };
  return { ctx, actor } as const;
}

async function view(goal: Goal, actor: Actor, ctx: Awaited<ReturnType<typeof pageContext>>): Promise<GoalView> {
  const checkins = await listCheckins([goal.id]);
  return viewOf(goal, checkins, actor, projectInfo(ctx.now), new Set(ctx.scope.projects.map((p) => p.id)));
}

const refresh = () => {
  revalidatePath("/hedefler");
  revalidatePath("/projeler", "layout");
};

/* ─── Hedef koy / düzenle ───────────────────────────────── */

const idSchema = z.string().trim().min(1).max(64);
const numSchema = z.number().finite().min(-1e12).max(1e12);

const resultSchema = z.discriminatedUnion("kind", [
  z.object({
    id: idSchema.optional(),
    kind: z.literal("PROJECT"),
    title: z.string().trim().min(1, "Anahtar sonucun adı boş").max(RESULT_TITLE_MAX),
    ownerId: idSchema.optional(),
    projectId: idSchema,
  }),
  z.object({
    id: idSchema.optional(),
    kind: z.literal("NUMBER"),
    title: z.string().trim().min(1, "Anahtar sonucun adı boş").max(RESULT_TITLE_MAX),
    ownerId: idSchema.optional(),
    start: numSchema,
    target: numSchema,
    unit: z.string().refine((u) => UNITS.includes(u), "Geçersiz birim"),
  }),
  z.object({
    id: idSchema.optional(),
    kind: z.literal("CHECK"),
    title: z.string().trim().min(1, "Anahtar sonucun adı boş").max(RESULT_TITLE_MAX),
    ownerId: idSchema.optional(),
  }),
]);

const goalSchema = z.object({
  id: idSchema.optional(),
  period: z.string().refine(isPeriod, "Geçersiz dönem"),
  title: z.string().trim().min(2, "Hedefe bir ad ver").max(TITLE_MAX, `Ad en fazla ${TITLE_MAX} harf`),
  why: z.string().trim().max(WHY_MAX, `En fazla ${WHY_MAX} harf`).optional(),
  branchId: idSchema.nullable(),
  ownerId: idSchema,
  results: z
    .array(resultSchema)
    .min(1, "En az bir anahtar sonuç ekle")
    .max(MAX_RESULTS, `En fazla ${MAX_RESULTS} anahtar sonuç`),
});

export async function saveGoal(input: unknown): Promise<{ ok: true; goal: GoalView } | Fail> {
  const c = await context();
  if ("error" in c) return fail(c.error!);
  const { ctx, actor } = c;
  const parsed = goalSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Geçersiz hedef");
  const v = parsed.data;

  const prev = v.id ? await findGoal(v.id) : null;
  if (v.id && !prev) return fail("Hedef bulunamadı");
  if (prev && !canEditGoal(prev, actor)) return fail("Bu hedefi düzenleyemezsin");
  if (!canCreateIn(v.branchId, actor))
    return fail(v.branchId ? "Bu şubeye hedef koyamazsın" : "Şirket geneli hedefi yalnızca patron koyar");

  // Dönem: bu dönem ya da sonrası (geçmiş döneme yeni hedef konmaz; eski hedef kendi döneminde düzenlenebilir)
  const cur = periodOf(ctx.now);
  if (v.period < cur && v.period !== prev?.period) return fail("Geçmiş bir döneme hedef konamaz");
  if (v.period > shiftPeriod(cur, 4)) return fail("En fazla bir yıl sonrasına hedef konabilir");

  // Kişiler: hedefin kapsamından (şube hedefi → o şubenin kişileri + patron)
  const people = await activePeople();
  const inScope = (id: string) => {
    const p = people.find((x) => x.id === id);
    return !!p && (v.branchId === null || p.branchId === v.branchId || p.role === "OWNER");
  };
  if (!inScope(v.ownerId)) return fail("Sorumlu bu hedefin kapsamında değil");
  const projects = new Set(ctx.scope.projects.map((p) => p.id));

  const results: KeyResult[] = [];
  for (const r of v.results) {
    if (r.ownerId && !inScope(r.ownerId)) return fail(`“${r.title}” için seçilen kişi bu hedefin kapsamında değil`);
    const old = prev?.results.find((x) => x.id === r.id);
    const id = old ? old.id : randomUUID();
    if (r.kind === "PROJECT") {
      // Daha önce bağlanmış (bakanın artık görmediği) proje korunur; yenisi bakanın kapsamından olmalı
      if (!projects.has(r.projectId) && old?.projectId !== r.projectId) return fail("Bu projeye bağlanamazsın");
      results.push({ id, kind: "PROJECT", title: r.title, ownerId: r.ownerId, projectId: r.projectId });
    } else if (r.kind === "NUMBER") {
      if (r.start === r.target) return fail(`“${r.title}”: başlangıç ve hedef aynı olamaz`);
      // Güncel değer yalnızca güncellemeyle (check-in) değişir; düzenlemede korunur
      const current = old?.kind === "NUMBER" ? old.current : r.start;
      results.push({
        id,
        kind: "NUMBER",
        title: r.title,
        ownerId: r.ownerId,
        start: r.start,
        target: r.target,
        current,
        unit: r.unit || undefined,
      });
    } else {
      results.push({
        id,
        kind: "CHECK",
        title: r.title,
        ownerId: r.ownerId,
        done: old?.kind === "CHECK" ? !!old.done : false,
      });
    }
  }

  const goal: Goal = {
    id: prev?.id ?? randomUUID(),
    period: v.period,
    title: v.title,
    why: v.why || undefined,
    branchId: v.branchId,
    ownerId: v.ownerId,
    createdById: prev?.createdById ?? actor.id,
    createdAt: prev?.createdAt ?? new Date().toISOString(),
    celebratedAt: prev?.celebratedAt,
    results,
  };
  const saved = await writeGoal(goal);

  // Yeni sorumlular haber alır (kendisi hariç)
  const before = new Set([prev?.ownerId, ...(prev?.results.map((r) => r.ownerId) ?? [])]);
  const fresh = [...new Set([goal.ownerId, ...results.map((r) => r.ownerId)])].filter(
    (id): id is string => !!id && id !== actor.id && !before.has(id),
  );
  await notify(fresh, {
    title: `${first(ctx.viewer.name)} sana bir hedef verdi`,
    body: `“${goal.title}” — ${goal.ownerId === fresh[0] ? "hedefin sorumlusu sensin" : "bir anahtar sonuç senin"}.`,
    href: href(goal),
  });
  refresh();
  return { ok: true, goal: await view(saved, actor, ctx) };
}

export async function deleteGoal(id: unknown): Promise<{ ok: true } | Fail> {
  const c = await context();
  if ("error" in c) return fail(c.error!);
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return fail("Geçersiz hedef");
  const goal = await findGoal(parsed.data);
  if (!goal) return fail("Hedef bulunamadı");
  if (!canEditGoal(goal, c.actor)) return fail("Bu hedefi silemezsin");
  await removeGoal(goal.id);
  refresh();
  return { ok: true };
}

/* ─── Güncelleme (check-in) ─────────────────────────────── */

const checkinSchema = z.object({
  goalId: idSchema,
  resultId: idSchema.optional(),
  value: numSchema.optional(),
  done: z.boolean().optional(),
  mood: z.enum(["ON", "RISK", "OFF"]),
  note: z.string().trim().max(NOTE_MAX, `Not en fazla ${NOTE_MAX} harf`).optional(),
});

export async function checkIn(input: unknown): Promise<{ ok: true; goal: GoalView; summit: boolean } | Fail> {
  const c = await context();
  if ("error" in c) return fail(c.error!);
  const { ctx, actor } = c;
  const parsed = checkinSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Geçersiz güncelleme");
  const v = parsed.data;

  const goal = await findGoal(v.goalId);
  if (!goal || !canSeeGoal(goal, actor)) return fail("Hedef bulunamadı");
  const result = v.resultId ? goal.results.find((r) => r.id === v.resultId) : undefined;
  if (v.resultId && !result) return fail("Anahtar sonuç bulunamadı");
  if (result ? !canUpdateResult(goal, result, actor) : !canNoteGoal(goal, actor))
    return fail(result ? "Bu anahtar sonucun sorumlusu sen değilsin" : "Bu hedefe not düşemezsin");

  let value: number | undefined;
  let done: boolean | undefined;
  if (result?.kind === "NUMBER") {
    if (v.value === undefined) return fail("Yeni değeri yaz");
    value = v.value;
  } else if (result?.kind === "CHECK") {
    if (v.done === undefined) return fail("Yapıldı mı?");
    done = v.done;
  }
  if (!result && !v.note) return fail("Kısa bir not yaz");

  const before = viewOf(goal, [], actor, projectInfo(ctx.now), new Set()).percent;
  const next: Goal = {
    ...goal,
    results: goal.results.map((r) =>
      r.id !== result?.id
        ? r
        : r.kind === "NUMBER"
          ? { ...r, current: value }
          : r.kind === "CHECK"
            ? { ...r, done }
            : r,
    ),
  };
  const after = viewOf(next, [], actor, projectInfo(ctx.now), new Set()).percent;
  const summit = after >= 100 && before < 100 && !goal.celebratedAt;
  if (summit) next.celebratedAt = new Date().toISOString();
  if (result || summit) await writeGoal(next);

  const ci: Checkin = {
    id: randomUUID(),
    goalId: goal.id,
    resultId: result?.id,
    userId: actor.id,
    at: new Date().toISOString(),
    value,
    done,
    mood: v.mood,
    note: v.note || undefined,
  };
  await addCheckin(ci);

  if (summit) {
    const people = await activePeople();
    await notify(
      audienceOf(goal, people).filter((id) => id !== actor.id),
      { title: "Bir hedef zirvede 🏔️", body: `“${goal.title}” tamamlandı. Eline sağlık ekip!`, href: href(goal) },
    );
  } else if (goal.ownerId !== actor.id) {
    // Sorumlu, başkasının güncellemesinden haber alır
    await notify([goal.ownerId], {
      title: `${first(ctx.viewer.name)} hedefini güncelledi`,
      body: `“${goal.title}”${result ? ` · ${result.title}` : ""}${v.mood !== "ON" ? ` — ${v.mood === "RISK" ? "riskli" : "zor"} diyor` : ""}`,
      href: href(goal),
    });
  }
  refresh();
  return { ok: true, goal: await view(next, actor, ctx), summit };
}

/* ─── Proje sayfasındaki etiket ─────────────────────────── */

/** Bu projeye bağlı, bakanın görebildiği (bu ve gelecek dönemin) hedefleri. Yalnızca okur. */
export async function projectGoals(projectId: unknown): Promise<{ id: string; title: string; period: string }[]> {
  if (!(await getModules()).hedefler) return [];
  const s = await getSession();
  if (!s) return [];
  const parsed = idSchema.safeParse(projectId);
  if (!parsed.success) return [];
  return goalsOfProject(
    parsed.data,
    { id: s.user.id, role: s.user.role, branchId: s.user.branchId },
    new Date().toISOString(),
  );
}
