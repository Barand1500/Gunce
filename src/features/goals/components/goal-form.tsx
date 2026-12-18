"use client";

import { AnimatePresence, motion } from "motion/react";
import { Plus, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label, Segmented, TextInput } from "@/components/ui/form-bits";
import { Select } from "@/components/ui/select";
import { Sheet } from "@/components/ui/sheet";
import { useWorkspace } from "@/stores/workspace";
import { saveGoal } from "../actions";
import {
  MAX_RESULTS,
  RESULT_TITLE_MAX,
  TITLE_MAX,
  UNITS,
  WHY_MAX,
  numInput,
  parseNum,
  periodLabel,
  type GoalView,
  type ResultKind,
} from "../types";

type Person = { id: string; name: string; branchId: string; role: string };
type ProjectLite = { id: string; name: string };

type ResultDraft = {
  key: string;
  id?: string;
  kind: ResultKind;
  title: string;
  ownerId: string;
  projectId: string;
  start: string;
  target: string;
  unit: string;
};

let seq = 0;
const blank = (): ResultDraft => ({
  key: `r${++seq}`,
  kind: "NUMBER",
  title: "",
  ownerId: "",
  projectId: "",
  start: "0",
  target: "",
  unit: "",
});

const KINDS: { value: ResultKind; label: string }[] = [
  { value: "NUMBER", label: "Sayı" },
  { value: "PROJECT", label: "Proje" },
  { value: "CHECK", label: "Yapıldı mı" },
];

const toNum = parseNum;
const numText = numInput;

/** Hedef koy / düzenle. Anahtar sonuçlar 1–5; türüne göre alanlar değişir. */
export function GoalForm({
  open,
  onClose,
  initial,
  period,
  periods,
  scopes,
  branches,
  people,
  projects,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  /** Düzenlenen hedef (yoksa yeni) */
  initial: GoalView | null;
  period: string;
  /** Seçilebilir dönemler (bu dönem ve sonrası) */
  periods: string[];
  /** Hedef konabilecek kapsamlar (null = şirket geneli) */
  scopes: (string | null)[];
  branches: { id: string; name: string }[];
  people: Person[];
  projects: ProjectLite[];
  onSaved: (g: GoalView, created: boolean) => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title={initial ? "Hedefi düzenle" : "Yeni hedef"} className="lg:max-w-2xl">
      {open && (
        <FormBody
          key={initial?.id ?? "new"}
          initial={initial}
          period={period}
          periods={periods}
          scopes={scopes}
          branches={branches}
          people={people}
          projects={projects}
          onSaved={onSaved}
          onClose={onClose}
        />
      )}
    </Sheet>
  );
}

function FormBody({
  initial,
  period,
  periods,
  scopes,
  branches,
  people,
  projects,
  onSaved,
  onClose,
}: Omit<React.ComponentProps<typeof GoalForm>, "open">) {
  const toast = useWorkspace((s) => s.toast);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [why, setWhy] = useState(initial?.why ?? "");
  const [per, setPer] = useState(initial?.period ?? (periods.includes(period) ? period : periods[0]));
  const [scope, setScope] = useState<string>(initial ? (initial.branchId ?? "") : (scopes[0] ?? ""));
  const [ownerId, setOwnerId] = useState(initial?.ownerId ?? "");
  const [results, setResults] = useState<ResultDraft[]>(
    initial
      ? initial.results.map((r) => ({
          key: r.id,
          id: r.id,
          kind: r.kind,
          title: r.title,
          ownerId: r.ownerId ?? "",
          projectId: r.projectId ?? "",
          start: numText(r.start),
          target: numText(r.target),
          unit: r.unit ?? "",
        }))
      : [blank()],
  );
  const [busy, setBusy] = useState(false);

  const branchId = scope || null;
  // Kapsamdaki kişiler: şube hedefinde o şube + patron
  const inScope = people.filter((p) => !branchId || p.branchId === branchId || p.role === "OWNER");
  const personOptions = inScope.map((p) => ({ value: p.id, label: p.name }));
  const projectOptions = [
    ...projects.map((p) => ({ value: p.id, label: p.name })),
    // Bağlı proje artık listede değilse (bakanın kapsamı dışında) yine de görünsün
    ...results
      .filter((r) => r.kind === "PROJECT" && r.projectId && !projects.some((p) => p.id === r.projectId))
      .map((r) => ({
        value: r.projectId,
        label: initial?.results.find((x) => x.id === r.id)?.project?.name ?? "Bağlı proje",
      })),
  ];
  const scopeOptions = scopes.map((s) => ({
    value: s ?? "",
    label: s ? (branches.find((b) => b.id === s)?.name ?? s) : "Şirket geneli",
  }));
  const allPeriods = initial && !periods.includes(initial.period) ? [initial.period, ...periods] : periods;

  const patch = (key: string, p: Partial<ResultDraft>) =>
    setResults((rs) => rs.map((r) => (r.key === key ? { ...r, ...p } : r)));

  const submit = async () => {
    if (title.trim().length < 2) return toast("Hedefe bir ad ver", "info");
    if (!ownerId) return toast("Bir sorumlu seç", "info");
    const out = [];
    for (const r of results) {
      const base = { id: r.id, title: r.title.trim(), ownerId: r.ownerId || undefined };
      if (!base.title) return toast("Her anahtar sonuca bir ad ver", "info");
      if (r.kind === "PROJECT") {
        if (!r.projectId) return toast(`“${base.title}” için bir proje seç`, "info");
        out.push({ ...base, kind: "PROJECT" as const, projectId: r.projectId });
      } else if (r.kind === "NUMBER") {
        const start = toNum(r.start || "0");
        const target = toNum(r.target);
        if (r.target.trim() === "" || !Number.isFinite(target) || !Number.isFinite(start))
          return toast(`“${base.title}” için başlangıç ve hedef sayısını yaz`, "info");
        out.push({ ...base, kind: "NUMBER" as const, start, target, unit: r.unit });
      } else out.push({ ...base, kind: "CHECK" as const });
    }
    setBusy(true);
    const res = await saveGoal({
      id: initial?.id,
      period: per,
      title: title.trim(),
      why: why.trim() || undefined,
      branchId,
      ownerId,
      results: out,
    }).catch(() => null);
    setBusy(false);
    if (!res) return toast("Bağlantı koptu, tekrar dene", "info");
    if (!res.ok) return toast(res.error, "info");
    onSaved(res.goal, !initial);
  };

  return (
    <div className="flex flex-col">
      <div className="space-y-5 px-5 pb-5">
        <div>
          <Label>Hedef</Label>
          <TextInput
            autoFocus={!initial}
            value={title}
            maxLength={TITLE_MAX}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ör. Müşteri memnuniyetini yükselt"
          />
        </div>
        <div>
          <Label>Neden önemli? (isteğe bağlı)</Label>
          <TextInput
            value={why}
            maxLength={WHY_MAX}
            onChange={(e) => setWhy(e.target.value)}
            placeholder="Tek cümle yeter"
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {scopeOptions.length > 1 && (
            <div className="sm:col-span-2">
              <Label>Kimin hedefi</Label>
              <Segmented
                value={scope}
                onChange={(v) => {
                  setScope(v);
                  // Kapsam daralınca dışarıda kalan sorumlular temizlenir
                  const ok = (id: string) =>
                    !v || people.some((p) => p.id === id && (p.branchId === v || p.role === "OWNER"));
                  if (ownerId && !ok(ownerId)) setOwnerId("");
                  setResults((rs) => rs.map((r) => (r.ownerId && !ok(r.ownerId) ? { ...r, ownerId: "" } : r)));
                }}
                options={scopeOptions}
              />
            </div>
          )}
          <div>
            <Label>Dönem</Label>
            <Select
              value={per}
              onChange={setPer}
              options={allPeriods.map((p) => ({ value: p, label: periodLabel(p) }))}
            />
          </div>
          <div>
            <Label>Sorumlu</Label>
            <Select
              value={ownerId}
              onChange={setOwnerId}
              options={[{ value: "", label: "Seç" }, ...personOptions]}
              label="Hedefin sorumlusu"
            />
          </div>
        </div>

        <section>
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="font-display text-base font-semibold tracking-tight">Anahtar sonuçlar</h3>
            <span className="text-xs text-muted-foreground">
              {results.length}/{MAX_RESULTS}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">Hedefe vardığımızı neyle anlayacağız?</p>
          <ul className="mt-3 divide-y divide-border/70 border-y border-border/70">
            <AnimatePresence initial={false}>
              {results.map((r, i) => (
                <motion.li
                  key={r.key}
                  layout
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="space-y-3 py-4">
                    <div className="flex items-center gap-2">
                      <span className="w-5 shrink-0 text-sm font-semibold text-muted-foreground tabular-nums">
                        {i + 1}.
                      </span>
                      <Segmented
                        value={r.kind}
                        onChange={(kind) => patch(r.key, { kind })}
                        options={KINDS}
                        className="flex-1"
                      />
                      {results.length > 1 && (
                        <button
                          type="button"
                          aria-label="Anahtar sonucu kaldır"
                          onClick={() => setResults((rs) => rs.filter((x) => x.key !== r.key))}
                          className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                          <X className="size-4" />
                        </button>
                      )}
                    </div>
                    <TextInput
                      value={r.title}
                      maxLength={RESULT_TITLE_MAX}
                      onChange={(e) => patch(r.key, { title: e.target.value })}
                      placeholder={
                        r.kind === "NUMBER"
                          ? "Ör. Yeni müşteri sayısı"
                          : r.kind === "PROJECT"
                            ? "Ör. Bayi Portalı tamamlansın"
                            : "Ör. Fiyat listesi yayınlandı"
                      }
                      aria-label="Anahtar sonucun adı"
                    />
                    {r.kind === "NUMBER" && (
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <Label>Başlangıç</Label>
                          <TextInput
                            inputMode="decimal"
                            value={r.start}
                            onChange={(e) => patch(r.key, { start: e.target.value })}
                          />
                        </div>
                        <div>
                          <Label>Hedef</Label>
                          <TextInput
                            inputMode="decimal"
                            value={r.target}
                            onChange={(e) => patch(r.key, { target: e.target.value })}
                          />
                        </div>
                        <div>
                          <Label>Birim</Label>
                          <Select
                            value={r.unit}
                            onChange={(unit) => patch(r.key, { unit })}
                            options={UNITS.map((u) => ({ value: u, label: u || "—" }))}
                            label="Birim"
                          />
                        </div>
                      </div>
                    )}
                    {r.kind === "PROJECT" && (
                      <div>
                        <Label>Proje (ilerleme görevlerinden gelir)</Label>
                        <Select
                          value={r.projectId}
                          onChange={(projectId) =>
                            patch(r.key, {
                              projectId,
                              title: r.title || `${projects.find((p) => p.id === projectId)?.name ?? ""} tamamlansın`,
                            })
                          }
                          options={[{ value: "", label: "Proje seç" }, ...projectOptions]}
                          label="Bağlı proje"
                        />
                      </div>
                    )}
                    <div>
                      <Label>Sorumlusu (isteğe bağlı)</Label>
                      <Select
                        value={r.ownerId}
                        onChange={(ownerId) => patch(r.key, { ownerId })}
                        options={[{ value: "", label: "Hedefin sorumlusu" }, ...personOptions]}
                        label="Anahtar sonucun sorumlusu"
                      />
                    </div>
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          {results.length < MAX_RESULTS && (
            <button
              type="button"
              onClick={() => setResults((rs) => [...rs, blank()])}
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
            >
              <Plus className="size-4" /> Anahtar sonuç ekle
            </button>
          )}
        </section>
      </div>
      <div className="sticky bottom-0 flex items-center justify-end gap-2 border-t border-border/70 bg-card px-5 py-3">
        <Button variant="ghost" onClick={onClose}>
          Vazgeç
        </Button>
        <Button onClick={submit} disabled={busy}>
          {initial ? "Kaydet" : "Hedefi koy"}
        </Button>
      </div>
    </div>
  );
}
