"use client";

import { AnimatePresence, animate, motion, useMotionValue } from "motion/react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { Download, FileSpreadsheet, Lock, LockOpen, Printer, Scissors } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { playPrint, playStamp, playTear } from "../sound";
import {
  counts,
  isClosed,
  monthLabel,
  monthName,
  type Category,
  type CompanyCard,
  type ExpenseView,
  type MonthClose,
} from "../types";
import { Money, PAPER_SHADOW, zigzag } from "./bits";

type Phase = "idle" | "printing" | "printed" | "torn" | "feeding" | "sealing";

const CAT_TONES = [
  "var(--chart-1)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--chart-2)",
  "var(--muted-foreground)",
];
const PRINT_MS = 1500;

/** Bir dosyayı indirir (sayfa değişmeden) */
export function download(href: string) {
  const a = document.createElement("a");
  a.href = href;
  a.download = "";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/**
 * Ay sonu zarfı: üstte yukarıdan görünen bir termal yazıcı, altta zarf.
 *  • YAZDIR → ayın özeti yazıcının yarığından fiş olarak yükselir. Kâğıdı yukarı/yana çekince (ya da makasla)
 *    zikzak kenarından yırtılıp uçar ve zarfın PDF'i iner.
 *  • Zarfı kapat (patron) → özet yazdırılır, kendiliğinden yırtılıp zarfa girer, kapak kapanır, mühür vurulur;
 *    ay kilitlenir ve PDF iner.
 * Sürekli dönen JS döngüsü yok: hareketler yalnızca etkileşimde; yazıcının ışığı CSS.
 */
export function Envelope({
  month,
  expenses,
  cards,
  categories,
  names,
  close,
  canClose,
  canReopen,
  pdfHref,
  csvHref,
  onClose,
  onReopen,
}: {
  month: string;
  expenses: ExpenseView[];
  cards: CompanyCard[];
  categories: Category[];
  names: Record<string, string>;
  close: MonthClose | null;
  canClose: boolean;
  canReopen: boolean;
  pdfHref: string;
  csvHref: string;
  onClose: () => Promise<boolean>;
  onReopen: () => void;
}) {
  const reduce = useReducedMotion();
  // Fişi elle çekerken eğim ve yukarı uzama (yırtılmadan bırakılınca sıfıra yaylanır)
  const pullTilt = useMotionValue(0);
  const pullY = useMotionValue(0);
  const [phase, setPhase] = useState<Phase>("idle");
  // Mühür akışı sürerken sunucudan "kapandı" hemen gelir; zarf kendi sırası gelene kadar açık görünsün
  const [hold, setHold] = useState(false);
  const closed = hold ? phase === "sealing" : isClosed(close);
  const [confirm, setConfirm] = useState(false);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => clearTimeout(t)), []);
  const later = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, reduce ? 0 : ms));

  const counted = expenses.filter(counts);
  const total = counted.reduce((s, e) => s + e.amount, 0);
  const missing = counted.filter((e) => !e.receipt).length;
  const waiting = expenses.filter((e) => e.status === "SUBMITTED").length;
  const byCat = [
    ...counted.reduce((m, e) => m.set(e.category, (m.get(e.category) ?? 0) + e.amount), new Map<string, number>()),
  ].sort((a, b) => b[1] - a[1]);
  const bySrc = [
    ...counted.reduce(
      (m, e) =>
        m.set(
          e.kind === "CARD" ? (e.cardId ?? "") : "",
          (m.get(e.kind === "CARD" ? (e.cardId ?? "") : "") ?? 0) + e.amount,
        ),
      new Map<string, number>(),
    ),
  ].sort((a, b) => b[1] - a[1]);
  const cat = (id: string) => categories.find((c) => c.id === id);

  const busy = phase === "printing" || phase === "feeding" || phase === "sealing";
  const flapOpen = !closed;

  const print = () => {
    if (busy) return;
    setPhase("printing");
    playPrint(PRINT_MS / 1000);
    later(PRINT_MS, () => setPhase("printed"));
  };
  const tear = () => {
    if (phase !== "printed") return;
    playTear();
    setPhase("torn");
    download(pdfHref);
    later(700, () => setPhase("idle"));
  };
  const seal = async () => {
    setConfirm(false);
    if (busy) return;
    setHold(true);
    const ok = await onClose();
    if (!ok) return setHold(false);
    const fromPrinted = phase === "printed";
    if (!fromPrinted) {
      setPhase("printing");
      playPrint(PRINT_MS / 1000);
    }
    later(fromPrinted ? 0 : PRINT_MS, () => {
      playTear();
      setPhase("feeding");
    });
    later((fromPrinted ? 0 : PRINT_MS) + 750, () => setPhase("sealing"));
    later((fromPrinted ? 0 : PRINT_MS) + 1250, () => {
      playStamp();
      download(pdfHref);
    });
    later((fromPrinted ? 0 : PRINT_MS) + 2300, () => {
      setHold(false);
      setPhase("idle");
    });
  };

  const now = new Date();
  const printedAt = `${now.toLocaleDateString("tr-TR")} ${now.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}`;

  const slip = (
    <div
      className="w-[15.5rem] bg-thermal px-4 pt-4 pb-6 font-mono text-[11.5px] leading-[1.55] text-thermal-ink"
      style={zigzag(5, "top")}
    >
      <p className="text-center font-bold tracking-[0.2em]">AY SONU ÖZETİ</p>
      <p className="text-center tracking-[0.2em] uppercase opacity-80">{monthLabel(month)}</p>
      <div className="my-2 border-t border-dashed border-thermal-ink/40" />
      {bySrc.map(([id, sum]) => {
        const c = cards.find((x) => x.id === id);
        return (
          <p key={id || "cep"} className="flex justify-between gap-2">
            <span className="truncate">{id ? (c ? `${c.name} ••${c.last4}` : "Kart") : "Cepten"}</span>
            <Money kurus={sum} thermal />
          </p>
        );
      })}
      {!bySrc.length && <p className="text-center opacity-70">Harcama yok</p>}
      <div className="my-2 border-t border-dashed border-thermal-ink/40" />
      {byCat.map(([id, sum]) => (
        <p key={id} className="flex justify-between gap-2">
          <span className="truncate">{cat(id)?.label ?? id}</span>
          <Money kurus={sum} thermal />
        </p>
      ))}
      <div className="my-2 border-t-[3px] border-double border-thermal-ink/60" />
      <p className="flex justify-between text-[13px] font-bold">
        <span>TOPLAM</span>
        <Money kurus={total} thermal />
      </p>
      <p className="mt-1 opacity-75">
        {counted.length} harcama{missing ? ` · ${missing} fiş eksik` : ""}
      </p>
      {waiting > 0 && <p className="opacity-75">{waiting} masraf onay bekliyor</p>}
      <p className="mt-2 text-center opacity-60">{printedAt}</p>
      <p className="text-center tracking-[0.3em] opacity-70">{closed || hold ? "* KAPANDI *" : "* TASLAK *"}</p>
      <div
        aria-hidden
        className="mx-auto mt-2 h-8 w-40 opacity-70"
        style={{
          background:
            "repeating-linear-gradient(90deg, var(--thermal-ink) 0 2px, transparent 2px 3px, var(--thermal-ink) 3px 4px, transparent 4px 7px)",
        }}
      />
    </div>
  );

  return (
    <section aria-labelledby="zarf-baslik" className="space-y-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="zarf-baslik" className="font-display text-xl font-semibold tracking-tight">
          Ay sonu <span className="font-serif font-normal italic">zarfı</span>
        </h2>
        <div className="flex items-center gap-1">
          <a
            href={csvHref}
            download
            className="flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            title="Excel için CSV"
          >
            <FileSpreadsheet className="size-3.5" /> Excel
          </a>
          <a
            href={pdfHref}
            download
            className="flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <Download className="size-3.5" /> PDF
          </a>
        </div>
      </div>

      {/* Yazıcı: kâğıt yarıktan yukarı yükselir */}
      <div className="relative mx-auto flex w-full max-w-[19rem] flex-col items-center">
        <div className="relative w-full">
          <AnimatePresence>
            {(phase === "printing" || phase === "printed" || phase === "torn" || phase === "feeding") && (
              <motion.div
                key="slip"
                // Yazdırırken yarıkta kırpılır; yırtılınca / zarfa girerken kâğıt serbest kalır
                className={cn(
                  "relative mx-auto flex w-[15.5rem] items-end",
                  phase === "torn" || phase === "feeding"
                    ? "pointer-events-none z-30 overflow-visible"
                    : phase === "printed"
                      ? "z-30 overflow-visible"
                      : "overflow-hidden",
                )}
                initial={{ height: 0 }}
                animate={{ height: "auto" }}
                // Kâğıt gidince yeri yumuşakça kapanır
                exit={{ height: 0, transition: reduce ? { duration: 0 } : { duration: 0.45, ease: [0.4, 0, 0.2, 1] } }}
                transition={reduce ? { duration: 0 } : { duration: PRINT_MS / 1000, ease: "linear" }}
              >
                <motion.div
                  initial={false}
                  animate={
                    phase === "torn"
                      ? { y: -170, x: 120, rotate: 16, opacity: 0, scale: 1 }
                      : phase === "feeding"
                        ? { y: 330, x: 0, rotate: -2, opacity: 0, scale: 0.34 }
                        : { y: 0, x: 0, rotate: 0, opacity: 1, scale: 1 }
                  }
                  transition={
                    reduce
                      ? { duration: 0 }
                      : phase === "torn"
                        ? { duration: 0.6, ease: [0.3, 0, 0.6, 1] }
                        : { duration: 0.75, ease: [0.5, 0, 0.75, 0] }
                  }
                  className="w-full origin-bottom"
                  aria-label="Ayın özeti fişi"
                >
                  {/* Çekiş: kâğıt yana kaymaz, alt ucu yarıkta kalıp menteşe gibi eğilir; yukarı çekince biraz uzar.
                      Yeterince çekilince (yukarı ya da yana) yırtılır, yoksa yerine yaylanır. */}
                  <motion.div
                    onPan={(_, info) => {
                      if (phase !== "printed" || reduce) return;
                      pullTilt.set(Math.max(-12, Math.min(12, info.offset.x * 0.11)));
                      pullY.set(Math.max(-60, Math.min(0, info.offset.y * 0.5)));
                    }}
                    onPanEnd={(_, info) => {
                      if (phase !== "printed" || reduce) return;
                      const torn = info.offset.y < -50 || Math.abs(info.offset.x) > 70;
                      const spring = { type: "spring", stiffness: 420, damping: 26 } as const;
                      animate(pullTilt, 0, torn ? { duration: 0.2 } : spring);
                      animate(pullY, 0, torn ? { duration: 0.2 } : spring);
                      if (torn) tear();
                    }}
                    style={{ rotate: pullTilt, y: pullY, touchAction: phase === "printed" ? "none" : undefined }}
                    className={cn("origin-bottom", phase === "printed" && "cursor-grab active:cursor-grabbing")}
                  >
                    <div style={PAPER_SHADOW}>{slip}</div>
                  </motion.div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Gövde (yukarıdan) */}
        <div
          className="relative z-10 w-full rounded-[22px] bg-printer px-5 pt-3 pb-4"
          style={{
            boxShadow:
              "inset 0 2px 0 color-mix(in oklab, var(--plastic-ink) 30%, transparent), inset 0 -6px 0 var(--printer-deep), 0 14px 28px -16px var(--plastic-shade)",
          }}
        >
          {/* Yarık */}
          <div className="mx-auto h-2 w-[16.5rem] max-w-full rounded-full bg-printer-slot shadow-[inset_0_2px_3px_var(--plastic-shade)]" />
          <div className="mt-3 flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 font-mono text-[10px] tracking-[0.2em] text-muted-foreground uppercase">
              <span
                aria-hidden
                className={cn(
                  "size-2 rounded-full",
                  phase === "printing"
                    ? "animate-[twinkle_0.35s_steps(2)_infinite] bg-warning"
                    : closed
                      ? "bg-muted-foreground/50"
                      : "bg-success",
                )}
                style={{
                  boxShadow:
                    phase === "printing" ? "0 0 8px var(--warning)" : closed ? "none" : "0 0 6px var(--success)",
                }}
              />
              {phase === "printing" ? "yazdırıyor" : phase === "printed" ? "yırtmak için çek" : "hazır"}
            </span>
            {phase === "printed" ? (
              <button
                type="button"
                onClick={tear}
                className="flex h-9 items-center gap-1.5 rounded-full bg-printer-deep px-3.5 font-mono text-[11px] font-bold tracking-[0.18em] text-foreground shadow-[inset_0_-2px_0_color-mix(in_oklab,var(--plastic-shade)_30%,transparent)] transition-transform active:translate-y-px"
              >
                <Scissors className="size-3.5" /> YIRT
              </button>
            ) : (
              <button
                type="button"
                onClick={print}
                disabled={busy}
                className="flex h-9 items-center gap-1.5 rounded-full bg-printer-deep px-3.5 font-mono text-[11px] font-bold tracking-[0.18em] text-foreground shadow-[inset_0_-2px_0_color-mix(in_oklab,var(--plastic-shade)_30%,transparent)] transition-transform active:translate-y-px disabled:opacity-60"
              >
                <Printer className="size-3.5" /> YAZDIR
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Zarf */}
      <div
        className={cn(
          "relative mx-auto w-full max-w-[22rem] transition-[margin] duration-500 [perspective:900px]",
          flapOpen ? "mt-24" : "mt-2",
        )}
      >
        <div
          className="relative overflow-visible rounded-[14px] px-5 pt-16 pb-5"
          style={{
            background: "color-mix(in oklab, var(--accent) 38%, var(--paper))",
            boxShadow:
              "0 16px 30px -18px var(--plastic-shade), inset 0 0 0 1px color-mix(in oklab, var(--accent) 45%, transparent)",
          }}
        >
          {/* Zarfın yan katları */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-[14px]"
            style={{
              // Zarfın arka yüzü: iki yan kat ve alt kat (hafif tonlarla)
              background: [
                "linear-gradient(to top right, color-mix(in oklab, var(--accent) 16%, transparent) 49.7%, transparent 50%) left bottom / 52% 64% no-repeat",
                "linear-gradient(to top left, color-mix(in oklab, var(--accent) 16%, transparent) 49.7%, transparent 50%) right bottom / 52% 64% no-repeat",
              ].join(","),
            }}
          />
          {/* Kapak */}
          <motion.div
            aria-hidden
            className="absolute inset-x-0 top-0 z-20 h-[5.5rem] origin-top"
            initial={false}
            animate={{ rotateX: flapOpen ? 172 : 0 }}
            transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 140, damping: 16 }}
            style={{ transformStyle: "preserve-3d" }}
          >
            <div
              className="absolute inset-0"
              style={{
                clipPath: "polygon(0 0, 100% 0, 50% 100%)",
                background: "color-mix(in oklab, var(--accent) 55%, var(--paper))",
                borderRadius: "14px 14px 0 0",
                filter: "drop-shadow(0 2px 2px color-mix(in oklab, var(--plastic-shade) 25%, transparent))",
              }}
            />
          </motion.div>
          {/* Mühür */}
          <AnimatePresence>
            {(closed || phase === "sealing") && (
              <motion.div
                key="seal"
                className="absolute top-[4.1rem] left-1/2 z-30 -ml-8 grid size-16 place-items-center rounded-full bg-primary text-primary-foreground"
                style={{
                  boxShadow:
                    "0 0 0 4px color-mix(in oklab, var(--primary) 35%, transparent), 0 6px 14px -4px var(--plastic-shade)",
                }}
                initial={phase === "sealing" && !reduce ? { scale: 2.4, opacity: 0, rotate: -30 } : false}
                animate={{ scale: 1, opacity: 1, rotate: -8 }}
                exit={{ opacity: 0, scale: 0.6 }}
                transition={reduce ? { duration: 0 } : { delay: 0.45, type: "spring", stiffness: 420, damping: 18 }}
              >
                <span className="grid size-[3.25rem] place-items-center rounded-full border border-dashed border-primary-foreground/60 text-center font-mono text-[9px] leading-tight font-bold tracking-wider uppercase">
                  <span>
                    Kapandı
                    <br />
                    {monthName(month).slice(0, 3)}
                  </span>
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          <div
            className={cn("relative z-10 transition-[margin] duration-300", (closed || phase === "sealing") && "mt-16")}
          >
            <p className="font-mono text-[10px] tracking-[0.25em] text-muted-foreground uppercase">
              {monthLabel(month)}
            </p>
            <Money
              kurus={total}
              className="mt-1 block font-display text-[2rem] leading-none font-semibold tracking-tight"
            />
            <p className="mt-1.5 text-xs text-muted-foreground">
              {counted.length} harcama
              {missing > 0 && (
                <>
                  {" · "}
                  <span className="font-medium text-destructive">{missing} fiş eksik</span>
                </>
              )}
              {waiting > 0 && <> · {waiting} onay bekliyor</>}
            </p>
            {/* Kategori dağılımı */}
            {total > 0 && (
              <>
                <div className="mt-4 flex h-2.5 overflow-hidden rounded-full" role="img" aria-label="Kategori dağılımı">
                  {byCat.map(([id, sum], i) => (
                    <span
                      key={id}
                      style={{ width: `${(sum / total) * 100}%`, background: CAT_TONES[i % CAT_TONES.length] }}
                    />
                  ))}
                </div>
                <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                  {byCat.slice(0, 6).map(([id, sum], i) => (
                    <li key={id} className="flex items-center gap-1.5">
                      <span
                        className="size-2 shrink-0 rounded-full"
                        style={{ background: CAT_TONES[i % CAT_TONES.length] }}
                      />
                      <span className="truncate">{cat(id)?.label ?? id}</span>
                      <Money kurus={sum} round className="ml-auto text-muted-foreground" />
                    </li>
                  ))}
                </ul>
              </>
            )}
            {closed && close?.closedAt && (
              <p className="mt-4 flex items-center gap-1.5 text-xs text-muted-foreground">
                <Lock className="size-3.5" />
                {new Date(close.closedAt).toLocaleDateString("tr-TR", { day: "numeric", month: "long" })} ·{" "}
                {names[close.closedById ?? ""] ?? ""} kapattı
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Eylemler */}
      {canClose && !closed && (
        <div className="mx-auto max-w-[22rem]">
          {confirm ? (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="flex-1 text-muted-foreground">
                {monthName(month)} kilitlenecek; sonra yalnızca sen açabilirsin.
              </span>
              <button
                type="button"
                onClick={() => setConfirm(false)}
                className="h-9 rounded-full px-3 text-muted-foreground hover:bg-muted"
              >
                Vazgeç
              </button>
              <button
                type="button"
                onClick={seal}
                className="h-9 rounded-full bg-primary px-4 font-medium text-primary-foreground shadow-[0_6px_16px_-6px_var(--primary)]"
              >
                Kapat ve mühürle
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => (waiting ? onClose() : setConfirm(true))}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-primary text-sm font-medium text-primary-foreground shadow-[0_8px_20px_-8px_var(--primary)] transition-transform active:scale-[0.98] disabled:opacity-60"
            >
              <Lock className="size-4" /> Zarfı kapat
            </button>
          )}
        </div>
      )}
      {canReopen && closed && (
        <button
          type="button"
          onClick={onReopen}
          className="mx-auto flex h-9 items-center gap-1.5 rounded-full px-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <LockOpen className="size-4" /> Ayı yeniden aç
        </button>
      )}
    </section>
  );
}
