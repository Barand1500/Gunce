"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSession, viewOnlyBlock } from "@/server/auth/session";
import { getModules } from "@/server/modules";
import { clean, issues } from "./logic";
import { canAsk, canManage, recipientsOf, type Actor } from "./rules";
import {
  addTemplate,
  findSurvey,
  listTemplates,
  removeTemplate,
  notify,
  peopleNow,
  removeSurvey,
  responsesOf,
  respondentsOf,
  saveResponse,
  surveyList,
  upsertSurvey,
  type SurveyRow,
  type Tab,
} from "./server";
import {
  LIMITS,
  OTHER,
  effectiveStatus,
  isYmd,
  localYmd,
  optionsOf,
  type Answers,
  type Question,
  type Survey,
} from "./types";

/*
 * Anket eylemleri. Yetki ve doğrulama HER ZAMAN burada, sunucuda; arayüzde gizlemek yalnızca kolaylık.
 * Bakış modunda (patron başkasının gözünden bakarken) hiçbir eylem çalışmaz.
 */

type Fail = { ok: false; error: string };
const fail = (error: string): Fail => ({ ok: false, error });

async function actor(): Promise<{ user: Actor & { name: string } } | { error: string }> {
  const block = await viewOnlyBlock();
  if (block) return { error: block };
  if (!(await getModules()).anketler) return { error: "Anketler modülü kapalı" };
  const s = await getSession();
  if (!s) return { error: "Oturum bulunamadı" };
  return { user: { id: s.user.id, role: s.user.role, branchId: s.user.branchId, name: s.user.name } };
}

const refresh = (id?: string) => {
  revalidatePath("/anketler");
  if (id) revalidatePath(`/anketler/${id}`);
  revalidatePath("/panel");
};
const first = (name: string) => name.split(" ")[0];
const today = () => localYmd(new Date());

/* ─── Oluştur / kaydet / gönder ─────────────────────────── */

const idStr = z.string().trim().min(1).max(40);
const cond = z.discriminatedUnion("op", [
  z.object({ op: z.literal("is"), value: idStr }),
  z.object({ op: z.literal("includes"), value: idStr }),
  z.object({ op: z.literal("lte"), value: z.number().int().min(0).max(10) }),
  z.object({ op: z.literal("gte"), value: z.number().int().min(0).max(10) }),
  z.object({ op: z.literal("skipped") }),
]);
const question = z.object({
  id: idStr,
  kind: z.enum(["single", "multi", "yesno", "scale", "nps", "text"]),
  title: z.string().max(LIMITS.question, `Soru en fazla ${LIMITS.question} harf`),
  help: z.string().max(LIMITS.help).optional(),
  required: z.boolean(),
  options: z
    .array(z.object({ id: idStr, label: z.string().max(LIMITS.option, `Seçenek en fazla ${LIMITS.option} harf`) }))
    .max(LIMITS.options, `En fazla ${LIMITS.options} seçenek`)
    .optional(),
  other: z.boolean().optional(),
  look: z.enum(["face", "star"]).optional(),
  rules: z.array(z.object({ id: idStr, when: cond, goto: idStr })).max(LIMITS.rules),
  otherwise: idStr,
});
const audience = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("ALL") }),
  z.object({ kind: z.literal("BRANCH"), branchId: idStr }),
  z.object({ kind: z.literal("PEOPLE"), ids: z.array(idStr).max(500) }),
]);
const surveySchema = z.object({
  id: idStr.optional(),
  title: z.string().trim().max(LIMITS.title, `Ad en fazla ${LIMITS.title} harf`),
  intro: z.string().trim().max(LIMITS.intro, `Açıklama en fazla ${LIMITS.intro} harf`).optional(),
  questions: z.array(question).max(LIMITS.questions, `En fazla ${LIMITS.questions} soru`),
  audience,
  anonymous: z.boolean(),
  showResults: z.boolean(),
  closesOn: z.string().refine(isYmd, "Geçersiz tarih").optional(),
});

/** Sorudan, türüne uymayan alanları atar (ör. ölçekte seçenek, yazıda "Diğer") */
function tidy(q: z.infer<typeof question>): Question {
  const choice = q.kind === "single" || q.kind === "multi";
  return {
    id: q.id,
    kind: q.kind,
    title: q.title.trim(),
    help: q.help?.trim() || undefined,
    required: q.required,
    options: choice
      ? (q.options ?? []).map((o) => ({ id: o.id, label: o.label.trim() })).filter((o) => o.label)
      : undefined,
    other: choice ? !!q.other : undefined,
    look: q.kind === "scale" ? (q.look ?? "face") : undefined,
    rules: q.rules,
    otherwise: q.otherwise,
  };
}

export async function saveSurvey(
  input: unknown,
  send: boolean,
): Promise<{ ok: true; id: string; sentTo?: number } | Fail> {
  const a = await actor();
  if ("error" in a) return fail(a.error);
  const parsed = surveySchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Geçersiz anket");
  const v = parsed.data;
  const people = await peopleNow();

  let prev: Survey | null = null;
  if (v.id) {
    prev = await findSurvey(v.id);
    if (!prev || prev.authorId !== a.user.id) return fail("Bu anketi düzenleyemezsin");
    if (prev.status !== "DRAFT") return fail("Gönderilmiş anket değiştirilemez");
  }
  const questions = v.questions.map(tidy);
  const draft: Survey = {
    id: prev?.id ?? randomUUID(),
    title: v.title,
    intro: v.intro || undefined,
    authorId: a.user.id,
    audience: v.audience.kind === "PEOPLE" ? { kind: "PEOPLE", ids: [...new Set(v.audience.ids)] } : v.audience,
    anonymous: v.anonymous,
    showResults: v.showResults,
    closesOn: v.closesOn,
    status: "DRAFT",
    questions,
    createdAt: prev?.createdAt ?? new Date().toISOString(),
  };

  // Taslak da kitle kuralına uymalı (sonradan gönderilince sürpriz olmasın)
  const deny = canAsk(a.user, draft.audience, people);
  if (deny) return fail(deny);
  if (draft.closesOn && draft.closesOn < today()) return fail("Son gün bugünden önce olamaz");

  if (!send) {
    if (!draft.title) draft.title = "Adsız anket";
    await upsertSurvey(draft);
    refresh(draft.id);
    return { ok: true, id: draft.id };
  }

  const errors = issues(draft).filter((i) => i.level === "error");
  if (errors.length) return fail(errors[0].text);
  const recips = recipientsOf(draft, people);
  if (!recips.length) return fail("Bu kitlede soracak kimse yok");
  const sent: Survey = { ...draft, status: "OPEN", sentAt: new Date().toISOString() };
  await upsertSurvey(sent);
  await notify(recips, {
    title: `${first(a.user.name)} soruyor: ${sent.title}`,
    body: `${sent.questions.length} soru${sent.anonymous ? " · isimsiz" : ""}${sent.closesOn ? ` · son gün ${sent.closesOn.split("-").reverse().slice(0, 2).join(".")}` : ""}`,
    href: `/anketler/${sent.id}`,
  });
  refresh(sent.id);
  return { ok: true, id: sent.id, sentTo: recips.length };
}

/* ─── Yanıtla ───────────────────────────────────────────── */

const answerValue = z.object({
  c: z
    .array(idStr)
    .max(LIMITS.options + 1)
    .optional(),
  other: z
    .string()
    .max(LIMITS.other * 2)
    .optional(),
  n: z.number().optional(),
  t: z
    .string()
    .max(LIMITS.text * 2)
    .optional(),
});
const answerSchema = z.object({ id: idStr, answers: z.record(idStr, answerValue) });

export async function answerSurvey(
  input: unknown,
): Promise<{ ok: true; edited: boolean; results: boolean } | (Fail & { qid?: string })> {
  const a = await actor();
  if ("error" in a) return fail(a.error);
  const parsed = answerSchema.safeParse(input);
  if (!parsed.success) return fail("Geçersiz yanıt");
  const s = await findSurvey(parsed.data.id);
  const people = await peopleNow();
  if (!s || !recipientsOf(s, people).includes(a.user.id)) return fail("Bu anket sana sorulmamış");
  if (effectiveStatus(s, today()) !== "OPEN") return fail("Bu anket bitti");
  const c = clean(s, parsed.data.answers as Answers);
  if (!c.ok) return { ok: false, error: c.error, qid: c.qid };
  const r = await saveResponse(s, a.user.id, c.answers, c.path);
  if (!r.ok) return fail(r.error);
  refresh(s.id);
  return { ok: true, edited: r.edited, results: s.showResults };
}

/* ─── Yönet: bitir, sil, hatırlat ───────────────────────── */

async function managed(id: unknown) {
  const a = await actor();
  if ("error" in a) return { error: a.error } as const;
  const parsed = idStr.safeParse(id);
  if (!parsed.success) return { error: "Geçersiz anket" } as const;
  const s = await findSurvey(parsed.data);
  const people = await peopleNow();
  if (!s || !canManage(s, a.user, people)) return { error: "Bu anketi yönetemezsin" } as const;
  return { a: a.user, s, people } as const;
}

export async function closeSurvey(id: unknown): Promise<{ ok: true } | Fail> {
  const m = await managed(id);
  if ("error" in m) return fail(m.error!);
  if (effectiveStatus(m.s, today()) !== "OPEN") return fail("Anket zaten bitmiş");
  await upsertSurvey({ ...m.s, status: "CLOSED", closedAt: new Date().toISOString() });
  if (m.s.showResults) {
    const done = (await respondentsOf([m.s.id])).get(m.s.id)!;
    await notify(
      [...done].filter((x) => x !== m.a.id),
      {
        title: `Sonuçlar açıklandı: ${m.s.title}`,
        body: "Yanıtın için teşekkürler. Bakalım ekip ne demiş.",
        href: `/anketler/${m.s.id}`,
      },
    );
  }
  refresh(m.s.id);
  return { ok: true };
}

export async function deleteSurvey(id: unknown): Promise<{ ok: true } | Fail> {
  const m = await managed(id);
  if ("error" in m) return fail(m.error!);
  // Yalnızca sahibi ya da patron siler (müdür çalışanının anketini bitirebilir ama silemez)
  if (m.s.authorId !== m.a.id && m.a.role !== "OWNER") return fail("Bu anketi yalnızca sahibi silebilir");
  await removeSurvey(m.s.id);
  refresh(m.s.id);
  return { ok: true };
}

/** Kaç saatte bir hatırlatılabilir */
const REMIND_GAP_H = 6;

export async function remindSurvey(id: unknown): Promise<{ ok: true; count: number } | Fail> {
  const m = await managed(id);
  if ("error" in m) return fail(m.error!);
  if (effectiveStatus(m.s, today()) !== "OPEN") return fail("Anket bitmiş");
  if (m.s.remindedAt && Date.now() - Date.parse(m.s.remindedAt) < REMIND_GAP_H * 3_600_000)
    return fail(`Az önce hatırlattın; ${REMIND_GAP_H} saat sonra yine hatırlatabilirsin`);
  const done = (await respondentsOf([m.s.id])).get(m.s.id)!;
  // İsimsiz ankette de kim yanıtlamadı sunucuda bilinir; tarayıcıya yalnızca sayı döner
  const left = recipientsOf(m.s, m.people).filter((x) => !done.has(x));
  if (!left.length) return fail("Herkes yanıtlamış 🎉");
  await notify(left, {
    title: `Anket seni bekliyor: ${m.s.title}`,
    body: m.s.closesOn
      ? `Son gün ${m.s.closesOn.split("-").reverse().slice(0, 2).join(".")}. Bir dakikanı alır.`
      : "Bir dakikanı alır.",
    href: `/anketler/${m.s.id}`,
  });
  await upsertSurvey({ ...m.s, remindedAt: new Date().toISOString() });
  refresh(m.s.id);
  return { ok: true, count: left.length };
}

/* ─── Liste (parça parça, sunucuda arama) ───────────────── */

const listSchema = z.object({
  tab: z.enum(["inbox", "sent", "done"]),
  q: z.string().max(80).optional(),
  offset: z.number().int().min(0).max(10_000).optional(),
});

export async function loadSurveys(
  input: unknown,
): Promise<{ ok: true; items: SurveyRow[]; more: boolean; total: number } | Fail> {
  const s = await getSession();
  if (!s) return fail("Oturum bulunamadı");
  if (!(await getModules()).anketler) return fail("Anketler modülü kapalı");
  const parsed = listSchema.safeParse(input);
  if (!parsed.success) return fail("Geçersiz istek");
  const r = await surveyList(
    { id: s.user.id, role: s.user.role, branchId: s.user.branchId },
    parsed.data as { tab: Tab; q?: string; offset?: number },
  );
  return { ok: true, ...r };
}

/* ─── CSV ───────────────────────────────────────────────── */

const cell = (v: string) => (/[",;\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

export async function surveyCsv(id: unknown): Promise<{ ok: true; csv: string; name: string } | Fail> {
  const m = await managed(id);
  if ("error" in m) return fail(m.error!);
  const responses = await responsesOf(m.s.id);
  if (m.s.anonymous && responses.length < 3) return fail("İsimsiz ankette 3 yanıttan önce dışa aktarılamaz");
  const names = new Map(m.people.map((p) => [p.id, p.name]));
  const head = [...(m.s.anonymous ? [] : ["Kişi"]), ...m.s.questions.map((q) => q.title)];
  const show = (q: Question, a: Answers[string] | undefined) => {
    if (!a) return "";
    if (a.c) {
      const opts = optionsOf(q);
      return a.c
        .map((c) => (c === OTHER ? `Diğer: ${a.other ?? ""}` : (opts.find((o) => o.id === c)?.label ?? c)))
        .join(" | ");
    }
    if (typeof a.n === "number") return String(a.n);
    return a.t ?? "";
  };
  // İsimsizde satır sırası da kimliği ele vermesin: içeriğe göre sıralanır
  const rows = responses.map((r) => [
    ...(m.s.anonymous ? [] : [names.get(r.userId ?? "") ?? ""]),
    ...m.s.questions.map((q) => show(q, r.answers[q.id])),
  ]);
  if (m.s.anonymous) rows.sort((x, y) => x.join("|").localeCompare(y.join("|"), "tr"));
  const csv = "\uFEFF" + [head, ...rows].map((r) => r.map(cell).join(";")).join("\r\n");
  const slug = m.s.title
    .toLocaleLowerCase("tr")
    .replace(/[^a-z0-9çğıöşü]+/gi, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  return { ok: true, csv, name: `anket-${slug || "sonuclar"}.csv` };
}

/* ─── Şirketin şablonları (yalnızca patron) ─────────────── */

/** Kaydedilebilecek en fazla şablon (liste sade kalsın) */
const MAX_TEMPLATES = 30;
const templateSchema = z.object({
  title: z.string().trim().min(1, "Şablona bir ad ver").max(LIMITS.title, `Ad en fazla ${LIMITS.title} harf`),
  line: z.string().trim().max(160, "Kısa açıklama en fazla 160 harf").optional(),
  intro: z.string().trim().max(LIMITS.intro, `Açıklama en fazla ${LIMITS.intro} harf`).optional(),
  anonymous: z.boolean(),
  questions: z.array(question).min(1, "En az bir soru ekle").max(LIMITS.questions, `En fazla ${LIMITS.questions} soru`),
});

export async function saveTemplate(input: unknown): Promise<{ ok: true; id: string } | Fail> {
  const a = await actor();
  if ("error" in a) return fail(a.error);
  if (a.user.role !== "OWNER") return fail("Şablonu yalnızca patron kaydedebilir");
  const parsed = templateSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Geçersiz şablon");
  const v = parsed.data;
  const questions = v.questions.map(tidy);
  // Gönderilecek bir anketle aynı denetim: boş soru, kırık yol, döngü olmasın
  const bad = issues({ title: v.title, questions }).find((x) => x.level === "error");
  if (bad) return fail(bad.text);
  const all = await listTemplates();
  if (all.length >= MAX_TEMPLATES) return fail(`En fazla ${MAX_TEMPLATES} şablon kaydedilebilir; önce birini sil`);
  if (all.some((t) => t.title.toLocaleLowerCase("tr") === v.title.toLocaleLowerCase("tr")))
    return fail("Bu adla bir şablon zaten var");
  const id = randomUUID();
  await addTemplate({
    id,
    title: v.title,
    line: v.line ?? "",
    intro: v.intro ?? "",
    anonymous: v.anonymous,
    questions,
    authorId: a.user.id,
    createdAt: new Date().toISOString(),
  });
  revalidatePath("/anketler/yeni");
  return { ok: true, id };
}

export async function deleteTemplate(id: unknown): Promise<{ ok: true } | Fail> {
  const a = await actor();
  if ("error" in a) return fail(a.error);
  if (a.user.role !== "OWNER") return fail("Şablonu yalnızca patron silebilir");
  const parsed = idStr.safeParse(id);
  if (!parsed.success) return fail("Geçersiz şablon");
  if (!(await removeTemplate(parsed.data))) return fail("Şablon bulunamadı");
  revalidatePath("/anketler/yeni");
  return { ok: true };
}
