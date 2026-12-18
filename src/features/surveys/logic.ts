import {
  END,
  LIMITS,
  NEXT,
  OTHER,
  optionsOf,
  rangeOf,
  type AnswerValue,
  type Answers,
  type Cond,
  type Question,
  type Survey,
  type Target,
} from "./types";

/*
 * Koşul motoru — saf fonksiyonlar (sunucu ve tarayıcı aynı kuralı çalıştırır).
 *
 *   nextOf  : bir sorunun yanıtına göre sıradaki hedef (ilk eşleşen kural; yoksa "değilse")
 *   walk    : yanıtlarla baştan sona izlenen yol
 *   issues  : oluşturucu uyarıları (geri atlama, erişilemeyen soru, gölgede kalan kural, eksik seçenek…)
 *   clean   : gelen yanıtı yola göre süzer ve doğrular (sunucu bununla kaydeder)
 *
 * Döngü imkânsızdır: her hedef ya END ya da kendinden SONRAKİ bir sorudur (issues bunu reddeder,
 * nextOf da geri giden bir hedefi sıradaki soruya çevirir).
 */

export function isAnswered(q: Question, a: AnswerValue | undefined): boolean {
  if (!a) return false;
  switch (q.kind) {
    case "single":
    case "yesno":
    case "multi":
      return !!a.c?.length;
    case "scale":
    case "nps":
      return typeof a.n === "number";
    case "text":
      return !!a.t?.trim();
  }
}

export function matches(q: Question, cond: Cond, a: AnswerValue | undefined): boolean {
  if (cond.op === "skipped") return !isAnswered(q, a);
  if (!isAnswered(q, a)) return false;
  switch (cond.op) {
    case "is":
      return a!.c?.[0] === cond.value;
    case "includes":
      return !!a!.c?.includes(cond.value);
    case "lte":
      return typeof a!.n === "number" && a!.n <= cond.value;
    case "gte":
      return typeof a!.n === "number" && a!.n >= cond.value;
  }
}

/** Hedef soru gerçekten ileride mi (değilse sıradakine düşülür) */
function resolve(s: Pick<Survey, "questions">, from: number, t: Target): Target {
  if (t === END) return END;
  if (t === NEXT) return s.questions[from + 1]?.id ?? END;
  const j = s.questions.findIndex((q) => q.id === t);
  return j > from ? t : (s.questions[from + 1]?.id ?? END);
}

export function nextOf(s: Pick<Survey, "questions">, qid: string, a: AnswerValue | undefined): Target {
  const i = s.questions.findIndex((q) => q.id === qid);
  if (i < 0) return END;
  const q = s.questions[i];
  const hit = q.rules.find((r) => matches(q, r.when, a));
  return resolve(s, i, hit ? hit.goto : q.otherwise);
}

/** Baştan izlenen yol. Yanıtı olmayan zorunlu soruda durur (o soru yolun son elemanıdır). */
export function walk(s: Pick<Survey, "questions">, answers: Answers): { path: string[]; done: boolean } {
  const path: string[] = [];
  let cur: Target = s.questions[0]?.id ?? END;
  while (cur !== END) {
    const q = s.questions.find((x) => x.id === cur);
    if (!q || path.includes(q.id)) break;
    path.push(q.id);
    if (q.required && !isAnswered(q, answers[q.id])) return { path, done: false };
    cur = nextOf(s, q.id, answers[q.id]);
  }
  return { path, done: true };
}

/** Bir sorudan çıkabilen hedefler (yanıta göre) — erişilebilirlik ve akış çizimi için */
export function exitsOf(s: Pick<Survey, "questions">, i: number): { target: Target; ruleId?: string }[] {
  const q = s.questions[i];
  const out: { target: Target; ruleId?: string }[] = q.rules.map((r) => ({
    target: resolve(s, i, r.goto),
    ruleId: r.id,
  }));
  if (!coversAll(q)) out.push({ target: resolve(s, i, q.otherwise) });
  return out;
}

/** Kurallar bütün olası yanıtları kapsıyor mu (o zaman "değilse" yoluna hiç düşülmez) */
export function coversAll(q: Question): boolean {
  if (!q.required && !q.rules.some((r) => r.when.op === "skipped")) return false;
  if (q.kind === "single" || q.kind === "yesno") {
    const ids = optionsOf(q).map((o) => o.id);
    if (q.other) ids.push(OTHER);
    const covered = new Set(q.rules.filter((r) => r.when.op === "is").map((r) => (r.when as { value: string }).value));
    return ids.length > 0 && ids.every((id) => covered.has(id));
  }
  const range = rangeOf(q.kind);
  if (range) {
    const lte = Math.max(
      -1,
      ...q.rules.filter((r) => r.when.op === "lte").map((r) => (r.when as { value: number }).value),
    );
    const gte = Math.min(
      99,
      ...q.rules.filter((r) => r.when.op === "gte").map((r) => (r.when as { value: number }).value),
    );
    return lte + 1 >= gte;
  }
  return false;
}

export type Issue = { qid?: string; ruleId?: string; level: "error" | "warn"; text: string };

const sameCond = (a: Cond, b: Cond) => JSON.stringify(a) === JSON.stringify(b);

/** Oluşturucu ve sunucu denetimi. "error" varsa anket gönderilemez. */
export function issues(s: Pick<Survey, "questions" | "title">): Issue[] {
  const out: Issue[] = [];
  if (!s.title.trim()) out.push({ level: "error", text: "Ankete bir ad ver" });
  if (!s.questions.length) out.push({ level: "error", text: "En az bir soru ekle" });
  if (s.questions.length > LIMITS.questions) out.push({ level: "error", text: `En fazla ${LIMITS.questions} soru` });
  const ids = new Set<string>();
  s.questions.forEach((q, i) => {
    if (ids.has(q.id)) out.push({ qid: q.id, level: "error", text: "Aynı kimlikte iki soru var" });
    ids.add(q.id);
    if (!q.title.trim()) out.push({ qid: q.id, level: "error", text: "Soru boş kalmış" });
    if (q.kind === "single" || q.kind === "multi") {
      const opts = (q.options ?? []).filter((o) => o.label.trim());
      if (opts.length + (q.other ? 1 : 0) < 2)
        out.push({ qid: q.id, level: "error", text: "En az iki seçenek gerekli" });
      const labels = opts.map((o) => o.label.trim().toLocaleLowerCase("tr"));
      if (new Set(labels).size !== labels.length)
        out.push({ qid: q.id, level: "warn", text: "Aynı seçenek iki kez yazılmış" });
    }
    if (q.rules.length > LIMITS.rules)
      out.push({ qid: q.id, level: "error", text: `Bir soruda en fazla ${LIMITS.rules} koşul` });
    const valid = new Set(optionsOf(q).map((o) => o.id));
    if (q.other) valid.add(OTHER);
    const range = rangeOf(q.kind);
    q.rules.forEach((r, k) => {
      const c = r.when;
      if ((c.op === "is" || c.op === "includes") && !valid.has(c.value))
        out.push({ qid: q.id, ruleId: r.id, level: "error", text: "Koşuldaki seçenek artık yok" });
      if (c.op === "is" && q.kind === "multi")
        out.push({ qid: q.id, ruleId: r.id, level: "error", text: 'Çoklu seçimde "içeriyorsa" kullan' });
      if ((c.op === "lte" || c.op === "gte") && (!range || c.value < range[0] || c.value > range[1]))
        out.push({ qid: q.id, ruleId: r.id, level: "error", text: "Koşuldaki sayı ölçeğin dışında" });
      if (q.kind === "text" && c.op !== "skipped")
        out.push({
          qid: q.id,
          ruleId: r.id,
          level: "error",
          text: 'Yazı sorusunda yalnızca "boş bırakırsa" koşulu olur',
        });
      if (c.op === "skipped" && q.required)
        out.push({ qid: q.id, ruleId: r.id, level: "warn", text: 'Soru zorunlu: "boş bırakırsa" hiç olmaz' });
      if (r.goto !== END) {
        const j = s.questions.findIndex((x) => x.id === r.goto);
        if (j < 0) out.push({ qid: q.id, ruleId: r.id, level: "error", text: "Gidilecek soru silinmiş" });
        else if (j <= i) out.push({ qid: q.id, ruleId: r.id, level: "error", text: "Yalnızca ileriye atlanabilir" });
      }
      // Gölgede kalan kural: önceki bir kural aynı yanıtı zaten yakalıyor
      const shadow = q.rules.slice(0, k).find((p) => {
        if (sameCond(p.when, c)) return true;
        if (p.when.op === "lte" && c.op === "lte") return p.when.value >= c.value;
        if (p.when.op === "gte" && c.op === "gte") return p.when.value <= c.value;
        return false;
      });
      if (shadow)
        out.push({
          qid: q.id,
          ruleId: r.id,
          level: "warn",
          text: "Bu koşul hiç çalışmaz: üstteki koşul aynı yanıtı yakalıyor",
        });
      // Çelişen kural: aynı koşul iki farklı yere götürüyor
      const clash = q.rules.slice(0, k).find((p) => sameCond(p.when, c) && p.goto !== r.goto);
      if (clash)
        out.push({
          qid: q.id,
          ruleId: r.id,
          level: "warn",
          text: "Aynı yanıt iki farklı yere gidiyor; üstteki geçerli",
        });
    });
    if (q.otherwise !== NEXT && q.otherwise !== END) {
      const j = s.questions.findIndex((x) => x.id === q.otherwise);
      if (j < 0) out.push({ qid: q.id, level: "error", text: '"Değilse" sorusu silinmiş' });
      else if (j <= i) out.push({ qid: q.id, level: "error", text: '"Değilse" yalnızca ileriye gidebilir' });
    }
  });
  // Erişilebilirlik: ilk sorudan bütün olası yollar
  const seen = new Set<string>();
  const stack = s.questions.length ? [0] : [];
  while (stack.length) {
    const i = stack.pop()!;
    const q = s.questions[i];
    if (seen.has(q.id)) continue;
    seen.add(q.id);
    for (const e of exitsOf(s, i)) {
      if (e.target === END) continue;
      const j = s.questions.findIndex((x) => x.id === e.target);
      if (j > i) stack.push(j);
    }
  }
  for (const q of s.questions)
    if (!seen.has(q.id))
      out.push({ qid: q.id, level: "warn", text: "Bu soruya hiçbir yol çıkmıyor; kimse görmeyecek" });
  return out;
}

export type Clean = { ok: true; answers: Answers; path: string[] } | { ok: false; error: string; qid?: string };

/** Yanıtları denetler: yol dışındakileri atar, zorunluları ister, biçimi doğrular */
export function clean(s: Pick<Survey, "questions">, raw: Answers): Clean {
  const answers: Answers = {};
  for (const q of s.questions) {
    const a = raw[q.id];
    if (!a || typeof a !== "object") continue;
    const v: AnswerValue = {};
    if (q.kind === "single" || q.kind === "yesno" || q.kind === "multi") {
      const valid = new Set(optionsOf(q).map((o) => o.id));
      if (q.other) valid.add(OTHER);
      const c = Array.isArray(a.c) ? [...new Set(a.c.filter((x) => typeof x === "string" && valid.has(x)))] : [];
      if (q.kind !== "multi" && c.length > 1) return { ok: false, error: "Tek seçenek seçilebilir", qid: q.id };
      if (c.length) v.c = c;
      if (c.includes(OTHER)) {
        const o = typeof a.other === "string" ? a.other.trim().slice(0, LIMITS.other) : "";
        if (!o) return { ok: false, error: '"Diğer" için kısa bir şey yaz', qid: q.id };
        v.other = o;
      }
    } else if (q.kind === "scale" || q.kind === "nps") {
      const [lo, hi] = rangeOf(q.kind)!;
      if (typeof a.n === "number") {
        if (!Number.isInteger(a.n) || a.n < lo || a.n > hi) return { ok: false, error: "Geçersiz puan", qid: q.id };
        v.n = a.n;
      }
    } else if (typeof a.t === "string" && a.t.trim()) {
      v.t = a.t.trim().slice(0, LIMITS.text);
    }
    if (Object.keys(v).length) answers[q.id] = v;
  }
  const { path, done } = walk(s, answers);
  if (!done) {
    const last = path[path.length - 1];
    return { ok: false, error: "Zorunlu bir soru boş kaldı", qid: last };
  }
  const onPath = new Set(path);
  for (const k of Object.keys(answers)) if (!onPath.has(k)) delete answers[k];
  return { ok: true, answers, path };
}

/** Kural cümlesi: "Hayır ise", "2 ve altıysa", "Toplantılar seçildiyse" */
export function condText(q: Question, c: Cond): string {
  const label = (id: string) => (id === OTHER ? "Diğer" : (optionsOf(q).find((o) => o.id === id)?.label ?? "?"));
  switch (c.op) {
    case "is":
      return `${label(c.value)} ise`;
    case "includes":
      return `${label(c.value)} seçildiyse`;
    case "lte":
      return `${c.value} ve altıysa`;
    case "gte":
      return `${c.value} ve üstüyse`;
    case "skipped":
      return "boş bırakırsa";
  }
}
