"use client";

import { motion } from "motion/react";
import { ArrowLeft, BellRing, Download, Flag, Lock, PenLine, Table2, BarChart3, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { GuniEmpty } from "@/features/guni/empty";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/stores/workspace";
import { answerSurvey, closeSurvey, deleteSurvey, remindSurvey, surveyCsv } from "../actions";
import { audienceText } from "../rules";
import type { QResult, SurveyDetail } from "../server";
import { ANON_MIN, KIND_LABEL, NEXT, timeLeft, type Answers } from "../types";
import { KIND_ICON, shortDate } from "./bits";
import { Columns, OptionBars, Paths, ResultTable, TextAnswers } from "./charts";
import { Responder } from "./responder";

/**
 * Tek anket. Yanıtlayabilen ve henüz yanıtlamamış (ya da "düzelt" diyen) kişi yanıtlama akışını görür;
 * diğerleri sonuçları (yetkisi varsa) ya da kısa bir durum yazısını.
 */
export function SurveyPage({ data, answer }: { data: SurveyDetail; answer: boolean }) {
  const s = data.survey;
  const router = useRouter();
  const toast = useWorkspace((x) => x.toast);
  const people = new Map(data.people.map((p) => [p.id, p]));
  const author = people.get(s.authorId);
  const branchName = (id: string) => data.branches.find((b) => b.id === id)?.name ?? "Şube";
  // Yanıtlama bu açılışta karar verilir: gönderince sayfa tazelense de mühür anı yerinde kalır
  const [asking, setAsking] = useState(data.canAnswer && (!data.responded || answer));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const left = s.status === "OPEN" ? timeLeft(s.closesOn, data.today) : null;
  const meta = [
    author ? `${author.name}` : null,
    audienceText(s.audience, branchName),
    s.anonymous ? "İsimsiz" : null,
    s.status === "CLOSED" ? `Bitti${s.closedAt ? ` · ${shortDate(s.closedAt)}` : ""}` : left,
  ].filter(Boolean);

  const run = async (key: string, fn: () => Promise<{ ok: true } | { ok: false; error: string }>, done: string) => {
    setBusy(key);
    const r = await fn().catch(() => null);
    setBusy(null);
    if (!r) return toast("Bağlantı koptu, tekrar dene", "info");
    if (!r.ok) return toast(r.error, "info");
    toast(done, "success");
    router.refresh();
  };

  const csv = async () => {
    setBusy("csv");
    const r = await surveyCsv(s.id).catch(() => null);
    setBusy(null);
    if (!r) return toast("Bağlantı koptu, tekrar dene", "info");
    if (!r.ok) return toast(r.error, "info");
    const url = URL.createObjectURL(new Blob([r.csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = r.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const submit = async (answers: Answers) => {
    const r = await answerSurvey({ id: s.id, answers }).catch(() => null);
    if (!r) return { ok: false, error: "Bağlantı koptu, tekrar dene" };
    if (!r.ok) return { ok: false, error: r.error, qid: "qid" in r ? r.qid : undefined };
    if (r.edited) toast("Yanıtın güncellendi", "success");
    return { ok: true };
  };

  if (asking)
    return (
      <div className="pb-16">
        <BackLink />
        <div className="mt-6 lg:mt-10">
          <Responder
            survey={s}
            author={author}
            initial={data.mine}
            mode="live"
            skipCover={answer && data.responded}
            onSubmit={submit}
            after={
              <>
                {s.showResults && (
                  <Button
                    onClick={() => {
                      setAsking(false);
                      router.replace(`/anketler/${s.id}`);
                      router.refresh();
                    }}
                  >
                    <BarChart3 /> Sonuçlara bak
                  </Button>
                )}
                <Button variant={s.showResults ? "ghost" : "primary"} onClick={() => router.push("/anketler")}>
                  Anketlere dön
                </Button>
              </>
            }
          />
        </div>
      </div>
    );

  const r = data.results;
  return (
    <div className="pb-16">
      <BackLink />
      <motion.header
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="mt-4 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between"
      >
        <div className="min-w-0">
          <h1 className="font-display text-[2rem] leading-tight font-semibold tracking-tight text-balance lg:text-[2.5rem]">
            {s.title}
          </h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
            {author && <Avatar name={author.name} avatar={author.avatar} size="xs" />}
            {meta.map((m, i) => (
              <span key={i} className="inline-flex items-center gap-2">
                {i > 0 && <span aria-hidden>·</span>}
                {m === "İsimsiz" ? (
                  <span className="inline-flex items-center gap-1">
                    <Lock className="size-3.5" /> İsimsiz
                  </span>
                ) : (
                  m
                )}
              </span>
            ))}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {data.canAnswer && data.responded && !s.anonymous && (
            <Button variant="outline" size="sm" onClick={() => router.push(`/anketler/${s.id}?yanitla=1`)}>
              <PenLine /> Yanıtını düzelt
            </Button>
          )}
          {data.manage && s.status === "OPEN" && data.rate.done < data.rate.of && (
            <Button
              variant="outline"
              size="sm"
              disabled={busy === "remind"}
              onClick={() =>
                run(
                  "remind",
                  async () => {
                    const x = await remindSurvey(s.id);
                    return x.ok ? { ok: true } : x;
                  },
                  `${data.rate.of - data.rate.done} kişiye hatırlattım 🔔`,
                )
              }
            >
              <BellRing /> Hatırlat
            </Button>
          )}
          {data.manage && r && !r.hidden && r.total > 0 && (
            <Button variant="outline" size="sm" onClick={csv} disabled={busy === "csv"}>
              <Download /> CSV
            </Button>
          )}
          {data.manage && s.status === "OPEN" && (
            <Button
              variant="outline"
              size="sm"
              disabled={busy === "close"}
              onClick={() => run("close", () => closeSurvey(s.id), "Anket bitti, sonuçlar kilitlendi")}
            >
              <Flag /> Anketi bitir
            </Button>
          )}
          {data.manage &&
            (s.authorId === data.viewer.id || data.viewer.role === "OWNER") &&
            (confirmDelete ? (
              <span className="flex items-center gap-1 text-sm">
                <span className="px-1 text-destructive">Silinsin mi?</span>
                <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>
                  Vazgeç
                </Button>
                <Button
                  size="sm"
                  className="bg-destructive text-destructive-foreground shadow-none hover:bg-destructive/90 hover:shadow-none"
                  disabled={busy === "delete"}
                  onClick={async () => {
                    setBusy("delete");
                    const x = await deleteSurvey(s.id).catch(() => null);
                    setBusy(null);
                    if (!x || !x.ok) return toast(x ? x.error : "Bağlantı koptu", "info");
                    toast("Anket silindi", "info");
                    router.push("/anketler");
                  }}
                >
                  Sil
                </Button>
              </span>
            ) : (
              <Button
                variant="ghost"
                size="icon"
                aria-label="Anketi sil"
                title="Anketi sil"
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 />
              </Button>
            ))}
        </div>
      </motion.header>

      {/* Yanıt oranı */}
      {(data.manage || r) && (
        <section className="mt-8 grid gap-6 border-y border-border/70 py-5 sm:grid-cols-[auto_1fr] sm:items-center sm:gap-10">
          <div>
            <p className="font-display text-4xl font-semibold tracking-tight tabular-nums">
              {data.rate.done}
              <span className="text-muted-foreground">/{data.rate.of}</span>
            </p>
            <p className="text-sm text-muted-foreground">kişi yanıtladı</p>
          </div>
          <div className="min-w-0">
            <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
              <motion.div
                className="h-full rounded-full bg-primary"
                initial={{ width: 0 }}
                animate={{ width: `${data.rate.of ? (data.rate.done / data.rate.of) * 100 : 0}%` }}
                transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
            {data.waiting && data.waiting.length > 0 ? (
              <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <span className="flex -space-x-1.5">
                  {data.waiting.slice(0, 6).map((id) => {
                    const u = people.get(id);
                    return u ? (
                      <Avatar key={id} name={u.name} avatar={u.avatar} size="xs" className="ring-2 ring-background" />
                    ) : null;
                  })}
                </span>
                {data.waiting
                  .slice(0, 3)
                  .map((id) => people.get(id)?.name.split(" ")[0])
                  .filter(Boolean)
                  .join(", ")}
                {data.waiting.length > 3 ? ` ve ${data.waiting.length - 3} kişi daha` : ""}
                {s.status === "OPEN" ? " bekleniyor" : " yanıtlamadı"}
              </p>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">
                {data.rate.done >= data.rate.of && data.rate.of > 0
                  ? "Herkes yanıtladı 🎉"
                  : s.anonymous && data.manage
                    ? `${data.rate.of - data.rate.done} kişi henüz yanıtlamadı. İsimsiz ankette kim olduğu görünmez.`
                    : ""}
              </p>
            )}
          </div>
        </section>
      )}

      {/* Sonuçlar */}
      {!r ? (
        <GuniEmpty
          mood={data.responded ? "happy" : "relax"}
          className="mt-8"
          title={
            data.responded ? "Yanıtın mühürlendi" : s.status === "CLOSED" ? "Bu anket bitti" : "Sonuçlar paylaşılmıyor"
          }
          text={
            data.responded
              ? s.showResults
                ? "Sonuçlar anket bitince açılacak."
                : `Sonuçları yalnızca ${author?.name.split(" ")[0] ?? "soran kişi"} görüyor.`
              : "Bu anketin sonuçları yalnızca soran kişiye açık."
          }
        />
      ) : r.hidden ? (
        <GuniEmpty
          mood="think"
          className="mt-8"
          title={`Şimdilik ${r.total} yanıt var`}
          text={`İsimsiz anketlerde sonuçlar ${ANON_MIN} yanıttan sonra açılır; böylece kimse kimin ne dediğini tahmin edemez.`}
        />
      ) : r.total === 0 ? (
        <GuniEmpty
          mood="relax"
          className="mt-8"
          title="Henüz yanıt yok"
          text="İlk yanıt gelince sonuçlar burada belirecek."
        />
      ) : (
        <div className="mt-10 grid gap-x-14 gap-y-10 xl:grid-cols-[minmax(0,1fr)_20rem]">
          <ol className="min-w-0 space-y-10">
            {r.questions.map((q, i) => (
              <QuestionResult key={q.qid} q={q} n={i + 1} people={people} />
            ))}
          </ol>
          {s.questions.some((q) => q.rules.length > 0 || q.otherwise !== NEXT) && (
            <aside className="min-w-0 xl:sticky xl:top-24 xl:self-start">
              <h2 className="font-display text-lg font-semibold tracking-tight">Kim hangi yoldan geçti</h2>
              <p className="mt-1 mb-4 text-sm text-muted-foreground">
                Koşullu sorularda yanıtlar ekibi farklı yollara ayırdı.
              </p>
              <Paths
                flows={r.flows}
                questions={s.questions.map((q) => ({
                  id: q.id,
                  title: q.title,
                  branching: q.rules.length > 0 || q.otherwise !== NEXT,
                }))}
              />
            </aside>
          )}
        </div>
      )}
    </div>
  );
}

function BackLink() {
  return (
    <Link
      href="/anketler"
      className="inline-flex items-center gap-1.5 pt-2 text-sm text-muted-foreground hover:text-foreground lg:pt-0"
    >
      <ArrowLeft className="size-4" /> Anketler
    </Link>
  );
}

function QuestionResult({
  q,
  n,
  people,
}: {
  q: QResult;
  n: number;
  people: Map<string, { name: string; avatar?: string }>;
}) {
  const [table, setTable] = useState(false);
  const Icon = KIND_ICON[q.kind];
  const chartable = !!q.options || !!q.dist;
  return (
    <li className="min-w-0 border-t border-border/70 pt-6 first:border-0 first:pt-0">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="tabular-nums">{n}.</span>
            <Icon className="size-3.5" /> {KIND_LABEL[q.kind]}
            <span aria-hidden>·</span>
            {q.answered === q.reached ? `${q.answered} yanıt` : `${q.reached} kişi gördü · ${q.answered} yanıtladı`}
          </p>
          <h3 className="mt-1 font-display text-lg leading-snug font-semibold tracking-tight">{q.title}</h3>
        </div>
        {chartable && (
          <button
            type="button"
            onClick={() => setTable((v) => !v)}
            className="flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-pressed={table}
          >
            {table ? <BarChart3 className="size-3.5" /> : <Table2 className="size-3.5" />}
            {table ? "Grafik" : "Tablo"}
          </button>
        )}
      </div>
      {q.nps && !table && (
        <p className="mt-3 flex items-baseline gap-2">
          <span className="font-display text-3xl font-semibold tracking-tight tabular-nums">
            {q.nps.score > 0 ? "+" : ""}
            {q.nps.score}
          </span>
          <span className="text-sm text-muted-foreground">tavsiye skoru (destekçi − eleştiren)</span>
        </p>
      )}
      <div className={cn("mt-4", q.kind === "text" ? "" : "max-w-2xl")}>
        {q.answered === 0 ? (
          <p className="text-sm text-muted-foreground">Bu soruya henüz yanıt yok.</p>
        ) : table && chartable ? (
          <ResultTable q={q} />
        ) : q.options ? (
          <OptionBars options={q.options} answered={q.answered} people={people} />
        ) : q.dist ? (
          <Columns q={q} />
        ) : (
          <TextAnswers texts={q.texts ?? []} people={people} />
        )}
        {q.others && q.others.length > 0 && !table && (
          <div className="mt-4">
            <p className="mb-2 text-xs text-muted-foreground">“Diğer” diyenler yazdı:</p>
            <TextAnswers texts={q.others.map((t) => ({ t }))} people={people} />
          </div>
        )}
      </div>
    </li>
  );
}
