import "server-only";
import { randomUUID } from "node:crypto";
import { isDemo } from "@/server/auth/auth";
import { demo } from "@/server/auth/demo";
import { db } from "@/server/db";
import { branches as mockBranches } from "@/server/mock/data";
import type { PageContext } from "@/server/repo";
import { activePeople } from "@/features/expenses/server";
import { nextOf, walk } from "./logic";
import { canManage, canSee, canSeeResults, recipientsOf, type Actor, type Person } from "./rules";
import { TEMPLATES, type Template } from "./templates";
import {
  ANON_MIN,
  END,
  NEXT,
  OTHER,
  effectiveStatus,
  fold,
  localYmd,
  optionsOf,
  rangeOf,
  type AnswerValue,
  type Answers,
  type Audience,
  type Question,
  type Survey,
  type SurveyResponse,
} from "./types";

/*
 * Anketler — sunucu tarafı.
 *
 * Veritabanı varsa survey / survey_response / survey_respondent tabloları; yoksa (demo modu) bellek
 * (globalThis; sunucu yeniden başlayınca örnek anketlere döner).
 *
 * İsimsiz ankette yanıt satırı kişiye HİÇ bağlanmaz (userId boş). Kimin yanıtladığı ayrı bir listede durur
 * (ikinci kez yanıtlanmasın, hatırlatma yalnızca yanıtlamayanlara gitsin). Zamandan kimlik çıkarılmasın diye
 * isimsiz yanıtın zamanı güne yuvarlanır. Tarayıcıya giden her şey burada süzülür.
 */

export { activePeople };

type Respondent = { surveyId: string; userId: string; at: string };
type Store = { surveys: Survey[]; responses: SurveyResponse[]; respondents: Respondent[]; v?: number };
/** Örnek veri değişince bellekteki eski kopya yenilensin */
const SEED_V = 2;
const g = globalThis as unknown as { __gunceSurveys?: Store };

/* ─── Örnek veri (demo) ─────────────────────────────────── */

function hash01(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10_000) / 10_000;
}

const TEXTS: Record<string, string[]> = {
  good: [
    "Cuma günkü demo çok iyi geçti",
    "Ödeme ekranı sonunda canlıya çıktı",
    "Zeynep'in yeni tasarımları",
    "Takılınca hemen yardım gelmesi",
    "Öğlen hep birlikte yemek",
  ],
  better: [
    "Toplantılar daha kısa olsa",
    "Öncelikler hafta başında netleşse",
    "Test ortamı daha hızlı olsa",
    "Daha az bölünsem",
  ],
  wish: [
    "Mobil uygulama",
    "Raporu sesle yazabilmek",
    "Takvimle tam eşitleme",
    "Haftalık özet e-postası",
    "Karanlık tema her yerde",
  ],
  generic: [
    "Gayet iyiydi",
    "Bir dahakine daha erken haber verilsin",
    "Teşekkürler, emeğinize sağlık",
    "Biraz uzun sürdü",
  ],
};

/** Kişinin yolu boyunca deterministik yanıt: ağırlıklı seçim + kısa yazılar */
function synth(s: Survey, userId: string, bias = 0.6): Answers {
  const answers: Answers = {};
  let guard = 0;
  let cur = s.questions[0]?.id ?? END;
  while (cur !== END && guard++ < 40) {
    const q = s.questions.find((x) => x.id === cur)!;
    const r = hash01(`${s.id}|${userId}|${q.id}`);
    const opts = optionsOf(q);
    let a: AnswerValue | undefined;
    if (q.kind === "single" || q.kind === "yesno") {
      // İlk seçenekler biraz daha sık seçilsin (sonuçta bir kazanan olsun)
      const k = Math.min(opts.length - 1, Math.floor(Math.pow(r, 1.4) * opts.length));
      a = { c: [opts[k]?.id ?? opts[0].id] };
    } else if (q.kind === "multi") {
      const c = opts.filter((o, i) => hash01(`${s.id}|${userId}|${q.id}|${i}`) < 0.42).map((o) => o.id);
      a = { c: c.length ? c : [opts[Math.floor(r * opts.length)].id] };
    } else if (q.kind === "scale") {
      a = { n: Math.max(1, Math.min(5, Math.round(1 + r * 4 * bias + (1 - bias) * 3))) };
    } else if (q.kind === "nps") {
      a = { n: Math.max(0, Math.min(10, Math.round(3 + r * 7 + (bias - 0.5) * 2))) };
    } else if (r < 0.75) {
      const t = q.title.toLocaleLowerCase("tr");
      const pool = /güzel|en iyi/.test(t)
        ? TEXTS.good
        : /daha iyi|değişse|vazgeç|eksik/.test(t)
          ? TEXTS.better
          : /dilek|ekleyelim/.test(t)
            ? TEXTS.wish
            : TEXTS.generic;
      a = { t: pool[Math.floor(hash01(`${userId}|${q.id}|${s.id}|t`) * pool.length)] };
    }
    if (a) answers[q.id] = a;
    cur = nextOf(s, q.id, a);
  }
  return answers;
}

const Q = (p: Partial<Question> & Pick<Question, "id" | "kind" | "title">): Question => ({
  required: true,
  rules: [],
  otherwise: NEXT,
  ...p,
});

const PEOPLE_IDS = ["u-mgr", "u-ahmet", "u-elif", "u-burak", "u-zeynep", "u-can", "u-selin"];

function seed(): Store {
  const now = new Date();
  const today = localYmd(now);
  const day = (n: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() + n);
    return localYmd(d);
  };
  const iso = (n: number, h = 10) => {
    const d = new Date(now);
    d.setDate(d.getDate() + n);
    d.setHours(h, 0, 0, 0);
    return d.toISOString();
  };
  const tpl = (id: string) => structuredClone(TEMPLATES.find((t) => t.id === id)!.questions);

  const surveys: Survey[] = [
    {
      id: "s-nabiz",
      title: "Haftalık nabız",
      intro: "Bir dakikanı alır. Yanıtların isimsiz; kimin ne dediğini kimse göremez.",
      authorId: "u-mgr",
      audience: { kind: "BRANCH", branchId: "nev" },
      anonymous: true,
      showResults: true,
      closesOn: day(3),
      status: "OPEN",
      questions: tpl("nabiz"),
      createdAt: iso(-1, 9),
      sentAt: iso(-1, 9),
    },
    {
      id: "s-memnun",
      title: "Günce'yi nasıl buluyorsun?",
      intro: "İlk ayımızı geride bırakırken dürüst fikrini merak ediyoruz. Yanıtlar isimsiz.",
      authorId: "u-owner",
      audience: { kind: "ALL" },
      anonymous: true,
      showResults: false,
      closesOn: day(6),
      status: "OPEN",
      questions: [
        Q({
          id: "q1",
          kind: "nps",
          title: "Günce'yi başka bir ekibe önerir misin?",
          rules: [{ id: "r1", when: { op: "lte", value: 6 }, goto: "q2" }],
          otherwise: "q3",
        }),
        Q({
          id: "q2",
          kind: "multi",
          title: "Seni en çok ne yoruyor?",
          options: [
            { id: "o1", label: "Rapor yazmak" },
            { id: "o2", label: "Bildirimler" },
            { id: "o3", label: "Mobilde kullanmak" },
            { id: "o4", label: "Bir şeyi bulmak" },
          ],
          other: true,
        }),
        Q({ id: "q3", kind: "scale", look: "star", title: "Günlük rapor yazmak ne kadar kolay?" }),
        Q({ id: "q4", kind: "text", title: "Tek bir dilek hakkın olsa?", required: false }),
      ],
      createdAt: iso(-2, 11),
      sentAt: iso(-2, 11),
    },
    {
      id: "s-ogle",
      title: "Cuma öğlen nereye?",
      authorId: "u-can",
      audience: { kind: "PEOPLE", ids: ["u-ahmet", "u-elif", "u-burak", "u-zeynep"] },
      anonymous: false,
      showResults: true,
      closesOn: today,
      status: "OPEN",
      questions: [
        Q({
          id: "q1",
          kind: "single",
          title: "Bugün öğlen nereye gidelim?",
          options: [
            { id: "o1", label: "Testi kebabı" },
            { id: "o2", label: "Ev yemekleri" },
            { id: "o3", label: "Pide salonu" },
          ],
          other: true,
        }),
      ],
      createdAt: iso(0, 9),
      sentAt: iso(0, 9),
    },
    {
      id: "s-yilbasi",
      title: "Yılbaşı yemeği nerede?",
      intro: "Bu yıl iki şube bir arada olsun istiyoruz. Oyunu ver, gerisini biz ayarlayalım.",
      authorId: "u-owner",
      audience: { kind: "ALL" },
      anonymous: false,
      showResults: true,
      closesOn: day(-1),
      status: "CLOSED",
      questions: [
        Q({
          id: "q1",
          kind: "single",
          title: "Yılbaşı yemeği nerede olsun?",
          options: [
            { id: "o1", label: "Kapadokya'da mağara restoran" },
            { id: "o2", label: "Antalya'da sahilde" },
            { id: "o3", label: "Ofiste pizza gecesi" },
          ],
          other: true,
        }),
        Q({
          id: "q2",
          kind: "yesno",
          title: "Yanında birini getirmek ister misin?",
          rules: [{ id: "r1", when: { op: "is", value: "no" }, goto: END }],
        }),
        Q({
          id: "q3",
          kind: "single",
          title: "Kaç kişi olacaksınız?",
          options: [
            { id: "o1", label: "2 kişi" },
            { id: "o2", label: "3 kişi" },
            { id: "o3", label: "4 ve üstü" },
          ],
        }),
      ],
      createdAt: iso(-9, 14),
      sentAt: iso(-9, 14),
      closedAt: iso(-1, 23),
    },
    {
      id: "s-taslak",
      title: "Yeni yılda çalışma saatleri",
      intro: "Esnek saat denemesi için fikrini alalım.",
      authorId: "u-owner",
      audience: { kind: "ALL" },
      anonymous: false,
      showResults: true,
      status: "DRAFT",
      questions: [
        Q({
          id: "q1",
          kind: "single",
          title: "Hangi düzen sana daha uygun?",
          options: [
            { id: "o1", label: "09:00 – 18:00" },
            { id: "o2", label: "08:00 – 17:00" },
            { id: "o3", label: "Esnek (çekirdek 10:00 – 16:00)" },
          ],
        }),
      ],
      createdAt: iso(0, 8),
    },
  ];

  // Eski, bitmiş anketler (liste parça parça yüklensin diye)
  const OLD: [string, string, number, boolean][] = [
    ["Kasım nabzı", "u-mgr", -24, true],
    ["Sunucu taşıma retrosu", "u-mgr", -30, false],
    ["Ofis kahvesi hangisi olsun?", "u-can", -36, false],
    ["Eğitim bütçesi nereye?", "u-owner", -45, false],
    ["Ekim nabzı", "u-mgr", -55, true],
    ["Uzaktan çalışma günü", "u-owner", -62, false],
    ["Yaz şenliği geri bildirimi", "u-owner", -95, true],
    ["Eylül nabzı", "u-mgr", -84, true],
    ["Yeni masa düzeni", "u-owner", -120, false],
  ];
  OLD.forEach(([title, author, ago, anon], i) => {
    const pulse = /nabz/.test(title);
    surveys.push({
      id: `s-eski-${i + 1}`,
      title,
      authorId: author,
      audience: author === "u-owner" ? { kind: "ALL" } : { kind: "BRANCH", branchId: "nev" },
      anonymous: anon,
      showResults: true,
      closesOn: day(ago + 5),
      status: "CLOSED",
      questions: pulse
        ? tpl("nabiz")
        : [
            Q({
              id: "q1",
              kind: /retro|geri bildirim/.test(title) ? "scale" : "single",
              look: "star",
              title: /retro|geri bildirim/.test(title) ? "Genel olarak nasıldı?" : title,
              options: [
                { id: "o1", label: "Birinci seçenek" },
                { id: "o2", label: "İkinci seçenek" },
                { id: "o3", label: "Fark etmez" },
              ],
            }),
            Q({ id: "q2", kind: "text", title: "Eklemek istediğin bir şey?", required: false }),
          ],
      createdAt: iso(ago, 10),
      sentAt: iso(ago, 10),
      closedAt: iso(ago + 5, 18),
    });
  });

  const people: Person[] = [
    ...PEOPLE_IDS.map((id): Person => ({
      id,
      name: id,
      role: id === "u-mgr" ? "MANAGER" : "EMPLOYEE",
      branchId: "nev",
    })),
    { id: "u-owner", name: "u-owner", role: "OWNER", branchId: "ant" },
  ];

  const responses: SurveyResponse[] = [];
  const respondents: Respondent[] = [];
  // Elle yazılmış örnek yanıtlar (koşullu yol gerçekten ayrılsın)
  const FIXED: Record<string, Record<string, Answers>> = {
    "s-nabiz": {
      "u-burak": { q1: { n: 4 }, q4: { t: "Cuma günkü demo çok iyi geçti" } },
      "u-zeynep": { q1: { n: 2 }, q2: { c: ["o1", "o3"] }, q3: { t: "Toplantılar daha kısa olsa" } },
      "u-can": { q1: { n: 5 }, q4: { t: "Ödeme ekranı sonunda canlıya çıktı" } },
      "u-selin": {
        q1: { n: 1 },
        q2: { c: ["o2", "__other"], other: "Test ortamı çok yavaş" },
        q3: { t: "Öncelikler hafta başında netleşse" },
      },
    },
  };
  const answer = (s: Survey, userId: string, at: string, bias?: number) => {
    const answers = FIXED[s.id]?.[userId] ?? synth(s, userId, bias);
    const { path } = walk(s, answers);
    responses.push({
      id: `${s.id}-r${responses.length + 1}`,
      surveyId: s.id,
      userId: s.anonymous ? undefined : userId,
      answers,
      path,
      at: s.anonymous ? `${at.slice(0, 10)}T00:00:00.000Z` : at,
    });
    respondents.push({ surveyId: s.id, userId, at });
  };
  const who: Record<string, string[]> = {
    "s-nabiz": ["u-burak", "u-zeynep", "u-can", "u-selin"],
    "s-memnun": ["u-mgr", "u-elif", "u-burak", "u-zeynep", "u-can"],
    "s-ogle": ["u-burak", "u-zeynep"],
    "s-yilbasi": ["u-mgr", "u-ahmet", "u-elif", "u-burak", "u-zeynep", "u-can"],
  };
  for (const s of surveys) {
    if (s.status === "DRAFT") continue;
    const list = who[s.id] ?? recipientsOf(s, people).filter((id) => hash01(`${s.id}|${id}`) < 0.85);
    list.forEach((id, k) => answer(s, id, new Date(Date.parse(s.sentAt!) + (k + 1) * 3_600_000).toISOString()));
  }
  return { surveys, responses, respondents, v: SEED_V };
}

const store = (): Store => {
  if (g.__gunceSurveys?.v !== SEED_V) g.__gunceSurveys = seed();
  return g.__gunceSurveys;
};

/* ─── Kayıt erişimi ─────────────────────────────────────── */

type Row = {
  id: string;
  authorId: string;
  title: string;
  intro: string | null;
  audience: unknown;
  anonymous: boolean;
  showResults: boolean;
  closesOn: string | null;
  status: string;
  questions: unknown;
  createdAt: Date;
  sentAt: Date | null;
  closedAt: Date | null;
  remindedAt: Date | null;
};
const fromRow = (r: Row): Survey => ({
  id: r.id,
  authorId: r.authorId,
  title: r.title,
  intro: r.intro ?? undefined,
  audience: r.audience as Audience,
  anonymous: r.anonymous,
  showResults: r.showResults,
  closesOn: r.closesOn ?? undefined,
  status: r.status as Survey["status"],
  questions: r.questions as Question[],
  createdAt: r.createdAt.toISOString(),
  sentAt: r.sentAt?.toISOString(),
  closedAt: r.closedAt?.toISOString(),
  remindedAt: r.remindedAt?.toISOString(),
});

export async function listSurveys(): Promise<Survey[]> {
  if (isDemo) return store().surveys;
  const rows = await db().survey.findMany({ orderBy: { createdAt: "desc" } });
  return rows.map((r) => fromRow(r as unknown as Row));
}

export async function findSurvey(id: string): Promise<Survey | null> {
  if (isDemo) return store().surveys.find((s) => s.id === id) ?? null;
  const r = await db().survey.findUnique({ where: { id } });
  return r ? fromRow(r as unknown as Row) : null;
}

export async function upsertSurvey(s: Survey): Promise<void> {
  if (isDemo) {
    const st = store();
    const i = st.surveys.findIndex((x) => x.id === s.id);
    if (i >= 0) st.surveys[i] = s;
    else st.surveys.unshift(s);
    return;
  }
  const data = {
    authorId: s.authorId,
    title: s.title,
    intro: s.intro ?? null,
    audience: s.audience,
    anonymous: s.anonymous,
    showResults: s.showResults,
    closesOn: s.closesOn ?? null,
    status: s.status,
    questions: s.questions,
    sentAt: s.sentAt ? new Date(s.sentAt) : null,
    closedAt: s.closedAt ? new Date(s.closedAt) : null,
    remindedAt: s.remindedAt ? new Date(s.remindedAt) : null,
  };
  await db().survey.upsert({
    where: { id: s.id },
    create: { id: s.id, createdAt: new Date(s.createdAt), ...data },
    update: data,
  });
}

export async function removeSurvey(id: string): Promise<void> {
  if (isDemo) {
    const st = store();
    st.surveys = st.surveys.filter((s) => s.id !== id);
    st.responses = st.responses.filter((r) => r.surveyId !== id);
    st.respondents = st.respondents.filter((r) => r.surveyId !== id);
    return;
  }
  // Yanıtlar ve yanıtlayan listesi ilişkiyle birlikte silinir (onDelete: Cascade)
  await db().survey.delete({ where: { id } });
}

export async function responsesOf(surveyId: string): Promise<SurveyResponse[]> {
  if (isDemo) return store().responses.filter((r) => r.surveyId === surveyId);
  const rows = await db().surveyResponse.findMany({ where: { surveyId } });
  return rows.map((r) => ({
    id: r.id,
    surveyId: r.surveyId,
    userId: r.userId ?? undefined,
    answers: r.answers as Answers,
    path: r.path as string[],
    at: r.updatedAt.toISOString(),
  }));
}

/** Yanıtlamış kişiler (isimsiz ankette de: yalnızca "yanıtladı" bilgisi) */
export async function respondentsOf(surveyIds: string[]): Promise<Map<string, Set<string>>> {
  const out = new Map<string, Set<string>>(surveyIds.map((id) => [id, new Set()]));
  if (!surveyIds.length) return out;
  const rows = isDemo
    ? store().respondents.filter((r) => out.has(r.surveyId))
    : await db().surveyRespondent.findMany({ where: { surveyId: { in: surveyIds } } });
  for (const r of rows) out.get(r.surveyId)?.add(r.userId);
  return out;
}

/** Kişinin kendi (isimli) yanıtı */
export async function myResponse(surveyId: string, userId: string): Promise<SurveyResponse | null> {
  return (await responsesOf(surveyId)).find((r) => r.userId === userId) ?? null;
}

/**
 * Yanıtı kaydet. İsimli ankette kişi son güne kadar yanıtını değiştirebilir; isimsizde yanıt kişiye bağlı
 * olmadığı için bir kez verilir.
 */
export async function saveResponse(
  s: Survey,
  userId: string,
  answers: Answers,
  path: string[],
): Promise<{ ok: true; edited: boolean } | { ok: false; error: string }> {
  const now = new Date();
  const already = (await respondentsOf([s.id])).get(s.id)!.has(userId);
  if (already && s.anonymous) return { ok: false, error: "İsimsiz ankete bir kez yanıt verilir" };
  // İsimsiz yanıtın zamanı güne yuvarlanır: "kim ne zaman yanıtladı" ile eşleştirilemesin
  const at = s.anonymous ? new Date(`${localYmd(now)}T00:00:00.000Z`) : now;
  if (isDemo) {
    const st = store();
    if (!s.anonymous) {
      const i = st.responses.findIndex((r) => r.surveyId === s.id && r.userId === userId);
      const row = {
        id: i >= 0 ? st.responses[i].id : randomUUID(),
        surveyId: s.id,
        userId,
        answers,
        path,
        at: at.toISOString(),
      };
      if (i >= 0) st.responses[i] = row;
      else st.responses.push(row);
    } else {
      // Sıra da ipucu vermesin: rastgele bir yere girer
      const k = Math.floor(Math.random() * (st.responses.length + 1));
      st.responses.splice(k, 0, { id: randomUUID(), surveyId: s.id, answers, path, at: at.toISOString() });
    }
    if (!already) st.respondents.push({ surveyId: s.id, userId, at: now.toISOString() });
    return { ok: true, edited: already };
  }
  await db().$transaction(async (tx) => {
    if (s.anonymous) {
      await tx.surveyResponse.create({
        data: { id: randomUUID(), surveyId: s.id, userId: null, answers, path, createdAt: at, updatedAt: at },
      });
    } else {
      await tx.surveyResponse.upsert({
        where: { surveyId_userId: { surveyId: s.id, userId } },
        create: { id: randomUUID(), surveyId: s.id, userId, answers, path },
        update: { answers, path },
      });
    }
    if (!already) await tx.surveyRespondent.create({ data: { surveyId: s.id, userId } });
  });
  return { ok: true, edited: already };
}

/* ─── Bildirimler ───────────────────────────────────────── */

export async function notify(userIds: string[], n: { title: string; body: string; href: string }) {
  const ids = [...new Set(userIds)];
  if (!ids.length) return;
  const now = new Date();
  if (isDemo) {
    const list = demo().notifications;
    for (const userId of ids) list.unshift({ id: randomUUID(), userId, type: "SURVEY", ...n, createdAt: now });
    if (list.length > 300) list.length = 300;
    return;
  }
  await db().notification.createMany({
    data: ids.map((userId) => ({ id: randomUUID(), userId, type: "SURVEY", ...n, createdAt: now })),
  });
}

/* ─── Sonuçlar ──────────────────────────────────────────── */

export type OptionResult = { id: string; label: string; count: number; voters?: string[] };
export type QResult = {
  qid: string;
  kind: Question["kind"];
  title: string;
  look?: Question["look"];
  /** Bu soruyu görenler (yolu buradan geçenler) */
  reached: number;
  /** Yanıtlayanlar */
  answered: number;
  options?: OptionResult[];
  others?: string[];
  /** Ölçek / NPS: değer → kişi sayısı */
  dist?: { value: number; count: number }[];
  avg?: number;
  nps?: { score: number; detractors: number; passives: number; promoters: number };
  texts?: { t: string; by?: string }[];
};
export type Flow = { from: string; to: string; count: number };
export type Results = {
  total: number;
  /** İsimsiz ve az yanıt: dağılım gizli */
  hidden: boolean;
  questions: QResult[];
  flows: Flow[];
};

/**
 * Sonuçları hesaplar. named: kimin neyi seçtiği gönderilsin mi (yalnızca isimli ankette, yönetene).
 * İsimsiz ankette ANON_MIN'den az yanıt varken yalnızca sayı döner.
 */
export function computeResults(s: Survey, responses: SurveyResponse[], named: boolean): Results {
  const total = responses.length;
  const hidden = s.anonymous && total < ANON_MIN;
  const withNames = named && !s.anonymous;
  const questions: QResult[] = s.questions.map((q) => {
    const reached = responses.filter((r) => r.path.includes(q.id)).length;
    const got = responses.filter((r) => r.answers[q.id] !== undefined);
    const base: QResult = { qid: q.id, kind: q.kind, title: q.title, look: q.look, reached, answered: got.length };
    if (hidden) return base;
    if (q.kind === "single" || q.kind === "multi" || q.kind === "yesno") {
      const opts = [...optionsOf(q), ...(q.other ? [{ id: OTHER, label: "Diğer" }] : [])];
      base.options = opts.map((o) => {
        const who = got.filter((r) => r.answers[q.id].c?.includes(o.id));
        return {
          id: o.id,
          label: o.label,
          count: who.length,
          // İsimsizde alan hiç yok: tarayıcıya boş bir anahtar bile gitmesin
          ...(withNames ? { voters: who.map((r) => r.userId!) } : {}),
        };
      });
      const others = got.map((r) => r.answers[q.id].other).filter((x): x is string => !!x);
      if (others.length) base.others = [...others].sort((a, b) => fold(a).localeCompare(fold(b), "tr"));
    } else if (q.kind === "scale" || q.kind === "nps") {
      const [lo, hi] = rangeOf(q.kind)!;
      const nums = got.map((r) => r.answers[q.id].n!).filter((n) => typeof n === "number");
      base.dist = Array.from({ length: hi - lo + 1 }, (_, i) => ({
        value: lo + i,
        count: nums.filter((n) => n === lo + i).length,
      }));
      base.avg = nums.length ? Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 10) / 10 : undefined;
      if (q.kind === "nps" && nums.length) {
        const det = nums.filter((n) => n <= 6).length;
        const pro = nums.filter((n) => n >= 9).length;
        base.nps = {
          score: Math.round(((pro - det) / nums.length) * 100),
          detractors: det,
          passives: nums.length - det - pro,
          promoters: pro,
        };
      }
    } else {
      const texts = got
        .map((r) => ({ t: r.answers[q.id].t!, ...(withNames ? { by: r.userId } : {}) }))
        .filter((x) => x.t);
      // İsimsizde zaman sırası da ipucu olmasın: alfabetik
      base.texts = withNames ? texts : texts.sort((a, b) => fold(a.t).localeCompare(fold(b.t), "tr"));
    }
    return base;
  });
  const flows: Flow[] = [];
  if (!hidden) {
    const counts = new Map<string, number>();
    for (const r of responses) {
      r.path.forEach((from, i) => {
        const key = `${from}>${r.path[i + 1] ?? END}`;
        counts.set(key, (counts.get(key) ?? 0) + 1);
      });
    }
    for (const [key, count] of counts) {
      const [from, to] = key.split(">");
      flows.push({ from, to, count });
    }
  }
  return { total, hidden, questions, flows };
}

/* ─── Sayfa verisi ──────────────────────────────────────── */

export type PersonLite = {
  id: string;
  name: string;
  avatar?: string;
  title: string;
  role: Person["role"];
  branchId: string;
};
export type SurveyRow = {
  id: string;
  title: string;
  authorId: string;
  status: Survey["status"];
  anonymous: boolean;
  closesOn?: string;
  questions: number;
  /** Bakan yanıtlayıcı mı, yanıtladı mı */
  recipient: boolean;
  responded: boolean;
  mine: boolean;
  /** Yönetene: yanıt / kişi */
  rate?: { done: number; of: number };
  at: string;
};
export type Tab = "inbox" | "sent" | "done";
export const PAGE = 8;

const actorOf = (u: PageContext["viewer"]): Actor => ({ id: u.id, role: u.role, branchId: u.branchId });

export async function peopleNow(): Promise<Person[]> {
  return activePeople();
}

/** Bakanın listede görebildiği anketler (satır biçiminde) */
async function rowsFor(viewer: Actor, people: Person[], today: string): Promise<SurveyRow[]> {
  const all = (await listSurveys()).filter((s) => canSee(s, viewer, people));
  const resp = await respondentsOf(all.map((s) => s.id));
  return all.map((s) => {
    const recips = recipientsOf(s, people);
    const done = resp.get(s.id) ?? new Set();
    const manage = canManage(s, viewer, people);
    return {
      id: s.id,
      title: s.title,
      authorId: s.authorId,
      status: effectiveStatus(s, today),
      anonymous: s.anonymous,
      closesOn: s.closesOn,
      questions: s.questions.length,
      recipient: recips.includes(viewer.id),
      responded: done.has(viewer.id),
      mine: s.authorId === viewer.id,
      rate:
        manage && s.status !== "DRAFT"
          ? { done: [...done].filter((id) => recips.includes(id)).length, of: recips.length }
          : undefined,
      at: s.closedAt ?? s.sentAt ?? s.createdAt,
    };
  });
}

function tabRows(rows: SurveyRow[], tab: Tab): SurveyRow[] {
  const by = (a: SurveyRow, b: SurveyRow) => Date.parse(b.at) - Date.parse(a.at);
  // Bekleyenler sayfanın üstünde fiş olarak durur; bu sekme yanıtladıkların (açık olanlar önce)
  if (tab === "inbox")
    return rows
      .filter((r) => r.recipient && r.responded)
      .sort((a, b) => Number(b.status === "OPEN") - Number(a.status === "OPEN") || by(a, b));
  if (tab === "sent")
    return rows
      .filter((r) => r.mine && r.status !== "CLOSED")
      .sort((a, b) => Number(b.status === "DRAFT") - Number(a.status === "DRAFT") || by(a, b));
  return rows.filter((r) => r.status === "CLOSED").sort(by);
}

export async function surveyList(
  viewer: Actor,
  opts: { tab: Tab; q?: string; offset?: number },
): Promise<{ items: SurveyRow[]; more: boolean; total: number }> {
  const people = await peopleNow();
  const today = localYmd(new Date());
  let rows = tabRows(await rowsFor(viewer, people, today), opts.tab);
  const q = fold(opts.q?.trim() ?? "");
  if (q) {
    const names = new Map(people.map((p) => [p.id, fold(p.name)]));
    rows = rows.filter((r) => fold(r.title).includes(q) || names.get(r.authorId)?.includes(q));
  }
  const offset = Math.max(0, opts.offset ?? 0);
  return { items: rows.slice(offset, offset + PAGE), more: rows.length > offset + PAGE, total: rows.length };
}

const lite = (ctx: PageContext): PersonLite[] =>
  ctx.users.map((u) => ({
    id: u.id,
    name: u.name,
    avatar: u.avatar,
    title: u.title,
    role: u.role,
    branchId: u.branchId,
  }));

const branchList = () => mockBranches.filter((b) => b.isActive).map(({ id, name }) => ({ id, name }));

/** Anketler ana sayfası. Sekme verilmezse dolu olan ilk sekme açılır (patronun boş "Yanıtladıkların"ı yerine gönderdikleri) */
export async function surveysHome(ctx: PageContext, asked: Tab | null) {
  const viewer = actorOf(ctx.viewer);
  const people = await peopleNow();
  const today = localYmd(new Date(ctx.now));
  const rows = await rowsFor(viewer, people, today);
  const all = await listSurveys();
  const pending = rows
    .filter((r) => r.recipient && !r.responded && r.status === "OPEN")
    .sort((a, b) => (a.closesOn ?? "9999").localeCompare(b.closesOn ?? "9999"))
    .map((r) => {
      const s = all.find((x) => x.id === r.id)!;
      return { ...r, intro: s.intro, first: s.questions[0]?.title ?? "" };
    });
  const counts = {
    inbox: tabRows(rows, "inbox").length,
    sent: tabRows(rows, "sent").length,
    done: tabRows(rows, "done").length,
  };
  const tab: Tab = asked ?? (["inbox", "sent", "done"] as const).find((t) => counts[t] > 0) ?? "inbox";
  const first = await surveyList(viewer, { tab });
  return {
    viewer: ctx.viewer,
    today,
    people: lite(ctx),
    branches: branchList(),
    pending,
    counts,
    drafts: rows.filter((r) => r.mine && r.status === "DRAFT").length,
    first,
    tab,
    viewOnly: ctx.scope.viewOnly,
  };
}
export type SurveysHome = Awaited<ReturnType<typeof surveysHome>>;

/** Tek anket: yanıtlama, kendi yanıtı ve (yetkisi varsa) sonuçlar */
export async function surveyDetail(ctx: PageContext, id: string) {
  const s = await findSurvey(id);
  if (!s) return null;
  const viewer = actorOf(ctx.viewer);
  const people = await peopleNow();
  if (!canSee(s, viewer, people)) return null;
  const today = localYmd(new Date(ctx.now));
  const status = effectiveStatus(s, today);
  const recips = recipientsOf(s, people);
  const done = (await respondentsOf([s.id])).get(s.id)!;
  const responded = done.has(viewer.id);
  const recipient = recips.includes(viewer.id);
  const manage = canManage(s, viewer, people);
  const closed = status === "CLOSED";
  const results = canSeeResults(s, viewer, people, { responded, closed })
    ? computeResults(s, await responsesOf(s.id), manage)
    : null;
  const mine = !s.anonymous && responded ? await myResponse(s.id, viewer.id) : null;
  return {
    survey: { ...s, status },
    today,
    viewer: ctx.viewer,
    people: lite(ctx),
    branches: branchList(),
    recipient,
    responded,
    canAnswer: recipient && status === "OPEN" && !ctx.scope.viewOnly && (!responded || !s.anonymous),
    manage: manage && !ctx.scope.viewOnly,
    mine: mine?.answers ?? null,
    results,
    rate: { done: [...done].filter((x) => recips.includes(x)).length, of: recips.length },
    /** Yanıtlamayanlar: yalnızca isimli ankette ve yönetene */
    waiting: manage && !s.anonymous ? recips.filter((x) => !done.has(x)) : null,
    viewOnly: ctx.scope.viewOnly,
  };
}
export type SurveyDetail = NonNullable<Awaited<ReturnType<typeof surveyDetail>>>;

/** Oluşturucu: taslak (yalnızca sahibine) ve kitle seçenekleri */
export async function builderData(ctx: PageContext, id?: string) {
  const viewer = actorOf(ctx.viewer);
  const people = await peopleNow();
  const draft = id ? await findSurvey(id) : null;
  if (id && (!draft || draft.authorId !== viewer.id || draft.status !== "DRAFT")) return null;
  const saved = await listTemplates();
  const askable = new Set(
    people
      .filter((p) => p.id !== viewer.id && (viewer.role === "OWNER" || p.branchId === viewer.branchId))
      .map((p) => p.id),
  );
  return {
    viewer: ctx.viewer,
    today: localYmd(new Date(ctx.now)),
    draft,
    people: lite(ctx).filter((p) => askable.has(p.id)),
    branches: branchList().filter((b) => viewer.role === "OWNER" || b.id === viewer.branchId),
    viewOnly: ctx.scope.viewOnly,
    /** Şirketin kaydettiği şablonlar (herkes kullanır; yalnızca patron kaydeder ve siler) */
    saved: saved.map((t) => ({ ...t, by: people.find((p) => p.id === t.authorId)?.name ?? "" })),
  };
}
export type BuilderData = NonNullable<Awaited<ReturnType<typeof builderData>>>;

/* ─── Şirketin şablonları ───────────────────────────────── */

/** Patronun kaydettiği şablon: hazır şablonlarla aynı biçim + kim, ne zaman */
export type SavedTemplate = Template & { authorId: string; createdAt: string };

const tg = globalThis as unknown as { __gunceSurveyTemplates?: SavedTemplate[] };
const savedMemory = (): SavedTemplate[] => (tg.__gunceSurveyTemplates ??= []);

/** En yeni önce. Şirketteki herkes görür (yalnızca patron ekler/siler — eylemler denetler). */
export async function listTemplates(): Promise<SavedTemplate[]> {
  if (isDemo) return [...savedMemory()];
  const rows = await db().surveyTemplate.findMany({ orderBy: { createdAt: "desc" }, take: 60 });
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    line: r.line ?? "",
    intro: r.intro ?? "",
    anonymous: r.anonymous,
    questions: r.questions as Question[],
    authorId: r.authorId,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function addTemplate(t: SavedTemplate): Promise<void> {
  if (isDemo) {
    savedMemory().unshift(t);
    return;
  }
  await db().surveyTemplate.create({
    data: {
      id: t.id,
      authorId: t.authorId,
      title: t.title,
      line: t.line || null,
      intro: t.intro || null,
      anonymous: t.anonymous,
      questions: t.questions,
      createdAt: new Date(t.createdAt),
    },
  });
}

export async function removeTemplate(id: string): Promise<boolean> {
  if (isDemo) {
    const m = savedMemory();
    const i = m.findIndex((t) => t.id === id);
    if (i < 0) return false;
    m.splice(i, 1);
    return true;
  }
  const r = await db().surveyTemplate.deleteMany({ where: { id } });
  return r.count > 0;
}

/** Yanıt bekleyen anket sayısı ("Seni bekleyenler") */
export async function pendingCount(viewer: Actor): Promise<number> {
  const people = await peopleNow();
  const today = localYmd(new Date());
  const open = (await listSurveys()).filter(
    (s) => effectiveStatus(s, today) === "OPEN" && recipientsOf(s, people).includes(viewer.id),
  );
  const resp = await respondentsOf(open.map((s) => s.id));
  return open.filter((s) => !resp.get(s.id)?.has(viewer.id)).length;
}
