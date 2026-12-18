"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, FolderKanban, MessageSquarePlus, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { ColorDot } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Segmented, TextArea, TextInput } from "@/components/ui/form-bits";
import { Sheet } from "@/components/ui/sheet";
import { relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/stores/workspace";
import { checkIn } from "../actions";
import {
  NOTE_MAX,
  numInput,
  parseNum,
  valueLine,
  withUnit,
  type Checkin,
  type GoalView,
  type Mood,
  type ResultView,
} from "../types";
import { MoodTag, moodOptions, PaceBar } from "./bits";

export type PersonLite = { id: string; name: string; avatar?: string; title?: string };

/** Güncelleme geçmişi önce bu kadar satır */
const FIRST = 4;

/** Kısa güncelleme formu: sayı ya da yapıldı + gidişat + not */
function CheckinForm({
  goal,
  result,
  onDone,
  onCancel,
}: {
  goal: GoalView;
  result?: ResultView;
  onDone: (g: GoalView, summit: boolean) => void;
  onCancel: () => void;
}) {
  const toast = useWorkspace((s) => s.toast);
  const [value, setValue] = useState(result?.kind === "NUMBER" ? numInput(result.current ?? result.start) : "");
  const [done, setDone] = useState(result?.kind === "CHECK" ? (result.done ? "yes" : "no") : "no");
  const [mood, setMood] = useState<Mood>(goal.mood);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const n = parseNum(value);
    if (result?.kind === "NUMBER" && (value.trim() === "" || !Number.isFinite(n)))
      return toast("Yeni değeri yaz", "info");
    setBusy(true);
    const r = await checkIn({
      goalId: goal.id,
      resultId: result?.id,
      value: result?.kind === "NUMBER" ? n : undefined,
      done: result?.kind === "CHECK" ? done === "yes" : undefined,
      mood,
      note: note.trim() || undefined,
    }).catch(() => null);
    setBusy(false);
    if (!r) return toast("Bağlantı koptu, tekrar dene", "info");
    if (!r.ok) return toast(r.error, "info");
    onDone(r.goal, r.summit);
  };

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      className="overflow-hidden"
    >
      <div className="space-y-3 pt-3 pb-1">
        {result?.kind === "NUMBER" && (
          <label className="flex items-center gap-3">
            <span className="w-24 shrink-0 text-sm text-muted-foreground">Yeni değer</span>
            <TextInput
              autoFocus
              inputMode="decimal"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className="h-10 max-w-40"
              aria-label="Yeni değer"
            />
            {result.unit && <span className="text-sm text-muted-foreground">{result.unit}</span>}
          </label>
        )}
        {result?.kind === "CHECK" && (
          <Segmented
            value={done}
            onChange={setDone}
            options={[
              { value: "yes", label: "Yapıldı" },
              { value: "no", label: "Henüz değil" },
            ]}
          />
        )}
        <Segmented value={mood} onChange={setMood} options={moodOptions} />
        <TextArea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={NOTE_MAX}
          rows={2}
          placeholder={result ? "Kısa bir not (isteğe bağlı)" : "Ne oldu, ne yapıyoruz?"}
          autoFocus={!result || result.kind === "PROJECT"}
        />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onCancel}>
            Vazgeç
          </Button>
          <Button size="sm" onClick={save} disabled={busy || (!result && !note.trim())}>
            <Check /> Kaydet
          </Button>
        </div>
      </div>
    </motion.div>
  );
}

function ResultRow({
  r,
  goal,
  expected,
  person,
  editing,
  onEdit,
  onCancel,
  onSaved,
  readOnly,
}: {
  r: ResultView;
  goal: GoalView;
  expected: number | null;
  person?: PersonLite;
  editing: boolean;
  onEdit: () => void;
  onCancel: () => void;
  onSaved: (g: GoalView, summit: boolean) => void;
  readOnly: boolean;
}) {
  const detail =
    r.kind === "NUMBER" ? (
      <span className="tabular-nums">{valueLine(r)}</span>
    ) : r.kind === "CHECK" ? (
      <span className={cn(r.done && "text-success")}>{r.done ? "Yapıldı" : "Henüz değil"}</span>
    ) : r.project ? (
      r.project.linkable ? (
        <Link
          href={`/projeler/${r.project.id}`}
          className="inline-flex items-center gap-1.5 hover:text-foreground hover:underline"
        >
          <ColorDot color={r.project.color} custom={r.project.customColor} /> {r.project.name}
        </Link>
      ) : (
        <span className="inline-flex items-center gap-1.5">
          <ColorDot color={r.project.color} custom={r.project.customColor} /> {r.project.name}
        </span>
      )
    ) : (
      <span>Proje bulunamadı</span>
    );

  return (
    <li className="py-3.5">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">{r.title}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
            {r.kind === "PROJECT" && <FolderKanban className="size-3.5" />}
            {detail}
            {person && (
              <span className="inline-flex items-center gap-1">
                <span aria-hidden>·</span>
                <Avatar name={person.name} avatar={person.avatar} size="xs" className="size-4 text-[8px]" />
                {person.name.split(" ")[0]}
              </span>
            )}
          </p>
        </div>
        <span className="font-display text-lg font-semibold tabular-nums">%{r.percent}</span>
      </div>
      <PaceBar percent={r.percent} expected={expected} className="mt-2" />
      {!readOnly && r.canUpdate && !editing && (
        <button type="button" onClick={onEdit} className="mt-2 text-xs font-medium text-primary hover:underline">
          {r.kind === "PROJECT" ? "Not düş" : "Güncelle"}
        </button>
      )}
      <AnimatePresence initial={false}>
        {editing && <CheckinForm goal={goal} result={r} onDone={onSaved} onCancel={onCancel} />}
      </AnimatePresence>
    </li>
  );
}

function History({ goal, people, now }: { goal: GoalView; people: Map<string, PersonLite>; now: string }) {
  const [all, setAll] = useState(false);
  const list = all ? goal.checkins : goal.checkins.slice(0, FIRST);
  if (!goal.checkins.length)
    return <p className="text-sm text-muted-foreground">Henüz güncelleme yok. İlk adım hep en zorudur.</p>;
  const resultOf = (c: Checkin) => goal.results.find((r) => r.id === c.resultId);
  return (
    <>
      <ol className="relative space-y-4 before:absolute before:top-2 before:bottom-2 before:left-[11px] before:w-px before:bg-border">
        {list.map((c) => {
          const p = people.get(c.userId);
          const r = resultOf(c);
          return (
            <li key={c.id} className="relative flex gap-3">
              <Avatar name={p?.name ?? "?"} avatar={p?.avatar} size="xs" className="ring-4 ring-card" />
              <div className="min-w-0 flex-1 text-sm">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="font-medium">{p?.name.split(" ")[0] ?? "Biri"}</span>
                  <span className="text-xs text-muted-foreground" suppressHydrationWarning>
                    {relativeTime(c.at, now)}
                  </span>
                  <MoodTag mood={c.mood} />
                </p>
                {r && (
                  <p className="text-xs text-muted-foreground">
                    {r.title}
                    {c.value !== undefined && (
                      <>
                        {" → "}
                        <span className="font-medium text-foreground tabular-nums">{withUnit(c.value, r.unit)}</span>
                      </>
                    )}
                    {c.done !== undefined && (
                      <span className="font-medium text-foreground"> → {c.done ? "yapıldı" : "henüz değil"}</span>
                    )}
                  </p>
                )}
                {c.note && <p className="mt-1 text-pretty">{c.note}</p>}
              </div>
            </li>
          );
        })}
      </ol>
      {goal.checkins.length > FIRST && (
        <button
          type="button"
          onClick={() => setAll((v) => !v)}
          className="mt-3 text-sm font-medium text-primary hover:underline"
        >
          {all ? "Daha az göster" : `Daha eskileri göster (${goal.checkins.length - FIRST})`}
        </button>
      )}
    </>
  );
}

/** Hedefin ayrıntısı: anahtar sonuçlar, güncelleme ve geçmiş */
export function GoalSheet({
  goal,
  n,
  scopeName,
  people,
  expected,
  now,
  readOnly,
  onClose,
  onChange,
  onEdit,
  onDelete,
}: {
  goal: GoalView | null;
  n: number;
  scopeName: string;
  people: Map<string, PersonLite>;
  expected: number | null;
  now: string;
  readOnly: boolean;
  onClose: () => void;
  onChange: (g: GoalView, summit: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const owner = goal ? people.get(goal.ownerId) : undefined;
  const saved = (g: GoalView, summit: boolean) => {
    setEditing(null);
    onChange(g, summit);
  };

  return (
    <Sheet
      open={!!goal}
      onClose={() => {
        setEditing(null);
        setConfirm(false);
        onClose();
      }}
      title={goal ? `${n}. ${goal.title}` : ""}
      actions={
        goal?.canEdit && !readOnly ? (
          <>
            <button
              type="button"
              onClick={onEdit}
              aria-label="Hedefi düzenle"
              className="grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <Pencil className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => setConfirm(true)}
              aria-label="Hedefi sil"
              className="grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="size-4" />
            </button>
          </>
        ) : null
      }
    >
      {goal && (
        <div className="space-y-6 px-5 pb-6">
          {confirm && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
              <span className="flex-1">Hedef ve tüm güncellemeleri silinsin mi?</span>
              <Button variant="ghost" size="sm" onClick={() => setConfirm(false)}>
                Vazgeç
              </Button>
              <Button
                size="sm"
                className="bg-destructive text-destructive-foreground shadow-none hover:bg-destructive/90"
                onClick={onDelete}
              >
                Sil
              </Button>
            </div>
          )}

          <div>
            {goal.why && <p className="text-pretty text-muted-foreground">{goal.why}</p>}
            <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
              <span>{scopeName}</span>
              {owner && (
                <>
                  <span aria-hidden>·</span>
                  <span className="inline-flex items-center gap-1.5">
                    <Avatar name={owner.name} avatar={owner.avatar} size="xs" className="size-4 text-[8px]" />
                    {owner.name}
                  </span>
                </>
              )}
              <span aria-hidden>·</span>
              <MoodTag mood={goal.mood} />
            </p>
            <div className="mt-4 flex items-end gap-4">
              <span className="font-display text-4xl font-semibold tracking-tight tabular-nums">%{goal.percent}</span>
              <span className="pb-1.5 text-sm text-muted-foreground">
                {goal.percent >= 100
                  ? "Zirvede 🏔️"
                  : expected === null
                    ? "Dönem başlamadı"
                    : expected >= 1
                      ? "Dönem bitti"
                      : `Dönemin %${Math.round(expected * 100)}'i geçti`}
              </span>
            </div>
            <PaceBar percent={goal.percent} expected={expected} thick className="mt-2" />
          </div>

          <section>
            <h3 className="font-display text-base font-semibold tracking-tight">Anahtar sonuçlar</h3>
            <ul className="divide-y divide-border/70">
              {goal.results.map((r) => (
                <ResultRow
                  key={r.id}
                  r={r}
                  goal={goal}
                  expected={expected}
                  person={r.ownerId ? people.get(r.ownerId) : undefined}
                  editing={editing === r.id}
                  onEdit={() => setEditing(r.id)}
                  onCancel={() => setEditing(null)}
                  onSaved={saved}
                  readOnly={readOnly}
                />
              ))}
            </ul>
          </section>

          <section>
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-base font-semibold tracking-tight">Güncellemeler</h3>
              {goal.canNote && !readOnly && editing !== "note" && (
                <button
                  type="button"
                  onClick={() => setEditing("note")}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                >
                  <MessageSquarePlus className="size-4" /> Not düş
                </button>
              )}
            </div>
            <AnimatePresence initial={false}>
              {editing === "note" && <CheckinForm goal={goal} onDone={saved} onCancel={() => setEditing(null)} />}
            </AnimatePresence>
            <div className="mt-4">
              <History goal={goal} people={people} now={now} />
            </div>
          </section>
        </div>
      )}
    </Sheet>
  );
}
