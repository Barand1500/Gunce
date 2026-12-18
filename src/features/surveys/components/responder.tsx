"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ArrowRight, Check, CornerDownLeft, Lock } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { cn } from "@/lib/utils";
import { isAnswered, nextOf } from "../logic";
import {
  END,
  OTHER,
  SCALE_LABELS,
  minutesFor,
  optionsOf,
  rangeOf,
  type AnswerValue,
  type Answers,
  type Question,
  type Survey,
} from "../types";
import { Face, KeyHint, Seal, StarGlyph } from "./bits";

type Props = {
  survey: Pick<Survey, "title" | "intro" | "questions" | "anonymous">;
  author?: { name: string; avatar?: string };
  initial?: Answers | null;
  /** preview: hiçbir şey gönderilmez, sonda "Önizleme bitti" */
  mode: "live" | "preview";
  onSubmit?: (answers: Answers) => Promise<{ ok: boolean; error?: string; qid?: string }>;
  /** Mühürden sonra gösterilecek düğmeler */
  after?: React.ReactNode;
  /** Kapağı atla (yanıt düzeltirken) */
  skipCover?: boolean;
};

/**
 * Yanıtlama: bir seferde tek soru. Koşullu akış motoru (logic.nextOf) sıradaki soruyu seçer; "Geri" izlenen
 * yoldan döner. Klavye: 1–9 seçer, Enter ilerler. Tek seçimli sorular seçilince kendiliğinden ilerler.
 * Bitince küçük bir mühür basılır.
 */
export function Responder({ survey, author, initial, mode, onSubmit, after, skipCover }: Props) {
  const reduce = useReducedMotion();
  const qs = survey.questions;
  const [answers, setAnswers] = useState<Answers>(initial ?? {});
  const [stage, setStage] = useState<"cover" | "ask" | "done">(skipCover || !qs.length ? "ask" : "cover");
  const [trail, setTrail] = useState<string[]>(qs[0] ? [qs[0].id] : []);
  const [dir, setDir] = useState<1 | -1>(1);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const cur = qs.find((q) => q.id === trail[trail.length - 1]);
  const a = cur ? answers[cur.id] : undefined;
  const next = cur ? nextOf({ questions: qs }, cur.id, a) : END;
  const last = next === END;
  const canGo = !!cur && (!cur.required || isAnswered(cur, a)) && !(a?.c?.includes(OTHER) && !a.other?.trim());

  const set = (v: AnswerValue | undefined) => {
    if (!cur) return;
    setError(null);
    setAnswers((s) => {
      const n = { ...s };
      if (v) n[cur.id] = v;
      else delete n[cur.id];
      return n;
    });
  };

  const submit = useCallback(
    async (all: Answers) => {
      if (mode === "preview" || !onSubmit) {
        setStage("done");
        return;
      }
      setBusy(true);
      // Yalnızca izlenen yoldaki yanıtlar gider (sunucu da ayrıca süzer)
      const onPath = Object.fromEntries(trail.filter((id) => all[id]).map((id) => [id, all[id]]));
      const r = await onSubmit(onPath);
      setBusy(false);
      if (r.ok) setStage("done");
      else {
        setError(r.error ?? "Gönderilemedi");
        if (r.qid && trail.includes(r.qid)) setTrail((t) => t.slice(0, t.indexOf(r.qid!) + 1));
      }
    },
    [mode, onSubmit, trail],
  );

  const forward = useCallback(
    (override?: AnswerValue) => {
      if (!cur || busy) return;
      const value = override ?? answers[cur.id];
      if (cur.required && !isAnswered(cur, value)) return setError("Bu soru zorunlu");
      if (value?.c?.includes(OTHER) && !value.other?.trim()) return setError('"Diğer" için kısa bir şey yaz');
      const to = nextOf({ questions: qs }, cur.id, value);
      if (to === END) return void submit(override ? { ...answers, [cur.id]: override } : answers);
      setDir(1);
      setTrail((t) => [...t, to]);
    },
    [answers, busy, cur, qs, submit],
  );

  const back = () => {
    if (trail.length <= 1) return setStage(skipCover ? "ask" : "cover");
    setDir(-1);
    setError(null);
    setTrail((t) => t.slice(0, -1));
  };

  // Seçince ilerleyen sorular: küçük bir gecikmeyle (seçimin görülmesi için)
  const pickTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(pickTimer.current), []);
  const pickAndGo = (v: AnswerValue) => {
    set(v);
    clearTimeout(pickTimer.current);
    pickTimer.current = setTimeout(() => forward(v), reduce ? 60 : 280);
  };

  // Klavye: 1–9 seçenek, Enter ileri
  useEffect(() => {
    if (stage === "cover") {
      const onKey = (e: KeyboardEvent) => {
        if (e.key === "Enter" && !(e.target instanceof HTMLTextAreaElement)) {
          e.preventDefault();
          setStage("ask");
        }
      };
      window.addEventListener("keydown", onKey);
      return () => window.removeEventListener("keydown", onKey);
    }
    if (stage !== "ask" || !cur) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = t instanceof HTMLTextAreaElement || (t instanceof HTMLInputElement && t.type === "text");
      if (e.key === "Enter" && !e.shiftKey && !e.metaKey && !e.ctrlKey) {
        if (t instanceof HTMLButtonElement && !typing) return; // düğmenin kendi tıklaması çalışsın
        e.preventDefault();
        forward();
        return;
      }
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = Number(e.key);
      if (!Number.isInteger(k) || e.key.length !== 1) return;
      const opts = [...optionsOf(cur), ...(cur.other ? [{ id: OTHER, label: "Diğer" }] : [])];
      if (cur.kind === "single" || cur.kind === "yesno") {
        const o = opts[k - 1];
        if (o?.id === OTHER) set({ c: [OTHER], other: a?.other });
        else if (o) pickAndGo({ c: [o.id] });
      } else if (cur.kind === "multi") {
        const o = opts[k - 1];
        if (o) {
          const c = a?.c ?? [];
          set({ ...a, c: c.includes(o.id) ? c.filter((x) => x !== o.id) : [...c, o.id] });
        }
      } else if (cur.kind === "scale" && k >= 1 && k <= 5) pickAndGo({ n: k });
      else if (cur.kind === "nps" && k >= 0 && k <= 9) pickAndGo({ n: k });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const idx = cur ? qs.indexOf(cur) : 0;
  // İlerleme: soru sırası (yalnızca ileri atlandığı için sıra hep artar)
  const progress = stage === "done" ? 1 : stage === "cover" ? 0 : idx / Math.max(1, qs.length);

  const slide = reduce
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : {
        initial: { opacity: 0, y: dir * 28 },
        animate: { opacity: 1, y: 0 },
        exit: { opacity: 0, y: dir * -20 },
      };

  return (
    <div className="mx-auto w-full max-w-2xl">
      {/* İlerleme: ince bir yol, üstünde yürüyen nokta */}
      <div className="relative mb-6 h-4" aria-hidden>
        <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-border" />
        <motion.div
          className="absolute top-1/2 left-0 h-[2px] -translate-y-1/2 rounded-full bg-primary"
          initial={false}
          animate={{ width: `${progress * 100}%` }}
          transition={{ duration: reduce ? 0 : 0.45, ease: [0.22, 1, 0.36, 1] }}
        />
        <motion.div
          className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary ring-4 ring-background"
          initial={false}
          animate={{ left: `${progress * 100}%` }}
          transition={{ duration: reduce ? 0 : 0.45, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {stage === "cover" && (
          <motion.section key="cover" {...slide} transition={{ duration: 0.3 }} className="py-6 sm:py-10">
            {author && (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Avatar name={author.name} avatar={author.avatar} size="xs" />
                {author.name.split(" ")[0]} soruyor
              </p>
            )}
            <h2 className="mt-4 font-display text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">
              {survey.title}
            </h2>
            {survey.intro && <p className="mt-3 max-w-prose text-muted-foreground">{survey.intro}</p>}
            <p className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              <span>{qs.length} soru</span>
              <span>{minutesFor(qs.length)}</span>
              {survey.anonymous && (
                <span className="inline-flex items-center gap-1">
                  <Lock className="size-3.5" /> Kimin ne dediği kaydedilmez
                </span>
              )}
            </p>
            <div className="mt-8 flex items-center gap-3">
              <Button size="lg" onClick={() => setStage("ask")} autoFocus>
                Başla <ArrowRight />
              </Button>
              <span className="hidden items-center gap-1 text-xs text-muted-foreground sm:flex">
                ya da <KeyHint k="Enter" className="px-1.5" />
              </span>
            </div>
          </motion.section>
        )}

        {stage === "ask" && cur && (
          <motion.section key={cur.id} {...slide} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}>
            <p className="text-sm text-muted-foreground">
              Soru {idx + 1}
              {!cur.required && <span> · isteğe bağlı</span>}
            </p>
            <h2 className="mt-2 font-display text-2xl leading-snug font-semibold tracking-tight text-balance sm:text-[1.75rem]">
              {cur.title}
            </h2>
            {cur.help && <p className="mt-2 text-muted-foreground">{cur.help}</p>}

            <div className="mt-6">
              <AnswerInput q={cur} a={a} set={set} pickAndGo={pickAndGo} />
            </div>

            {error && (
              <p role="alert" className="mt-4 text-sm font-medium text-destructive">
                {error}
              </p>
            )}

            <div className="mt-8 flex items-center justify-between gap-3">
              <Button variant="ghost" size="sm" onClick={back}>
                <ArrowLeft /> Geri
              </Button>
              <div className="flex items-center gap-3">
                <span className="hidden items-center gap-1 text-xs text-muted-foreground sm:flex">
                  <CornerDownLeft className="size-3.5" /> Enter
                </span>
                <Button onClick={() => forward()} disabled={busy || (!canGo && cur.required)}>
                  {last
                    ? mode === "preview"
                      ? "Bitir"
                      : "Gönder"
                    : !isAnswered(cur, a) && !cur.required
                      ? "Atla"
                      : "İleri"}
                  {last ? <Check /> : <ArrowRight />}
                </Button>
              </div>
            </div>
          </motion.section>
        )}

        {stage === "done" && (
          <motion.section
            key="done"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-col items-center py-8 text-center sm:py-12"
          >
            <div className="relative grid size-32 place-items-center">
              {!reduce && (
                <motion.span
                  aria-hidden
                  className="absolute inset-3 rounded-full border-2 border-primary/40"
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: [0.9, 1.5], opacity: [0.7, 0] }}
                  transition={{ delay: 0.32, duration: 0.7, ease: "easeOut" }}
                />
              )}
              <motion.div
                initial={reduce ? { opacity: 0 } : { scale: 1.9, rotate: -28, opacity: 0, y: -30 }}
                animate={reduce ? { opacity: 1 } : { scale: 1, rotate: -9, opacity: 1, y: 0 }}
                transition={reduce ? { duration: 0.2 } : { type: "spring", stiffness: 420, damping: 16, mass: 0.9 }}
              >
                <Seal className="size-28 drop-shadow-[0_10px_18px_color-mix(in_srgb,var(--sunset-4)_35%,transparent)]" />
              </motion.div>
            </div>
            <motion.h2
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: reduce ? 0 : 0.35 }}
              className="mt-6 font-display text-2xl font-semibold tracking-tight"
            >
              {mode === "preview" ? "Önizleme bitti" : "Yanıtın mühürlendi"}
            </motion.h2>
            <motion.p
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: reduce ? 0 : 0.45 }}
              className="mt-2 max-w-sm text-sm text-muted-foreground"
            >
              {mode === "preview"
                ? "Yanıtlayanlar bu yolu böyle görecek. Hiçbir şey gönderilmedi."
                : survey.anonymous
                  ? "Teşekkürler. Yanıtın adın olmadan kaydedildi."
                  : "Teşekkürler. Anket bitene kadar yanıtını değiştirebilirsin."}
            </motion.p>
            {after && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: reduce ? 0 : 0.55 }}
                className="mt-6 flex flex-wrap justify-center gap-2"
              >
                {after}
              </motion.div>
            )}
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ─── Soru türlerine göre giriş ─────────────────────────── */

function AnswerInput({
  q,
  a,
  set,
  pickAndGo,
}: {
  q: Question;
  a?: AnswerValue;
  set: (v: AnswerValue | undefined) => void;
  pickAndGo: (v: AnswerValue) => void;
}) {
  if (q.kind === "single" || q.kind === "yesno" || q.kind === "multi") {
    const multi = q.kind === "multi";
    const opts = [...optionsOf(q), ...(q.other ? [{ id: OTHER, label: "Diğer" }] : [])];
    const chosen = a?.c ?? [];
    return (
      <div
        role={multi ? "group" : "radiogroup"}
        aria-label={q.title}
        className={cn("grid gap-2", q.kind === "yesno" && "sm:grid-cols-2")}
      >
        {opts.map((o, i) => {
          const on = chosen.includes(o.id);
          return (
            <div key={o.id}>
              <button
                type="button"
                role={multi ? "checkbox" : "radio"}
                aria-checked={on}
                onClick={() => {
                  if (multi) set({ ...a, c: on ? chosen.filter((x) => x !== o.id) : [...chosen, o.id] });
                  else if (o.id === OTHER) set({ c: [OTHER], other: a?.other });
                  else pickAndGo({ c: [o.id] });
                }}
                className={cn(
                  "group flex min-h-12 w-full items-center gap-3 rounded-xl border px-4 py-2.5 text-left transition-[border-color,background-color,transform] active:scale-[0.99]",
                  on ? "border-primary bg-primary/8" : "border-border bg-card hover:border-primary/40",
                )}
              >
                <KeyHint k={String(i + 1)} className={cn(on && "border-primary/50 text-primary")} />
                <span className={cn("flex-1", on && "font-medium")}>{o.label}</span>
                <span
                  aria-hidden
                  className={cn(
                    "grid size-5 shrink-0 place-items-center border transition-colors",
                    multi ? "rounded-md" : "rounded-full",
                    on ? "border-primary bg-primary text-primary-foreground" : "border-border",
                  )}
                >
                  {on && <Check className="size-3" strokeWidth={3} />}
                </span>
              </button>
              {o.id === OTHER && on && (
                <input
                  autoFocus
                  value={a?.other ?? ""}
                  maxLength={120}
                  onChange={(e) => set({ ...a, c: chosen, other: e.target.value })}
                  placeholder="Kısaca yaz"
                  aria-label="Diğer"
                  className="mt-2 h-11 w-full rounded-xl border border-border bg-transparent px-4 outline-none focus:border-primary"
                />
              )}
            </div>
          );
        })}
        {multi && <p className="text-xs text-muted-foreground">Birden fazla seçebilirsin.</p>}
      </div>
    );
  }

  if (q.kind === "scale") {
    const v = a?.n;
    return (
      <div>
        <div
          role="radiogroup"
          aria-label={q.title}
          className="flex items-end justify-between gap-1 sm:justify-start sm:gap-3"
        >
          {[1, 2, 3, 4, 5].map((n) => {
            const on = v === n;
            const lit = q.look === "star" ? (v ?? 0) >= n : on;
            return (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={`${n} · ${SCALE_LABELS[n - 1]}`}
                onClick={() => pickAndGo({ n })}
                className={cn(
                  "group flex flex-col items-center gap-1.5 rounded-xl px-2 py-2 transition-[color,transform] hover:-translate-y-0.5 active:scale-95",
                  lit ? "text-primary" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {q.look === "star" ? (
                  <StarGlyph filled={lit} className="size-10 sm:size-11" />
                ) : (
                  <Face value={n} className={cn("size-10 transition-transform sm:size-12", on && "scale-110")} />
                )}
                <span className={cn("text-[11px] whitespace-nowrap", on ? "font-medium text-foreground" : "")}>
                  {SCALE_LABELS[n - 1]}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (q.kind === "nps") {
    const [lo, hi] = rangeOf("nps")!;
    const v = a?.n;
    return (
      <div>
        <div role="radiogroup" aria-label={q.title} className="grid grid-cols-6 gap-1.5 sm:grid-cols-11">
          {Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).map((n) => {
            const on = v === n;
            return (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => pickAndGo({ n })}
                className={cn(
                  "h-11 rounded-xl border text-sm font-medium tabular-nums transition-[border-color,background-color,transform] active:scale-95",
                  on
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card hover:border-primary/40",
                )}
              >
                {n}
              </button>
            );
          })}
        </div>
        <div className="mt-2 flex justify-between text-xs text-muted-foreground">
          <span>0 · Hiç önermem</span>
          <span>10 · Kesinlikle</span>
        </div>
      </div>
    );
  }

  return (
    <div>
      <textarea
        autoFocus
        value={a?.t ?? ""}
        maxLength={600}
        rows={3}
        onChange={(e) => set(e.target.value ? { t: e.target.value } : undefined)}
        placeholder="Yanıtını yaz…"
        aria-label={q.title}
        className="w-full resize-none border-b-2 border-border bg-transparent py-2 text-lg outline-none placeholder:text-muted-foreground/70 focus:border-primary"
      />
      <p className="mt-2 text-xs text-muted-foreground">Alt satır için Shift + Enter</p>
    </div>
  );
}
