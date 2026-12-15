"use client";

import { AnimatePresence, motion } from "motion/react";
import { FolderOpen, RefreshCw, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useShell } from "@/components/shell/shell-context";
import { cn } from "@/lib/utils";
import type { DashboardData } from "@/server/repo";
import { ease } from "@/theme/motion";
import { useThanks } from "@/features/thanks/store";
import { buildRecap, PERIODS, withThanks, type RecapPeriod } from "../data";
import { useRecap } from "../store";
import { RecapDossier } from "./dossier";

const STEPS = ["Görevler sayılıyor…", "Raporlar okunuyor…", "Yıldızlar seçiliyor…", "Konfeti hazırlanıyor…"];

/** Sabit konumlu parıltılar (render sırasında rastgele yok) */
const SPARKS = [
  { x: "8%", y: "22%", s: 10, d: 0 },
  { x: "22%", y: "74%", s: 7, d: 0.8 },
  { x: "41%", y: "16%", s: 9, d: 1.6 },
  { x: "58%", y: "80%", s: 6, d: 0.4 },
  { x: "71%", y: "26%", s: 8, d: 1.2 },
  { x: "88%", y: "68%", s: 11, d: 2 },
  { x: "95%", y: "18%", s: 6, d: 0.6 },
];

/**
 * Panelde patronun "Özetiniz hazır" kartı. Tıklayınca özet, masada mühürlü bir dosya olarak açılır.
 * Yalnızca OWNER / MANAGER görür.
 */
export function RecapCard({ data }: { data: DashboardData }) {
  const { viewer, now } = useShell();
  const thanks = useThanks();
  const { period, prepared, seenAt, setPeriod, prepare, markSeen } = useRecap();
  const [hydrated, setHydrated] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [step, setStep] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    void Promise.resolve(useRecap.persist.rehydrate()).then(() => setHydrated(true));
  }, []);

  // Hazırlanıyor animasyonu
  useEffect(() => {
    if (!preparing) return;
    const id = setInterval(() => setStep((s) => s + 1), 520);
    const done = setTimeout(() => {
      prepare(period, Date.now());
      setPreparing(false);
    }, 520 * STEPS.length);
    return () => {
      clearInterval(id);
      clearTimeout(done);
    };
  }, [preparing, period, prepare]);

  // "Dönemin yıldızı": dönemde en çok teşekkür alan kişi (teşekkür notlarından)
  const recap = useMemo(
    () => (prepared ? withThanks(buildRecap(data, prepared.period), thanks, data.users, now) : null),
    [data, prepared, thanks, now],
  );

  if (viewer.role === "EMPLOYEE") return null;

  const ready = !!prepared && prepared.period === period && !preparing;
  const isNew = hydrated && ready && seenAt < (prepared?.at ?? 0);
  const label = PERIODS.find((p) => p.id === period)!.label;

  const start = () => {
    setStep(0);
    setPreparing(true);
  };
  const watch = () => {
    if (!ready) return start();
    setOpen(true);
    markSeen();
  };

  return (
    <>
      <motion.section
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05, duration: 0.6, ease: ease.out }}
        className="relative isolate overflow-hidden rounded-2xl text-brand-foreground shadow-[0_18px_40px_-22px_var(--primary)]"
      >
        {/* Akan gün batımı: %220 genişlikte degrade, transform ile kayar (ekran kartında; şerit yeniden boyanmaz).
            background-position 0→100% ile aynı yol: 220 genişliğin 120'si = %54,5454 */}
        <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden">
          <div
            className="absolute inset-y-0 left-0 w-[220%] animate-[pan-x_14s_linear_infinite] will-change-transform"
            style={{
              backgroundImage:
                "linear-gradient(115deg, var(--sunset-4), var(--sunset-2) 30%, var(--sunset-1) 55%, var(--sunset-3) 75%, var(--sunset-2))",
            }}
          />
        </div>
        <div aria-hidden className="absolute -top-16 -right-10 -z-10 size-56 rounded-full bg-white/10 blur-2xl" />
        {SPARKS.map((s, i) => (
          <motion.span
            key={i}
            aria-hidden
            className="pointer-events-none absolute -z-10 text-white/70"
            style={{ left: s.x, top: s.y, fontSize: s.s }}
            animate={{ opacity: [0, 1, 0], scale: [0.4, 1, 0.4], rotate: [0, 90, 180] }}
            transition={{ duration: 2.6, delay: s.d, repeat: Infinity, ease: "easeInOut" }}
          >
            ✦
          </motion.span>
        ))}

        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:gap-6 sm:p-6">
          {/* Sol: başlık */}
          <button onClick={watch} className="group flex min-w-0 flex-1 items-center gap-4 text-left">
            <span className="relative grid size-14 shrink-0 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/25 backdrop-blur-sm">
              <AnimatePresence mode="wait" initial={false}>
                {preparing ? (
                  <motion.span
                    key="spin"
                    initial={{ opacity: 0, scale: 0.6 }}
                    animate={{ opacity: 1, scale: 1, rotate: 360 }}
                    exit={{ opacity: 0, scale: 0.6 }}
                    transition={{ rotate: { duration: 1, repeat: Infinity, ease: "linear" } }}
                  >
                    <RefreshCw className="size-6" />
                  </motion.span>
                ) : (
                  <motion.span
                    key="play"
                    initial={{ opacity: 0, scale: 0.6 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.6 }}
                    className="transition-transform group-hover:scale-110"
                  >
                    {ready ? <FolderOpen className="size-6" /> : <Sparkles className="size-6" />}
                  </motion.span>
                )}
              </AnimatePresence>
              {isNew && (
                <span className="absolute -top-1.5 -right-1.5 rounded-full bg-background px-1.5 py-0.5 text-[10px] font-bold text-primary shadow">
                  Yeni
                </span>
              )}
            </span>
            <div className="relative min-w-0">
              <p className="text-xs font-medium opacity-85">{label} · Özet</p>
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.h2
                  key={preparing ? `p${step % STEPS.length}` : ready ? "ready" : "idle"}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25 }}
                  className="mt-0.5 truncate font-display text-xl font-semibold tracking-tight sm:text-2xl"
                >
                  {preparing ? STEPS[step % STEPS.length] : ready ? "Özetiniz hazır ✨" : "Yeni bir özet hazırlayalım mı?"}
                </motion.h2>
              </AnimatePresence>
              <p className="mt-0.5 text-sm opacity-85">
                {ready && recap
                  ? `${recap.tasksDone} görev, ${recap.reports} rapor ve birkaç sürpriz. Dosyayı açmak için dokun.`
                  : "Ekibin dönemi sayfa sayfa, mühürlü bir dosyada."}
              </p>
            </div>
          </button>

          {/* Sağ: dönem + eylemler */}
          <div className="flex flex-wrap items-center gap-2 sm:justify-end">
            <div className="flex rounded-full bg-black/15 p-1 backdrop-blur-sm" role="radiogroup" aria-label="Dönem">
              {PERIODS.map((p) => (
                <button
                  key={p.id}
                  role="radio"
                  aria-checked={period === p.id}
                  disabled={preparing}
                  onClick={() => setPeriod(p.id as RecapPeriod)}
                  className={cn(
                    "relative rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                    period === p.id ? "text-primary" : "text-brand-foreground/85 hover:text-brand-foreground",
                  )}
                >
                  {period === p.id && (
                    <motion.span
                      layoutId="recap-period"
                      className="absolute inset-0 -z-10 rounded-full bg-background"
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    />
                  )}
                  <span className="relative">{p.label}</span>
                </button>
              ))}
            </div>
            {ready ? (
              <div className="flex items-center gap-1.5">
                <button
                  onClick={watch}
                  className="flex h-9 items-center gap-1.5 rounded-full bg-background px-4 text-sm font-semibold text-primary shadow-sm transition-transform hover:scale-[1.03] active:scale-95"
                >
                  <FolderOpen className="size-3.5" />
                  Dosyayı aç
                </button>
                <button
                  onClick={start}
                  title="Yeni özet hazırla"
                  aria-label="Yeni özet hazırla"
                  className="grid size-9 place-items-center rounded-full bg-white/15 transition-colors hover:bg-white/25"
                >
                  <RefreshCw className="size-4" />
                </button>
              </div>
            ) : (
              <button
                onClick={start}
                disabled={preparing}
                className="flex h-9 items-center gap-1.5 rounded-full bg-background px-4 text-sm font-semibold text-primary shadow-sm transition-transform hover:scale-[1.03] active:scale-95 disabled:opacity-70"
              >
                <Sparkles className="size-3.5" />
                {preparing ? "Hazırlanıyor…" : "Yeni özet hazırla"}
              </button>
            )}
          </div>
        </div>

        {/* Hazırlanırken alt çizgi dolar */}
        <AnimatePresence>
          {preparing && (
            <motion.div
              className="absolute inset-x-0 bottom-0 h-1 origin-left bg-background/80"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: (520 * STEPS.length) / 1000, ease: "linear" }}
            />
          )}
        </AnimatePresence>
      </motion.section>

      <RecapDossier open={open} recap={recap} users={data.users} onClose={() => setOpen(false)} />
    </>
  );
}
