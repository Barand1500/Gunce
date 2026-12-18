"use client";

import { motion } from "motion/react";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Confetti } from "@/components/motion/confetti";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { GuniEmpty } from "@/features/guni/empty";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/stores/workspace";
import { deleteGoal } from "../actions";
import type { GoalsData } from "../server";
import { daysLeft, elapsed, paceOf, periodLabel, periodMonths, type GoalView } from "../types";
import { FlagNo, MoodTag, PaceBar } from "./bits";
import { GoalForm } from "./goal-form";
import { GoalSheet, type PersonLite } from "./goal-sheet";
import { GoalMountain } from "./mountain";

const PACE = {
  summit: { label: "Zirvede", tone: "text-success" },
  // Sorumlunun gidişat seçimi ayrı; bu yalnızca takvime göre: "Yolunda · takvimin gerisinde" çelişki gibi okunmasın
  behind: { label: "takvimin gerisinde", tone: "text-muted-foreground" },
  missed: { label: "Kaldı", tone: "text-muted-foreground" },
  ahead: { label: "Önde", tone: "text-success" },
  ok: null,
} as const;

function GoalRow({
  g,
  n,
  person,
  expected,
  pace,
  onOpen,
}: {
  g: GoalView;
  n: number;
  person?: PersonLite;
  expected: number | null;
  pace: keyof typeof PACE;
  onOpen: () => void;
}) {
  const p = PACE[pace];
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="group -mx-3 flex w-[calc(100%+1.5rem)] flex-col gap-3 rounded-xl px-3 py-4 text-left transition-colors hover:bg-muted/50 sm:flex-row sm:items-center sm:gap-5"
      >
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <FlagNo n={n} summit={g.percent >= 100} className="mt-0.5" />
          <div className="min-w-0 flex-1">
            <p className="font-medium text-pretty group-hover:text-primary">{g.title}</p>
            <p className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
              {person && (
                <span className="inline-flex items-center gap-1.5">
                  <Avatar name={person.name} avatar={person.avatar} size="xs" className="size-4 text-[8px]" />
                  {person.name}
                </span>
              )}
              {pace !== "summit" && pace !== "missed" && <MoodTag mood={g.mood} />}
              {p && <span className={cn("font-medium", p.tone)}>{pace === "summit" ? "Zirvede 🏔️" : p.label}</span>}
              <span>{g.results.length} anahtar sonuç</span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 pl-10 sm:w-56 sm:pl-0">
          <PaceBar percent={g.percent} expected={expected} className="flex-1" />
          <span className="w-14 text-right font-display text-lg font-semibold tabular-nums">%{g.percent}</span>
        </div>
      </button>
    </li>
  );
}

export function GoalsView({ data, initialId }: { data: GoalsData; initialId?: string }) {
  const router = useRouter();
  const toast = useWorkspace((s) => s.toast);
  const [goals, setGoals] = useState<GoalView[]>(data.goals);
  const [openId, setOpenId] = useState<string | null>(
    initialId && data.goals.some((g) => g.id === initialId) ? initialId : null,
  );
  const [form, setForm] = useState<{ edit: GoalView | null } | null>(null);
  const [party, setParty] = useState(0);
  const mountainRef = useRef<HTMLDivElement>(null);

  // Dönem değişince sunucudan yeni liste gelir
  const [seen, setSeen] = useState(data.goals);
  if (seen !== data.goals) {
    setSeen(data.goals);
    setGoals(data.goals);
  }

  const ro = data.viewOnly;
  const live = data.period === data.current;
  const e = elapsed(data.period, data.now);
  const expected = e > 0 && e < 1 ? e : null;
  const people = new Map<string, PersonLite>(data.people.map((p) => [p.id, p]));
  const branchName = (id: string | null) =>
    id ? `${data.branches.find((b) => b.id === id)?.name ?? "Şube"} şubesi` : "Şirket geneli";

  // Numara: şirket geneli önce, sonra şubeler — dağdaki bayrakla listedeki numara aynı
  const groups = [
    { id: null as string | null, goals: goals.filter((g) => g.branchId === null) },
    ...[...new Set(goals.map((g) => g.branchId).filter((b): b is string => !!b))].map((b) => ({
      id: b as string | null,
      goals: goals.filter((g) => g.branchId === b),
    })),
  ].filter((x) => x.goals.length);
  const ordered = groups.flatMap((x) => x.goals);
  const numOf = (id: string) => ordered.findIndex((g) => g.id === id) + 1;
  const opened = goals.find((g) => g.id === openId) ?? null;

  const summitCount = goals.filter((g) => g.percent >= 100).length;
  const left = daysLeft(data.period, data.now);
  const subtitle = [
    periodMonths(data.period),
    data.period < data.current
      ? "Bitti"
      : data.period > data.current
        ? "Planlanıyor"
        : left
          ? `${left} gün kaldı`
          : null,
    goals.length ? `${goals.length} hedef${summitCount ? ` · ${summitCount} zirvede` : ""}` : null,
  ].filter(Boolean);

  const periodHint = (p: string) => (p === data.current ? " · şimdi" : p > data.current ? " · plan" : "");
  const editable = data.periods.filter((p) => p >= data.current).sort();
  const canCreate = !ro && data.scopes.length > 0;

  const replace = (g: GoalView) =>
    setGoals((gs) => (gs.some((x) => x.id === g.id) ? gs.map((x) => (x.id === g.id ? g : x)) : [...gs, g]));

  return (
    <div className="pb-10">
      <motion.header
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col gap-4 pt-2 sm:flex-row sm:items-end sm:justify-between lg:pt-0"
      >
        <div>
          <h1 className="font-display text-[2rem] leading-tight font-semibold tracking-tight lg:text-[2.75rem]">
            Hedefler
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{subtitle.join(" · ")}</p>
        </div>
        <div className="flex items-center gap-2">
          <Select
            value={data.period}
            onChange={(p) => router.push(p === data.current ? "/hedefler" : `/hedefler?donem=${p}`)}
            options={data.periods.map((p) => ({ value: p, label: periodLabel(p) + periodHint(p) }))}
            label="Dönem"
            className="w-52"
          />
          {canCreate && (
            <Button onClick={() => setForm({ edit: null })} className="shrink-0">
              <Plus /> Hedef koy
            </Button>
          )}
        </div>
      </motion.header>

      {/* Dağ */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.05 }}
        ref={mountainRef}
        className="relative mt-6 h-[220px] overflow-hidden rounded-3xl sm:h-[260px] lg:h-[300px]"
        style={{ background: "linear-gradient(170deg, var(--sunset-4) 0%, var(--sunset-2) 55%, var(--sunset-1) 100%)" }}
      >
        <GoalMountain
          key={data.period}
          peaks={ordered.map((g) => ({ id: g.id, n: numOf(g.id), title: g.title, percent: g.percent }))}
          expected={live ? expected : null}
          onPick={setOpenId}
        />
        {party > 0 && <Confetti key={party} seed={party} count={40} />}
        {!goals.length && (
          <p className="pointer-events-none absolute inset-x-0 top-5 text-center font-display text-lg font-semibold text-brand-foreground/90">
            Dağ boş. Bu dönem nereye tırmanıyoruz?
          </p>
        )}
      </motion.div>

      {goals.length ? (
        <div className="mt-8 space-y-10">
          {groups.map((grp) => (
            <section key={grp.id ?? "sirket"} aria-label={branchName(grp.id)}>
              <h2 className="font-display text-lg font-semibold tracking-tight">{branchName(grp.id)}</h2>
              <ul className="mt-1 divide-y divide-border/70">
                {grp.goals.map((g) => (
                  <GoalRow
                    key={g.id}
                    g={g}
                    n={numOf(g.id)}
                    person={people.get(g.ownerId)}
                    expected={expected}
                    pace={paceOf(g.percent, data.period, data.now)}
                    onOpen={() => setOpenId(g.id)}
                  />
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <GuniEmpty
          mood="happy"
          className="mt-4"
          title={data.period > data.current ? "Bu dönemin planı boş" : "Bu dönem için hedef yok"}
          text={
            canCreate
              ? "Üç beş hedef yeter. Her birine, vardığımızı nasıl anlayacağımızı yaz."
              : "Hedefler konunca burada, dağın yamacında görünecek."
          }
          action={canCreate ? { label: "İlk hedefi koy", onClick: () => setForm({ edit: null }) } : undefined}
        />
      )}

      <GoalSheet
        goal={opened}
        n={opened ? numOf(opened.id) : 0}
        scopeName={opened ? branchName(opened.branchId) : ""}
        people={people}
        expected={expected}
        now={data.now}
        readOnly={ro}
        onClose={() => setOpenId(null)}
        onChange={(g, summit) => {
          replace(g);
          if (summit) {
            // Pencere kapanır: bayrağın zirveye yürüyüşü ve konfeti görünsün
            setOpenId(null);
            setParty((n) => n + 1);
            setTimeout(() => mountainRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 250);
            toast("Zirve! Hedef tamamlandı 🏔️", "success");
          } else toast("Güncellendi", "success");
        }}
        onEdit={() => opened && setForm({ edit: opened })}
        onDelete={async () => {
          if (!opened) return;
          const r = await deleteGoal(opened.id).catch(() => null);
          if (!r) return toast("Bağlantı koptu, tekrar dene", "info");
          if (!r.ok) return toast(r.error, "info");
          setGoals((gs) => gs.filter((x) => x.id !== opened.id));
          setOpenId(null);
          toast("Hedef silindi", "info");
        }}
      />

      <GoalForm
        open={!!form}
        onClose={() => setForm(null)}
        initial={form?.edit ?? null}
        period={data.period}
        periods={editable.length ? editable : [data.current]}
        scopes={data.scopes}
        branches={data.branches}
        people={data.people}
        projects={data.projects}
        onSaved={(g, created) => {
          setForm(null);
          if (g.period !== data.period) {
            toast(`Hedef ${periodLabel(g.period)} dönemine kondu`, "success");
            router.push(`/hedefler?donem=${g.period}&hedef=${g.id}`);
            return;
          }
          replace(g);
          if (created) setOpenId(g.id);
          toast(created ? "Hedef kondu 🚩" : "Hedef güncellendi", "success");
        }}
      />
    </div>
  );
}
