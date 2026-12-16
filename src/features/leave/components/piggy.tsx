"use client";

import { motion } from "motion/react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { Check, Pencil, X } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { MAX_ALLOWANCE } from "../types";

export type Piggy = {
  userId: string;
  editable: boolean;
  allowance: number;
  used: number;
  pending: number;
  left: number;
};

const fmt = (n: number) => String(n).replace(".", ",");

/**
 * Gün kumbarası: yıllık izin hakkı bir sıra jeton. Dolu jetonlar kalan günler, soluklar harcananlar,
 * kesik çizgililer onay bekleyenler. Yarım gün yarım jeton.
 */
function Coins({ p, size = "md" }: { p: Piggy; size?: "sm" | "md" }) {
  const reduce = useReducedMotion();
  const n = Math.max(p.allowance, Math.ceil(p.used + p.pending));
  // Jeton i: [i, i+1) aralığı; önce harcananlar, sonra bekleyenler, sonra kalanlar
  const fill = (i: number, from: number, to: number) => Math.max(0, Math.min(1, to - i) - Math.max(0, from - i));
  return (
    <div className={cn("flex flex-wrap", size === "md" ? "gap-1.5" : "gap-1")} aria-hidden>
      {Array.from({ length: n }, (_, i) => {
        const used = fill(i, 0, p.used);
        const pend = fill(i, p.used, p.used + p.pending);
        const over = i >= p.allowance;
        const left = 1 - used - pend;
        const bg =
          used >= 1
            ? "var(--muted)"
            : pend >= 1
              ? "transparent"
              : used > 0
                ? "linear-gradient(90deg, var(--muted) 50%, var(--chart-5) 50%)"
                : pend > 0
                  ? "linear-gradient(90deg, transparent 50%, var(--chart-5) 50%)"
                  : "var(--chart-5)";
        return (
          <motion.span
            key={i}
            initial={reduce ? false : { y: -10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: Math.min(i, 24) * 0.025, type: "spring", stiffness: 500, damping: 26 }}
            className={cn(
              "rounded-full border",
              size === "md" ? "size-4" : "size-2.5",
              pend > 0 ? "border-dashed border-chart-5" : left > 0 ? "border-chart-5" : "border-border",
              over && "border-destructive/60",
            )}
            style={{ background: bg }}
          />
        );
      })}
    </div>
  );
}

/** Ekip listesinde ince çubuk: dolu kısım kalan, soluk kısım onay bekleyen */
function Bar({ p }: { p: Piggy }) {
  const total = Math.max(p.allowance, p.used + p.pending, 1);
  const free = Math.max(0, p.left - p.pending);
  const pct = (n: number) => `${((n / total) * 100).toFixed(3)}%`;
  return (
    <div
      className="mt-1.5 flex h-1.5 overflow-hidden rounded-full bg-muted"
      role="img"
      aria-label={`${fmt(p.left)} gün kaldı, ${fmt(p.used)} gün kullanıldı${p.pending ? `, ${fmt(p.pending)} gün bekliyor` : ""}`}
    >
      <span className="h-full bg-chart-5" style={{ width: pct(free) }} />
      <span className="h-full bg-chart-5/35" style={{ width: pct(Math.min(p.pending, p.left)) }} />
    </div>
  );
}

export function MyPiggy({ p, year }: { p: Piggy; year: number }) {
  return (
    <section aria-labelledby="kumbara-baslik">
      <h2 id="kumbara-baslik" className="font-display text-lg font-semibold tracking-tight">
        Gün kumbaran
      </h2>
      <p className="mt-3 flex items-baseline gap-2">
        <span className="font-display text-5xl font-semibold tracking-tight tabular-nums">{fmt(p.left)}</span>
        <span className="font-serif text-xl text-muted-foreground italic">gün kaldı</span>
      </p>
      <div className="mt-4">
        <Coins p={p} />
      </div>
      <p className="mt-3 text-sm text-muted-foreground">
        {year} için {p.allowance} günlük hakkın var.
        {p.used > 0 && <> {fmt(p.used)} gününü kullandın.</>}
        {p.pending > 0 && <> {fmt(p.pending)} gün onay bekliyor.</>}
        {p.used === 0 && p.pending === 0 && <> Henüz hiç dokunmadın; biraz dinlenmeyi unutma.</>}
      </p>
      <p className="mt-2 text-xs text-muted-foreground/80">
        Yalnızca yıllık izin kumbaradan düşer. Hafta sonu ve resmî tatiller sayılmaz.
      </p>
    </section>
  );
}

/** Ekibin kumbaraları (patron/müdür): kim ne kadar dinlendi, kimde çok gün birikti */
export function TeamPiggies({
  piggies,
  people,
  onSave,
}: {
  piggies: Piggy[];
  people: { id: string; name: string; title: string }[];
  onSave: (userId: string, days: number) => Promise<boolean>;
}) {
  const [edit, setEdit] = useState<string | null>(null);
  const [val, setVal] = useState("");
  const [busy, setBusy] = useState(false);
  const rows = piggies
    .map((p) => ({ p, u: people.find((x) => x.id === p.userId) }))
    .filter((r) => r.u)
    .sort((a, b) => b.p.left - a.p.left || a.u!.name.localeCompare(b.u!.name, "tr"));
  if (!rows.length) return null;

  const save = async (id: string) => {
    const n = Number(val);
    if (!Number.isInteger(n) || n < 0 || n > MAX_ALLOWANCE) return;
    setBusy(true);
    const ok = await onSave(id, n);
    setBusy(false);
    if (ok) setEdit(null);
  };

  return (
    <section aria-labelledby="ekip-kumbara">
      <h2 id="ekip-kumbara" className="font-display text-lg font-semibold tracking-tight">
        Ekibin kumbaraları
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">Çok gün biriktirenleri dinlenmeye davet etmek iyi gelir.</p>
      <ul className="mt-3 divide-y divide-border/70">
        {rows.map(({ p, u }) => (
          <li key={p.userId} className="flex items-center gap-3 py-2.5">
            <Avatar name={u!.name} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{u!.name}</p>
              <Bar p={p} />
            </div>
            {edit === p.userId ? (
              <form
                className="flex items-center gap-1"
                onSubmit={(e) => {
                  e.preventDefault();
                  void save(p.userId);
                }}
              >
                <input
                  autoFocus
                  inputMode="numeric"
                  value={val}
                  onChange={(e) => setVal(e.target.value.replace(/\D/g, "").slice(0, 2))}
                  aria-label={`${u!.name} için yıllık izin hakkı (gün)`}
                  className="h-9 w-14 rounded-lg border border-input bg-card px-2 text-center text-sm tabular-nums outline-none focus:border-primary"
                />
                <button
                  type="submit"
                  disabled={busy}
                  aria-label="Kaydet"
                  className="grid size-9 place-items-center rounded-lg text-success hover:bg-success/10"
                >
                  <Check className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setEdit(null)}
                  aria-label="Vazgeç"
                  className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-muted"
                >
                  <X className="size-4" />
                </button>
              </form>
            ) : (
              <div className="flex items-center gap-1">
                <p className="text-right text-sm tabular-nums">
                  <span className="font-semibold">{fmt(p.left)}</span>
                  <span className="text-muted-foreground"> / {p.allowance}</span>
                </p>
                {p.editable && (
                  <button
                    type="button"
                    onClick={() => {
                      setEdit(p.userId);
                      setVal(String(p.allowance));
                    }}
                    aria-label={`${u!.name} için yıllık izin hakkını değiştir`}
                    title="Yıllık hakkı değiştir"
                    className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <Pencil className="size-3.5" />
                  </button>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
