"use client";

import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookmarkPlus,
  Copy,
  Eye,
  GitBranch,
  Lock,
  Plus,
  Search,
  Send,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useMounted } from "@/components/brand/intro";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Select, type SelectOption } from "@/components/ui/select";
import { Sheet } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/stores/workspace";
import { deleteTemplate, saveSurvey, saveTemplate } from "../actions";
import { exitsOf, issues as findIssues, type Issue } from "../logic";
import type { BuilderData } from "../server";
import { BLANK, TEMPLATES, type Template } from "../templates";
import {
  END,
  KIND_LABEL,
  LIMITS,
  NEXT,
  OTHER,
  SCALE_LABELS,
  optionsOf,
  type Audience,
  type Cond,
  type QKind,
  type Question,
  type Rule,
} from "../types";
import { Face, KIND_ICON, StarGlyph } from "./bits";
import { Responder } from "./responder";

let seq = 0;
const uid = (p: string) =>
  `${p}${Date.now().toString(36).slice(-5)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

const KINDS: QKind[] = ["single", "multi", "yesno", "scale", "nps", "text"];

function blankQuestion(kind: QKind): Question {
  return {
    id: uid("q"),
    kind,
    title: "",
    required: kind !== "text",
    options:
      kind === "single" || kind === "multi"
        ? [
            { id: uid("o"), label: "" },
            { id: uid("o"), label: "" },
          ]
        : undefined,
    other: kind === "single" || kind === "multi" ? false : undefined,
    look: kind === "scale" ? "face" : undefined,
    rules: [],
    otherwise: NEXT,
  };
}

/** Koşul seçenekleri, soru türüne göre ("op:değer" biçiminde) */
function condOptions(q: Question): SelectOption[] {
  const out: SelectOption[] = [];
  const opts = [...optionsOf(q), ...(q.other ? [{ id: OTHER, label: "Diğer" }] : [])];
  const name = (l: string) => `“${l.trim() || "Adsız seçenek"}”`;
  if (q.kind === "single" || q.kind === "yesno")
    opts.forEach((o) => out.push({ value: `is:${o.id}`, label: `${name(o.label)} ise` }));
  if (q.kind === "multi")
    opts.forEach((o) => out.push({ value: `includes:${o.id}`, label: `${name(o.label)} seçildiyse` }));
  if (q.kind === "scale" || q.kind === "nps") {
    const [lo, hi] = q.kind === "scale" ? [1, 5] : [0, 10];
    for (let v = lo; v < hi; v++) out.push({ value: `lte:${v}`, label: `${v} ve altıysa` });
    for (let v = lo + 1; v <= hi; v++) out.push({ value: `gte:${v}`, label: `${v} ve üstüyse` });
  }
  if (!q.required) out.push({ value: "skipped", label: "Boş bırakırsa" });
  return out;
}
const condKey = (c: Cond) => (c.op === "skipped" ? "skipped" : `${c.op}:${c.value}`);
function parseCond(v: string): Cond {
  if (v === "skipped") return { op: "skipped" };
  const [op, raw] = v.split(":");
  if (op === "lte" || op === "gte") return { op, value: Number(raw) };
  return { op: op as "is" | "includes", value: raw };
}

/** Kural ve "değilse" için hedefler: yalnızca sonraki sorular ve bitiş */
function targetOptions(qs: Question[], i: number, withNext: boolean): SelectOption[] {
  return [
    ...(withNext ? [{ value: NEXT, label: i + 1 < qs.length ? "Sıradaki soru" : "Anketi bitir" }] : []),
    ...qs.slice(i + 1).map((q, k) => ({ value: q.id, label: `${i + k + 2}. ${q.title.trim() || "Adsız soru"}` })),
    { value: END, label: "Anketi bitir" },
  ];
}

/* ─── Ana bileşen ───────────────────────────────────────── */

export function Builder({ data, template }: { data: BuilderData; template?: string }) {
  const router = useRouter();
  const toast = useWorkspace((s) => s.toast);
  const d = data.draft;
  const owner = data.viewer.role === "OWNER";
  const startTpl = [...TEMPLATES, ...data.saved].find((t) => t.id === template);
  const [picked, setPicked] = useState(!!d || !!startTpl || template === "bos");
  const [title, setTitle] = useState(d?.title ?? startTpl?.title ?? "");
  const [intro, setIntro] = useState(d?.intro ?? startTpl?.intro ?? "");
  const [questions, setQuestions] = useState<Question[]>(
    structuredClone(d?.questions ?? startTpl?.questions ?? BLANK).map((q) => ({ ...q })),
  );
  const [audience, setAudience] = useState<Audience>(
    d?.audience ?? (owner ? { kind: "ALL" } : { kind: "BRANCH", branchId: data.viewer.branchId }),
  );
  const [anonymous, setAnonymous] = useState(d?.anonymous ?? startTpl?.anonymous ?? false);
  const [showResults, setShowResults] = useState(d?.showResults ?? true);
  const [closesOn, setClosesOn] = useState(d?.closesOn ?? "");
  const [busy, setBusy] = useState<"draft" | "send" | null>(null);
  const [preview, setPreview] = useState(false);
  const [hoverQ, setHoverQ] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const [asTemplate, setAsTemplate] = useState(false);

  const all = findIssues({ title, questions });
  const errors = all.filter((x) => x.level === "error");
  const count =
    audience.kind === "ALL"
      ? data.people.length
      : audience.kind === "BRANCH"
        ? data.people.filter((p) => p.branchId === audience.branchId).length
        : audience.ids.length;

  const use = (t: Template | null) => {
    const src = t ? structuredClone(t.questions) : structuredClone(BLANK);
    setQuestions(src);
    setTitle(t?.title ?? "");
    setIntro(t?.intro ?? "");
    setAnonymous(t?.anonymous ?? false);
    setPicked(true);
    window.scrollTo({ top: 0 });
  };

  const patch = (id: string, p: Partial<Question>) =>
    setQuestions((qs) => qs.map((q) => (q.id === id ? { ...q, ...p } : q)));
  const move = (i: number, by: -1 | 1) =>
    setQuestions((qs) => {
      const j = i + by;
      if (j < 0 || j >= qs.length) return qs;
      const n = [...qs];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
  const remove = (id: string) =>
    setQuestions((qs) =>
      qs
        .filter((q) => q.id !== id)
        // Silinen soruya giden kurallar bitişe döner
        .map((q) => ({
          ...q,
          rules: q.rules.map((r) => (r.goto === id ? { ...r, goto: END } : r)),
          otherwise: q.otherwise === id ? NEXT : q.otherwise,
        })),
    );
  const duplicate = (i: number) =>
    setQuestions((qs) => {
      const src = qs[i];
      const copy: Question = {
        ...structuredClone(src),
        id: uid("q"),
        options: src.options?.map((o) => ({ ...o, id: uid("o") })),
        rules: [],
        otherwise: NEXT,
      };
      return [...qs.slice(0, i + 1), copy, ...qs.slice(i + 1)];
    });
  const add = (kind: QKind) => {
    const q = blankQuestion(kind);
    setQuestions((qs) => [...qs, q]);
    requestAnimationFrame(() => document.getElementById(`soru-${q.id}`)?.focus());
  };

  const payload = () => ({
    id: d?.id,
    title: title.trim(),
    intro: intro.trim() || undefined,
    questions,
    audience,
    anonymous,
    showResults,
    closesOn: closesOn || undefined,
  });

  const save = async (send: boolean) => {
    if (send) {
      setTried(true);
      if (errors.length) {
        const q = errors.find((e) => e.qid)?.qid;
        if (q) document.getElementById(`soru-${q}`)?.focus();
        return toast(errors[0].text, "info");
      }
    }
    setBusy(send ? "send" : "draft");
    const r = await saveSurvey(payload(), send).catch(() => null);
    setBusy(null);
    if (!r) return toast("Bağlantı koptu, tekrar dene", "info");
    if (!r.ok) return toast(r.error, "info");
    if (send) {
      toast(`Anket ${r.sentTo} kişiye gitti ✉️`, "success");
      router.push(`/anketler/${r.id}`);
    } else {
      toast("Taslak kaydedildi", "success");
      if (!d) router.replace(`/anketler/${r.id}/duzenle`);
    }
  };

  if (!picked) return <TemplatePicker saved={data.saved} owner={owner && !data.viewOnly} onPick={use} />;

  return (
    <div className="pb-16">
      <Link
        href="/anketler"
        className="inline-flex items-center gap-1.5 pt-2 text-sm text-muted-foreground hover:text-foreground lg:pt-0"
      >
        <ArrowLeft className="size-4" /> Anketler
      </Link>

      <div className="mt-4 grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem] xl:gap-14">
        <div className="min-w-0">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={LIMITS.title}
            placeholder="Anketin adı"
            aria-label="Anketin adı"
            className={cn(
              "w-full bg-transparent font-display text-[2rem] leading-tight font-semibold tracking-tight outline-none placeholder:text-muted-foreground/50 lg:text-[2.5rem]",
              tried && !title.trim() && "placeholder:text-destructive/60",
            )}
          />
          <textarea
            value={intro}
            onChange={(e) => setIntro(e.target.value)}
            maxLength={LIMITS.intro}
            rows={1}
            placeholder="Kısa bir açıklama (isteğe bağlı)"
            aria-label="Açıklama"
            className="mt-2 field-sizing-content w-full resize-none bg-transparent text-muted-foreground outline-none placeholder:text-muted-foreground/60"
          />

          <QuestionList
            questions={questions}
            all={all}
            tried={tried}
            hoverQ={hoverQ}
            setHoverQ={setHoverQ}
            patch={patch}
            move={move}
            remove={remove}
            duplicate={duplicate}
          />

          {questions.length < LIMITS.questions && (
            <div className="mt-6 flex flex-wrap items-center gap-2">
              <span className="mr-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                <Plus className="size-4" /> Soru ekle
              </span>
              {KINDS.map((k) => {
                const Icon = KIND_ICON[k];
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => add(k)}
                    className="flex h-9 items-center gap-1.5 rounded-full border border-border px-3 text-sm transition-colors hover:border-primary/40 hover:bg-primary/5"
                  >
                    <Icon className="size-3.5 text-muted-foreground" /> {KIND_LABEL[k]}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <SendPanel
          data={data}
          audience={audience}
          setAudience={setAudience}
          anonymous={anonymous}
          setAnonymous={setAnonymous}
          showResults={showResults}
          setShowResults={setShowResults}
          closesOn={closesOn}
          setClosesOn={setClosesOn}
          count={count}
          errors={tried ? errors : []}
          busy={busy}
          onPreview={() => setPreview(true)}
          onSave={save}
          onTemplate={
            owner
              ? () => {
                  setTried(true);
                  if (errors.length) return toast(errors[0].text, "info");
                  setAsTemplate(true);
                }
              : undefined
          }
          ro={data.viewOnly}
        />
      </div>

      {owner && (
        <TemplateSheet
          open={asTemplate}
          onClose={() => setAsTemplate(false)}
          initialTitle={title}
          payload={{ intro: intro.trim() || undefined, anonymous, questions }}
        />
      )}

      <Preview
        open={preview}
        onClose={() => setPreview(false)}
        survey={{ title: title || "Adsız anket", intro, questions, anonymous }}
        author={{ name: data.viewer.name, avatar: data.viewer.avatar }}
      />
    </div>
  );
}

/* ─── Şablon seçici ─────────────────────────────────────── */

type Pickable = Template & { by?: string };

/**
 * İki sütunlu şablon seçici: üstte şirketin kaydettikleri (patron kaydeder, herkes kullanır), altta hazırlar.
 * "Boş sayfayla başla" başlığın yanında. Patron kaydedilen şablonu satırın sağından siler.
 */
function TemplatePicker({
  saved,
  owner,
  onPick,
}: {
  saved: Pickable[];
  owner: boolean;
  onPick: (t: Template | null) => void;
}) {
  const toast = useWorkspace((s) => s.toast);
  const [mine, setMine] = useState(saved);
  const [asking, setAsking] = useState<string | null>(null);

  const drop = async (id: string) => {
    setAsking(null);
    const r = await deleteTemplate(id).catch(() => null);
    if (!r?.ok) return toast(r?.error ?? "Bağlantı koptu, tekrar dene", "info");
    setMine((m) => m.filter((t) => t.id !== id));
    toast("Şablon silindi", "success");
  };

  return (
    <div className="pb-16">
      <Link
        href="/anketler"
        className="inline-flex items-center gap-1.5 pt-2 text-sm text-muted-foreground hover:text-foreground lg:pt-0"
      >
        <ArrowLeft className="size-4" /> Anketler
      </Link>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <h1 className="font-display text-[2rem] leading-tight font-semibold tracking-tight lg:text-[2.5rem]">
            Ne sormak istiyorsun?
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">Hazır bir akışı uyarla ya da boş bir sayfayla başla.</p>
        </div>
        <Button variant="outline" onClick={() => onPick(null)}>
          <Plus /> Boş sayfayla başla
        </Button>
      </div>

      {mine.length > 0 && (
        <TemplateGroup title="Şirketin şablonları" note="Kaydedilenler herkesin listesinde çıkar.">
          {mine.map((t, i) => (
            <TemplateRow
              key={t.id}
              t={t}
              i={i}
              by={t.by}
              onPick={() => onPick(t)}
              asking={asking === t.id}
              onAsk={owner ? () => setAsking(t.id) : undefined}
              onCancel={() => setAsking(null)}
              onDelete={() => drop(t.id)}
            />
          ))}
        </TemplateGroup>
      )}

      <TemplateGroup title="Hazır şablonlar">
        {TEMPLATES.map((t, i) => (
          <TemplateRow key={t.id} t={t} i={i + mine.length} onPick={() => onPick(t)} />
        ))}
      </TemplateGroup>
    </div>
  );
}

function TemplateGroup({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
        <h2 className="font-display text-lg font-semibold tracking-tight">{title}</h2>
        {note && <p className="text-xs text-muted-foreground">{note}</p>}
      </div>
      {/* İki sütun; satırlar ince çizgiyle ayrılır (kutu yok) */}
      <ul className="mt-3 grid border-t border-border/70 lg:grid-cols-2 lg:gap-x-10">{children}</ul>
    </section>
  );
}

function TemplateRow({
  t,
  i,
  by,
  onPick,
  asking,
  onAsk,
  onCancel,
  onDelete,
}: {
  t: Template;
  i: number;
  by?: string;
  onPick: () => void;
  asking?: boolean;
  onAsk?: () => void;
  onCancel?: () => void;
  onDelete?: () => void;
}) {
  const reduce = useReducedMotion();
  const branching = t.questions.some((q) => q.rules.length > 0 || q.otherwise !== NEXT);
  const meta = [`${t.questions.length} soru`, branching && "koşullu", t.anonymous && "isimsiz"]
    .filter(Boolean)
    .join(" · ");
  return (
    <motion.li
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(i, 12) * 0.03 }}
      className="group relative border-b border-border/70"
    >
      <button
        type="button"
        onClick={onPick}
        className="flex w-full items-center gap-4 py-4 text-left transition-colors hover:bg-muted/40 sm:px-2"
      >
        <MiniFlow questions={t.questions} />
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{t.title}</span>
          <span className="line-clamp-2 block text-sm text-muted-foreground">
            {t.line || t.intro || "Kendi şablonunuz."}
          </span>
          <span className="mt-1 block text-xs text-muted-foreground/80">
            {meta}
            {by ? ` · ${by.split(" ")[0]} kaydetti` : ""}
          </span>
        </span>
      </button>
      {onAsk &&
        (asking ? (
          <div className="absolute inset-y-0 right-0 flex items-center gap-1 bg-gradient-to-l from-background from-70% pl-8 text-sm">
            <span className="text-destructive">Silinsin mi?</span>
            <button
              type="button"
              onClick={onCancel}
              className="h-8 rounded-lg px-2 text-muted-foreground hover:text-foreground"
            >
              Vazgeç
            </button>
            <button
              type="button"
              onClick={onDelete}
              className="h-8 rounded-lg bg-destructive px-2.5 font-medium text-destructive-foreground"
            >
              Sil
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onAsk}
            aria-label={`${t.title} şablonunu sil`}
            className="absolute top-3 right-1 grid size-8 place-items-center rounded-full text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:bg-muted hover:text-destructive focus-visible:opacity-100 max-lg:opacity-100"
          >
            <Trash2 className="size-4" />
          </button>
        ))}
    </motion.li>
  );
}

/** Patron: anketi şirketin şablonu olarak kaydeder (ad + tek satırlık açıklama) */
function TemplateSheet({
  open,
  onClose,
  initialTitle,
  payload,
}: {
  open: boolean;
  onClose: () => void;
  initialTitle: string;
  payload: { intro?: string; anonymous: boolean; questions: Question[] };
}) {
  const toast = useWorkspace((s) => s.toast);
  const [title, setTitle] = useState(initialTitle);
  const [line, setLine] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Her açılışta anketin güncel adıyla başlasın
  const [lastOpen, setLastOpen] = useState(open);
  if (open !== lastOpen) {
    setLastOpen(open);
    if (open) {
      setTitle(initialTitle);
      setError(null);
    }
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const r = await saveTemplate({ title: title.trim(), line: line.trim() || undefined, ...payload }).catch(() => null);
    setBusy(false);
    if (!r) return setError("Bağlantı koptu, tekrar dene");
    if (!r.ok) return setError(r.error);
    onClose();
    setLine("");
    toast('Şablon kaydedildi; artık herkes "Anket oluştur"da görür', "success");
  };

  return (
    <Sheet open={open} onClose={onClose} title="Şablon olarak kaydet">
      <form onSubmit={submit} className="space-y-4 px-5 pb-5">
        <p className="text-sm text-muted-foreground">
          Sorular ve koşullu yollar şablona girer; kime gideceği ve son gün girmez. Şirketteki herkes bu şablonla anket
          açabilir.
        </p>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Şablonun adı</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={LIMITS.title}
            autoFocus
            className="h-11 w-full rounded-xl border border-input bg-card px-3.5 text-sm outline-none focus:border-primary/60 focus:ring-4 focus:ring-primary/10"
          />
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">
            Ne işe yarar? <span className="font-normal text-muted-foreground">(isteğe bağlı)</span>
          </span>
          <input
            value={line}
            onChange={(e) => setLine(e.target.value)}
            maxLength={160}
            placeholder="Ör. Çeyrek sonunda ekibin nabzını tutar."
            className="h-11 w-full rounded-xl border border-input bg-card px-3.5 text-sm outline-none placeholder:text-muted-foreground/60 focus:border-primary/60 focus:ring-4 focus:ring-primary/10"
          />
        </label>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="ghost" onClick={onClose}>
            Vazgeç
          </Button>
          <Button type="submit" disabled={busy || !title.trim()}>
            <BookmarkPlus /> {busy ? "Kaydediliyor…" : "Kaydet"}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}

/** Şablonun akış şekli: noktalar ve üstten atlayan kemerler */
function MiniFlow({ questions }: { questions: Question[] }) {
  const n = Math.max(1, questions.length);
  const W = 88;
  // Tek soruluk şablonda nokta ortada dursun
  const x = (i: number) => (n === 1 ? W / 2 : 8 + (i * (W - 16)) / (n - 1));
  const arcs: { from: number; to: number }[] = [];
  questions.forEach((_, i) => {
    for (const e of exitsOf({ questions }, i)) {
      if (e.target === END) continue;
      const j = questions.findIndex((q) => q.id === e.target);
      if (j > i + 1) arcs.push({ from: i, to: j });
    }
  });
  return (
    <svg viewBox={`0 0 ${W} 32`} className="h-8 w-[88px] shrink-0 text-primary" aria-hidden>
      {questions.length === 0 ? (
        <>
          <circle cx={W / 2} cy="22" r="4" fill="none" stroke="currentColor" strokeDasharray="2 2" />
          <path d={`M${W / 2 - 2.5} 22 h5 M${W / 2} 19.5 v5`} stroke="currentColor" strokeLinecap="round" />
        </>
      ) : (
        <>
          <line x1={x(0)} x2={x(n - 1)} y1="22" y2="22" stroke="var(--border)" strokeWidth="1.5" />
          {arcs.map((a, k) => (
            <path
              key={k}
              d={`M${x(a.from)} 22 Q${(x(a.from) + x(a.to)) / 2} ${8 - k * 2} ${x(a.to)} 22`}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeOpacity="0.8"
            />
          ))}
          {questions.map((q, i) => (
            <circle key={q.id} cx={x(i)} cy="22" r="3.5" fill="var(--card)" stroke="currentColor" strokeWidth="1.5" />
          ))}
        </>
      )}
    </svg>
  );
}

/* ─── Soru listesi + yol ayrımı çizgileri ───────────────── */

function QuestionList({
  questions,
  all,
  tried,
  hoverQ,
  setHoverQ,
  patch,
  move,
  remove,
  duplicate,
}: {
  questions: Question[];
  all: Issue[];
  tried: boolean;
  hoverQ: string | null;
  setHoverQ: (id: string | null) => void;
  patch: (id: string, p: Partial<Question>) => void;
  move: (i: number, by: -1 | 1) => void;
  remove: (id: string) => void;
  duplicate: (i: number) => void;
}) {
  const list = useRef<HTMLOListElement>(null);
  const [ys, setYs] = useState<{ ys: Record<string, number>; end: number }>({ ys: {}, end: 0 });

  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    const measure = () => {
      const next: Record<string, number> = {};
      el.querySelectorAll<HTMLElement>("[data-qid]").forEach((li) => (next[li.dataset.qid!] = li.offsetTop + 34));
      const end = el.querySelector<HTMLElement>("[data-end]");
      setYs({ ys: next, end: end ? end.offsetTop + end.offsetHeight / 2 : 0 });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [questions]);

  return (
    <div className="relative mt-8">
      <ol ref={list} className="relative lg:pr-24">
        {questions.map((q, i) => (
          <QuestionEditor
            key={q.id}
            q={q}
            i={i}
            qs={questions}
            issues={all.filter((x) => x.qid === q.id && (tried || x.level === "warn"))}
            onHover={setHoverQ}
            patch={(p) => patch(q.id, p)}
            move={(by) => move(i, by)}
            remove={questions.length > 1 ? () => remove(q.id) : undefined}
            duplicate={() => duplicate(i)}
          />
        ))}
        <li data-end className="flex items-center gap-3 border-t border-border/70 py-4 text-sm text-muted-foreground">
          <span className="grid size-7 place-items-center rounded-full border border-dashed border-border text-xs">
            ✓
          </span>
          Bitiş · teşekkür ve mühür
        </li>
      </ol>
      <FlowGutter questions={questions} ys={ys.ys} endY={ys.end} hoverQ={hoverQ} />
    </div>
  );
}

/**
 * Sağdaki ince yol çizgileri: sıradaki soruya düz omurga, atlayan yollar kemer.
 * Kural yolları dolu, "değilse" yolları kesikli. Üzerine gelinen sorunun yolları öne çıkar.
 */
function FlowGutter({
  questions,
  ys,
  endY,
  hoverQ,
}: {
  questions: Question[];
  ys: Record<string, number>;
  endY: number;
  hoverQ: string | null;
}) {
  if (!endY || questions.some((q) => ys[q.id] === undefined)) return null;
  type Edge = { from: string; y1: number; y2: number; rule: boolean; lane: number };
  const edges: Edge[] = [];
  const spine: { y1: number; y2: number; from: string }[] = [];
  questions.forEach((q, i) => {
    const seen = new Set<string>();
    for (const e of exitsOf({ questions }, i)) {
      if (seen.has(e.target)) continue;
      seen.add(e.target);
      const y2 = e.target === END ? endY : ys[e.target];
      if (y2 === undefined) continue;
      const nextId = questions[i + 1]?.id ?? END;
      if (e.target === nextId) spine.push({ y1: ys[q.id], y2, from: q.id });
      else edges.push({ from: q.id, y1: ys[q.id], y2, rule: !!e.ruleId, lane: 0 });
    }
  });
  // Şerit ataması: kısa kemerler içte, kesişen kemerler dışa
  edges.sort((a, b) => a.y2 - a.y1 - (b.y2 - b.y1));
  edges.forEach((e, k) => {
    let lane = 1;
    while (edges.slice(0, k).some((o) => o.lane === lane && o.y1 < e.y2 && e.y1 < o.y2)) lane++;
    e.lane = Math.min(lane, 4);
  });
  const X = 14;
  const h = Math.max(endY + 20, ...Object.values(ys));
  const dim = (from: string) => (hoverQ && hoverQ !== from ? 0.28 : 1);
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute top-0 right-0 hidden w-20 text-primary lg:block"
      style={{ height: h }}
      viewBox={`0 0 80 ${h}`}
      preserveAspectRatio="none"
    >
      {spine.map((s, k) => (
        <line
          key={`s${k}`}
          x1={X}
          x2={X}
          y1={s.y1 + 6}
          y2={s.y2 - 6}
          stroke="var(--border)"
          strokeWidth="1.5"
          style={{ opacity: dim(s.from), transition: "opacity .2s" }}
        />
      ))}
      {edges.map((e, k) => {
        const bx = X + 15 * e.lane;
        const d = `M${X + 5} ${e.y1} C${bx} ${e.y1}, ${bx} ${e.y1}, ${bx} ${e.y1 + 14} L${bx} ${e.y2 - 14} C${bx} ${e.y2}, ${bx} ${e.y2}, ${X + 7} ${e.y2}`;
        return (
          <g key={`e${k}`} style={{ opacity: dim(e.from), transition: "opacity .2s" }}>
            <path
              d={d}
              fill="none"
              stroke={e.rule ? "currentColor" : "var(--muted-foreground)"}
              strokeWidth={hoverQ === e.from ? 2 : 1.5}
              strokeDasharray={e.rule ? undefined : "4 3"}
              strokeLinecap="round"
            />
            <path
              d={`M${X + 12} ${e.y2 - 4} L${X + 7} ${e.y2} L${X + 12} ${e.y2 + 4}`}
              fill="none"
              stroke={e.rule ? "currentColor" : "var(--muted-foreground)"}
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        );
      })}
      {questions.map((q) => (
        <circle
          key={q.id}
          cx={X}
          cy={ys[q.id]}
          r="4"
          fill="var(--background)"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      ))}
      <circle cx={X} cy={endY} r="4" fill="currentColor" />
    </svg>
  );
}

/* ─── Tek soru düzenleyici ──────────────────────────────── */

function QuestionEditor({
  q,
  i,
  qs,
  issues,
  onHover,
  patch,
  move,
  remove,
  duplicate,
}: {
  q: Question;
  i: number;
  qs: Question[];
  issues: Issue[];
  onHover: (id: string | null) => void;
  patch: (p: Partial<Question>) => void;
  move: (by: -1 | 1) => void;
  remove?: () => void;
  duplicate: () => void;
}) {
  const reduce = useReducedMotion();
  const choice = q.kind === "single" || q.kind === "multi";
  const conds = condOptions(q);

  const setKind = (kind: QKind) => {
    if (kind === q.kind) return;
    const toChoice = kind === "single" || kind === "multi";
    const keep = (r: Rule) =>
      r.when.op === "skipped" ||
      (toChoice && choice && (r.when.op === "is" || r.when.op === "includes")) ||
      ((kind === "scale" || kind === "nps") &&
        (q.kind === "scale" || q.kind === "nps") &&
        (r.when.op === "lte" || r.when.op === "gte"));
    patch({
      kind,
      options: toChoice
        ? q.options?.length
          ? q.options
          : [
              { id: uid("o"), label: "" },
              { id: uid("o"), label: "" },
            ]
        : undefined,
      other: toChoice ? !!q.other : undefined,
      look: kind === "scale" ? (q.look ?? "face") : undefined,
      rules: q.rules
        .filter(keep)
        .map((r) =>
          kind === "multi" && r.when.op === "is"
            ? { ...r, when: { op: "includes" as const, value: r.when.value } }
            : kind === "single" && r.when.op === "includes"
              ? { ...r, when: { op: "is" as const, value: r.when.value } }
              : r,
        ),
      required: kind === "text" ? false : q.required,
    });
  };

  const addRule = () => {
    const first = conds.find((c) => !q.rules.some((r) => condKey(r.when) === c.value)) ?? conds[0];
    if (!first) return;
    const after = qs[i + 2]?.id ?? END;
    patch({ rules: [...q.rules, { id: uid("r"), when: parseCond(first.value), goto: after }] });
  };
  const setRule = (id: string, p: Partial<Rule>) =>
    patch({ rules: q.rules.map((r) => (r.id === id ? { ...r, ...p } : r)) });

  const ruleIssue = (rid: string) => issues.find((x) => x.ruleId === rid);

  return (
    <motion.li
      layout={reduce ? false : "position"}
      data-qid={q.id}
      onPointerEnter={() => onHover(q.id)}
      onPointerLeave={() => onHover(null)}
      className="border-t border-border/70 py-6 first:border-0 first:pt-2"
    >
      <div className="flex items-start gap-3">
        <span className="mt-1.5 grid size-7 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-semibold text-primary tabular-nums">
          {i + 1}
        </span>
        <div className="min-w-0 flex-1 space-y-3">
          <input
            id={`soru-${q.id}`}
            value={q.title}
            onChange={(e) => patch({ title: e.target.value })}
            maxLength={LIMITS.question}
            placeholder="Soruyu yaz…"
            aria-label={`${i + 1}. soru`}
            className="w-full bg-transparent font-display text-xl leading-snug font-semibold tracking-tight outline-none placeholder:text-muted-foreground/50"
          />
          {q.help !== undefined ? (
            <div className="flex items-center gap-2">
              <input
                value={q.help}
                onChange={(e) => patch({ help: e.target.value })}
                maxLength={LIMITS.help}
                placeholder="Açıklama"
                aria-label="Soru açıklaması"
                className="w-full bg-transparent text-sm text-muted-foreground outline-none placeholder:text-muted-foreground/50"
                autoFocus={!q.help}
              />
              <button
                type="button"
                aria-label="Açıklamayı kaldır"
                onClick={() => patch({ help: undefined })}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Select
              size="sm"
              value={q.kind}
              onChange={setKind}
              label="Soru türü"
              className="w-40"
              options={KINDS.map((k) => ({ value: k, label: KIND_LABEL[k] }))}
            />
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <Switch
                checked={q.required}
                onChange={(v) => patch({ required: v })}
                label="Zorunlu"
                className="scale-90"
              />
              Zorunlu
            </label>
            {q.kind === "scale" && (
              <div role="radiogroup" aria-label="Görünüm" className="flex rounded-full bg-muted p-0.5 text-xs">
                {(["face", "star"] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    role="radio"
                    aria-checked={q.look === l}
                    onClick={() => patch({ look: l })}
                    className={cn(
                      "rounded-full px-2.5 py-1 transition-colors",
                      q.look === l ? "bg-card text-foreground shadow-sm" : "text-muted-foreground",
                    )}
                  >
                    {l === "face" ? "Yüzler" : "Yıldızlar"}
                  </button>
                ))}
              </div>
            )}
            <div className="ml-auto flex items-center gap-0.5">
              {q.help === undefined && (
                <button
                  type="button"
                  onClick={() => patch({ help: "" })}
                  className="mr-1 rounded-lg px-2 py-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  + Açıklama
                </button>
              )}
              <IconBtn label="Yukarı taşı" onClick={() => move(-1)} disabled={i === 0}>
                <ArrowUp />
              </IconBtn>
              <IconBtn label="Aşağı taşı" onClick={() => move(1)} disabled={i === qs.length - 1}>
                <ArrowDown />
              </IconBtn>
              <IconBtn label="Çoğalt" onClick={duplicate}>
                <Copy />
              </IconBtn>
              {remove && (
                <IconBtn label="Soruyu sil" onClick={remove} danger>
                  <Trash2 />
                </IconBtn>
              )}
            </div>
          </div>

          {/* Türüne göre gövde */}
          {choice && (
            <div className="space-y-1.5">
              {(q.options ?? []).map((o, k) => (
                <div key={o.id} className="group flex items-center gap-2.5">
                  <span
                    aria-hidden
                    className={cn(
                      "size-4 shrink-0 border border-border",
                      q.kind === "multi" ? "rounded" : "rounded-full",
                    )}
                  />
                  <input
                    value={o.label}
                    maxLength={LIMITS.option}
                    onChange={(e) =>
                      patch({ options: q.options!.map((x) => (x.id === o.id ? { ...x, label: e.target.value } : x)) })
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && (q.options?.length ?? 0) < LIMITS.options) {
                        e.preventDefault();
                        const n = { id: uid("o"), label: "" };
                        const opts = [...q.options!];
                        opts.splice(k + 1, 0, n);
                        patch({ options: opts });
                        requestAnimationFrame(() => document.getElementById(`sec-${n.id}`)?.focus());
                      }
                    }}
                    id={`sec-${o.id}`}
                    placeholder={`Seçenek ${k + 1}`}
                    aria-label={`Seçenek ${k + 1}`}
                    className="h-9 min-w-0 flex-1 border-b border-transparent bg-transparent text-sm outline-none placeholder:text-muted-foreground/60 hover:border-border focus:border-primary"
                  />
                  {(q.options?.length ?? 0) > 1 && (
                    <IconBtn
                      label="Seçeneği sil"
                      onClick={() => patch({ options: q.options!.filter((x) => x.id !== o.id) })}
                      className="opacity-60 group-hover:opacity-100"
                    >
                      <X />
                    </IconBtn>
                  )}
                </div>
              ))}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1">
                {(q.options?.length ?? 0) < LIMITS.options && (
                  <button
                    type="button"
                    onClick={() => {
                      const n = { id: uid("o"), label: "" };
                      patch({ options: [...(q.options ?? []), n] });
                      requestAnimationFrame(() => document.getElementById(`sec-${n.id}`)?.focus());
                    }}
                    className="text-sm font-medium text-primary hover:underline"
                  >
                    + Seçenek ekle
                  </button>
                )}
                <label className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Switch
                    checked={!!q.other}
                    onChange={(v) => patch({ other: v })}
                    label="Diğer seçeneği"
                    className="scale-90"
                  />
                  “Diğer” de olsun
                </label>
              </div>
            </div>
          )}
          {q.kind === "yesno" && (
            <div className="flex gap-2" aria-hidden>
              {["Evet", "Hayır"].map((l) => (
                <span key={l} className="rounded-full border border-border px-4 py-1.5 text-sm text-muted-foreground">
                  {l}
                </span>
              ))}
            </div>
          )}
          {q.kind === "scale" && (
            <div className="flex gap-3 text-muted-foreground" aria-hidden>
              {[1, 2, 3, 4, 5].map((n) =>
                q.look === "star" ? (
                  <StarGlyph key={n} filled={false} className="size-6" />
                ) : (
                  <span key={n} className="flex flex-col items-center gap-1">
                    <Face value={n} className="size-7" />
                    <span className="hidden text-[10px] sm:block">{SCALE_LABELS[n - 1]}</span>
                  </span>
                ),
              )}
            </div>
          )}
          {q.kind === "nps" && (
            <div className="flex gap-1" aria-hidden>
              {Array.from({ length: 11 }, (_, n) => (
                <span
                  key={n}
                  className="grid h-7 flex-1 place-items-center rounded-md border border-border text-xs text-muted-foreground tabular-nums"
                >
                  {n}
                </span>
              ))}
            </div>
          )}
          {q.kind === "text" && (
            <div className="h-9 border-b border-dashed border-border text-sm text-muted-foreground/60">Kısa yanıt…</div>
          )}

          {/* Yol ayrımı */}
          <div className="space-y-2 pt-1">
            {q.rules.map((r) => {
              const bad = ruleIssue(r.id);
              return (
                <div key={r.id}>
                  <div className="flex flex-wrap items-center gap-2">
                    <GitBranch className="size-3.5 shrink-0 text-primary" />
                    <Select
                      size="sm"
                      value={conds.some((c) => c.value === condKey(r.when)) ? condKey(r.when) : (conds[0]?.value ?? "")}
                      onChange={(v) => setRule(r.id, { when: parseCond(v) })}
                      label="Koşul"
                      className="w-44 sm:w-52"
                      options={conds.length ? conds : [{ value: "", label: "Koşul yok" }]}
                    />
                    <span className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground">→</span>
                      <Select
                        size="sm"
                        value={r.goto}
                        onChange={(v) => setRule(r.id, { goto: v })}
                        label="Nereye"
                        className="w-44 sm:w-56"
                        options={targetOptions(qs, i, false).concat(
                          targetOptions(qs, i, false).some((t) => t.value === r.goto)
                            ? []
                            : [{ value: r.goto, label: "Geride kalan soru ⚠" }],
                        )}
                      />
                    </span>
                    <IconBtn label="Koşulu sil" onClick={() => patch({ rules: q.rules.filter((x) => x.id !== r.id) })}>
                      <X />
                    </IconBtn>
                  </div>
                  {bad && <IssueLine issue={bad} className="mt-1 ml-5.5" />}
                </div>
              );
            })}
            <div className="flex flex-wrap items-center gap-2">
              <span className="w-3.5" aria-hidden />
              <span className="text-sm text-muted-foreground">{q.rules.length ? "Değilse" : "Sonra"} →</span>
              <Select
                size="sm"
                value={q.otherwise}
                onChange={(v) => patch({ otherwise: v })}
                label={q.rules.length ? "Değilse nereye" : "Sonra nereye"}
                className="w-44 sm:w-56"
                options={targetOptions(qs, i, true).concat(
                  targetOptions(qs, i, true).some((t) => t.value === q.otherwise)
                    ? []
                    : [{ value: q.otherwise, label: "Geride kalan soru ⚠" }],
                )}
              />
              {conds.length > 0 && q.rules.length < LIMITS.rules && (
                <button
                  type="button"
                  onClick={addRule}
                  className="ml-1 text-sm font-medium text-primary hover:underline"
                >
                  + Koşul ekle
                </button>
              )}
            </div>
          </div>

          <AnimatePresence initial={false}>
            {issues
              .filter((x) => !x.ruleId)
              .map((x) => (
                <motion.div
                  key={x.text}
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                >
                  <IssueLine issue={x} />
                </motion.div>
              ))}
          </AnimatePresence>
        </div>
      </div>
    </motion.li>
  );
}

function IssueLine({ issue, className }: { issue: Issue; className?: string }) {
  return (
    <p
      className={cn(
        "flex items-start gap-1.5 text-xs",
        issue.level === "error" ? "text-destructive" : "text-warning",
        className,
      )}
    >
      <AlertTriangle className="mt-px size-3.5 shrink-0" />
      {issue.text}
    </p>
  );
}

function IconBtn({
  label,
  onClick,
  children,
  disabled,
  danger,
  className,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  disabled?: boolean;
  danger?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors disabled:opacity-30 [&_svg]:size-3.5",
        danger ? "hover:bg-destructive/10 hover:text-destructive" : "hover:bg-muted hover:text-foreground",
        className,
      )}
    >
      {children}
    </button>
  );
}

/* ─── Gönderim paneli ───────────────────────────────────── */

function SendPanel({
  data,
  audience,
  setAudience,
  anonymous,
  setAnonymous,
  showResults,
  setShowResults,
  closesOn,
  setClosesOn,
  count,
  errors,
  busy,
  onPreview,
  onSave,
  onTemplate,
  ro,
}: {
  data: BuilderData;
  audience: Audience;
  setAudience: (a: Audience) => void;
  anonymous: boolean;
  setAnonymous: (v: boolean) => void;
  showResults: boolean;
  setShowResults: (v: boolean) => void;
  closesOn: string;
  setClosesOn: (v: string) => void;
  count: number;
  errors: Issue[];
  busy: "draft" | "send" | null;
  onPreview: () => void;
  /** Yalnızca patron: anketi şirketin şablonu olarak kaydet */
  onTemplate?: () => void;
  onSave: (send: boolean) => void;
  ro: boolean;
}) {
  const owner = data.viewer.role === "OWNER";
  const [q, setQ] = useState("");
  const kinds: { id: Audience["kind"]; label: string }[] = [
    ...(owner ? [{ id: "ALL" as const, label: "Herkes" }] : []),
    { id: "BRANCH", label: "Şube" },
    { id: "PEOPLE", label: "Kişiler" },
  ];
  const ids = audience.kind === "PEOPLE" ? audience.ids : [];
  const shown = data.people.filter(
    (p) => !q.trim() || p.name.toLocaleLowerCase("tr").includes(q.trim().toLocaleLowerCase("tr")),
  );
  const myBranch = data.branches.find((b) => b.id === data.viewer.branchId)?.name ?? "Şuben";

  return (
    <aside className="min-w-0 space-y-6 lg:sticky lg:top-24 lg:self-start">
      <section>
        <h2 className="font-display text-base font-semibold tracking-tight">Kime soruyorsun?</h2>
        <div role="radiogroup" aria-label="Kitle" className="mt-3 flex rounded-full bg-muted p-1 text-sm">
          {kinds.map((k) => (
            <button
              key={k.id}
              type="button"
              role="radio"
              aria-checked={audience.kind === k.id}
              onClick={() =>
                setAudience(
                  k.id === "ALL"
                    ? { kind: "ALL" }
                    : k.id === "BRANCH"
                      ? {
                          kind: "BRANCH",
                          branchId:
                            audience.kind === "BRANCH"
                              ? audience.branchId
                              : (data.branches[0]?.id ?? data.viewer.branchId),
                        }
                      : { kind: "PEOPLE", ids },
                )
              }
              className={cn(
                "flex-1 rounded-full px-3 py-1.5 transition-colors",
                audience.kind === k.id
                  ? "bg-card font-medium text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {k.label}
            </button>
          ))}
        </div>
        {audience.kind === "BRANCH" &&
          (owner && data.branches.length > 1 ? (
            <Select
              size="sm"
              className="mt-3"
              value={audience.branchId}
              onChange={(v) => setAudience({ kind: "BRANCH", branchId: v })}
              label="Şube"
              options={data.branches.map((b) => ({ value: b.id, label: `${b.name} şubesi` }))}
            />
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">{myBranch} şubesindeki herkes</p>
          ))}
        {audience.kind === "PEOPLE" && (
          <div className="mt-3">
            <label className="relative block">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Kişi ara"
                aria-label="Kişi ara"
                className="h-9 w-full rounded-lg border border-border bg-transparent pr-3 pl-8 text-sm outline-none focus:border-primary/50"
              />
            </label>
            <ul className="mt-2 max-h-56 space-y-0.5 overflow-y-auto">
              {shown.map((p) => {
                const on = ids.includes(p.id);
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      onClick={() =>
                        setAudience({ kind: "PEOPLE", ids: on ? ids.filter((x) => x !== p.id) : [...ids, p.id] })
                      }
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm transition-colors",
                        on ? "bg-primary/10" : "hover:bg-muted",
                      )}
                    >
                      <Avatar name={p.name} avatar={p.avatar} size="xs" />
                      <span className="min-w-0 flex-1 truncate">{p.name}</span>
                      <span
                        aria-hidden
                        className={cn(
                          "grid size-4 place-items-center rounded border text-[10px]",
                          on ? "border-primary bg-primary text-primary-foreground" : "border-border",
                        )}
                      >
                        {on && "✓"}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        <p className="mt-3 text-sm">
          <span className="font-medium tabular-nums">{count}</span>{" "}
          <span className="text-muted-foreground">kişiye gidecek</span>
        </p>
      </section>

      <section className="space-y-4 border-t border-border/70 pt-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="flex items-center gap-1.5 text-sm font-medium">
              <Lock className="size-3.5" /> İsimsiz yanıtlar
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Kimin ne dediği hiç kaydedilmez. Yanıt bir kez verilir, sonuçlar 3 yanıttan sonra açılır.
            </p>
          </div>
          <Switch checked={anonymous} onChange={setAnonymous} label="İsimsiz yanıtlar" />
        </div>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-medium">Yanıtlayanlar da sonuçları görsün</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Yanıtladıktan sonra toplu sonuçları görürler; isimleri değil.
            </p>
          </div>
          <Switch checked={showResults} onChange={setShowResults} label="Sonuçları yanıtlayanlar da görsün" />
        </div>
        <div>
          <p className="text-sm font-medium">Son gün</p>
          <DatePicker
            value={closesOn}
            onChange={setClosesOn}
            min={data.today}
            placeholder="Süresiz (sen bitirene kadar)"
            label="Son gün"
            className="mt-2"
          />
        </div>
      </section>

      {errors.length > 0 && (
        <section className="space-y-1.5 border-t border-border/70 pt-5" aria-live="polite">
          <p className="text-sm font-medium text-destructive">Göndermeden önce</p>
          {errors.slice(0, 4).map((e, k) => (
            <button
              key={k}
              type="button"
              onClick={() => e.qid && document.getElementById(`soru-${e.qid}`)?.focus()}
              className="block text-left text-xs text-destructive hover:underline"
            >
              · {e.text}
            </button>
          ))}
        </section>
      )}

      {!ro && (
        <div className="space-y-2 border-t border-border/70 pt-5">
          <Button className="w-full" onClick={() => onSave(true)} disabled={!!busy || count === 0}>
            <Send /> {busy === "send" ? "Gönderiliyor…" : "Gönder"}
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="flex-1" onClick={onPreview}>
              <Eye /> Önizle
            </Button>
            <Button variant="ghost" size="sm" className="flex-1" onClick={() => onSave(false)} disabled={!!busy}>
              {busy === "draft" ? "Kaydediliyor…" : "Taslak kaydet"}
            </Button>
          </div>
          {onTemplate && (
            <button
              type="button"
              onClick={onTemplate}
              className="flex w-full items-center justify-center gap-1.5 pt-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              <BookmarkPlus className="size-4" /> Şablon olarak kaydet
            </button>
          )}
        </div>
      )}
    </aside>
  );
}

/* ─── Önizleme: yanıtlayan gözüyle ──────────────────────── */

function Preview({
  open,
  onClose,
  survey,
  author,
}: {
  open: boolean;
  onClose: () => void;
  survey: React.ComponentProps<typeof Responder>["survey"];
  author: { name: string; avatar?: string };
}) {
  const [key, setKey] = useState(0);
  const mounted = useMounted();
  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal
          aria-label="Önizleme"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onKeyDown={(e) => e.key === "Escape" && onClose()}
          className="fixed inset-0 z-[60] overflow-y-auto bg-background"
        >
          <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-border/70 bg-background/90 px-4 py-3 backdrop-blur sm:px-6">
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Eye className="size-4" /> Yanıtlayan gözüyle önizleme · hiçbir şey gönderilmez
            </p>
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="sm" onClick={() => setKey((k) => k + 1)}>
                Baştan
              </Button>
              <Button variant="outline" size="sm" onClick={onClose} autoFocus>
                <X /> Kapat
              </Button>
            </div>
          </div>
          <div className="px-4 py-10 sm:px-6 sm:py-16">
            <Responder
              key={key}
              survey={survey}
              author={author}
              mode="preview"
              after={<Button onClick={onClose}>Düzenlemeye dön</Button>}
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
