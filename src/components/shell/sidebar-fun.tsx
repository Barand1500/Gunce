"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { KINDS } from "@/features/schedule/kinds";
import { useMergedSchedule } from "@/features/schedule/store";
import { useMergedTasks } from "@/stores/workspace";
import { useShell } from "./shell-context";

/* ────────────────────────────────────────────────────────────────────────────
 * Kenar çubuğu widgetının kartları: Sıradaki · Görevlerim · Günün falı
 * Hepsi tarayıcıda, güne bağlı; ilk çizimde boş gelir (hidrasyon uyumu).
 * ──────────────────────────────────────────────────────────────────────────── */

/** Basit, kararlı sayı üretici (aynı gün → aynı sonuç) */
function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Bugünün anahtarı; yalnızca tarayıcıda dolar */
function useToday() {
  const [day, setDay] = useState<string | null>(null);
  useEffect(() => {
    const tick = () => setDay(new Date().toDateString());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 60_000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);
  return day;
}

function useDayStore<T>(key: string, day: string | null, empty: T) {
  const [value, setValue] = useState<T>(empty);
  useEffect(() => {
    if (!day) return;
    try {
      const raw = JSON.parse(localStorage.getItem(key) ?? "null");
      // localStorage yalnızca tarayıcıda okunabilir; gün değişince sıfırlanır
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setValue(raw?.day === day ? raw.value : empty);
    } catch {
      setValue(empty);
    }
    // empty bir sabit; her çizimde yeniden okumayalım
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, day]);
  const save = (v: T) => {
    setValue(v);
    if (day) localStorage.setItem(key, JSON.stringify({ day, value: v }));
  };
  return [value, save] as const;
}

/* ─── 🥠 Günün falı ───────────────────────────────────────────────────────── */

const FORTUNES = [
  "Bugün bir bug seni bulacak. Sen onu daha önce bulacaksın.",
  "Öğleden sonra beklenmedik bir “eline sağlık” geliyor.",
  "Yarım kalan bir iş bugün kendiliğinden toparlanacak.",
  "Bir toplantı e-postayla çözülebilirdi. Sen öyle yapacaksın.",
  "Kahve değil, çay. Yıldızlar böyle diyor.",
  "Bugün yazdığın kod ilk denemede çalışacak. Şüphelen.",
  "Biri sana “nasıl yaptın bunu?” diye soracak.",
  "Commit mesajın bugün bir şiir kadar güzel olacak.",
  "Uzun süredir aradığın dosya en olmadık klasörde.",
  "Bugün “bir dakika” dediğin şey gerçekten bir dakika sürecek.",
  "Antalya’dan güzel bir haber yolda.",
  "Nevşehir’den bir balon kadar hafif bir gün seni bekliyor.",
  "Ekranına uzun süre bakma; pencereden de bak.",
  "Bugün bir görevi kapatmanın tadını çıkaracaksın.",
  "Bir mesajı göndermeden önce bir kez daha oku. Sonra gönder.",
  "Mola odasında bir rekor kırılacak. Belki senin.",
  "Takıldığın yerde bir arkadaşın elini uzatacak.",
  "Bugün “sonra yaparım” listesi kısalıyor.",
  "Sabah planladığın iş, akşam bitmiş olacak.",
  "Küçük bir düzeltme büyük bir teşekkür getirecek.",
  "Bugün her şey ilk seferde derlenecek. Neredeyse.",
  "Birine iltifat et; geri dönecek.",
  "Ekip nabzın bugün senin sayende hızlanacak.",
  "Yeni bir fikir öğle yemeğinde gelecek. Not al.",
];

export function FortuneCard() {
  const { viewer } = useShell();
  const day = useToday();
  const [opened, setOpened] = useDayStore("gunce-fal", day, false);
  const [cracking, setCracking] = useState(false);
  const fortune = day ? FORTUNES[hash(day + viewer.id) % FORTUNES.length] : "";

  const crack = () => {
    if (opened || cracking) return;
    setCracking(true);
    setTimeout(() => {
      setOpened(true);
      setCracking(false);
    }, 650);
  };

  return (
    <button
      onClick={crack}
      title={opened ? fortune : "Kırmak için dokun"}
      className={cn(
        "group flex h-full w-full items-center gap-3 rounded-xl p-2 text-left transition-colors",
        !opened && "hover:bg-muted/60",
      )}
    >
      <span className="relative grid size-9 shrink-0 place-items-center rounded-full bg-muted text-lg">
        {opened ? (
          <motion.span initial={{ scale: 0.4, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} className="text-base">
            📜
          </motion.span>
        ) : (
          <motion.span
            animate={
              cracking
                ? { rotate: [0, -18, 16, -12, 0], scale: [1, 1.15, 1.25, 0.6] }
                : { rotate: [0, -6, 6, 0], y: [0, -1.5, 0] }
            }
            transition={cracking ? { duration: 0.65 } : { duration: 2.4, repeat: Infinity, repeatDelay: 1.5 }}
          >
            🥠
          </motion.span>
        )}
      </span>
      <span className="min-w-0 flex-1 leading-tight">
        <AnimatePresence mode="wait" initial={false}>
          {opened ? (
            <motion.span
              key="open"
              initial={{ opacity: 0, x: -12, clipPath: "inset(0 100% 0 0)" }}
              animate={{ opacity: 1, x: 0, clipPath: "inset(0 0% 0 0)" }}
              transition={{ duration: 0.6, ease: "easeOut" }}
              className="line-clamp-2 font-serif text-[12.5px] leading-snug text-foreground italic"
            >
              {fortune}
            </motion.span>
          ) : (
            <motion.span key="closed" exit={{ opacity: 0 }} className="block">
              <span className="block truncate text-sm font-medium">Günün falı hazır</span>
              <span className="block truncate text-xs text-muted-foreground">
                {cracking ? "Çıtır çıtır…" : "Kırmak için dokun"}
              </span>
            </motion.span>
          )}
        </AnimatePresence>
      </span>
    </button>
  );
}

/* ─── ⏭ Sıradaki ─────────────────────────────────────────────────────────── */

/** Yarım dakikada bir güncellenen saat (ilk çizimde null) */
function useMinute() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 30_000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);
  return now;
}

const mins = (ms: number) => {
  const m = Math.max(1, Math.round(ms / 60_000));
  return m >= 60 ? `${Math.floor(m / 60)} sa${m % 60 ? ` ${m % 60} dk` : ""}` : `${m} dk`;
};
const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" });

export function NextUpCard() {
  const { viewer, now: serverNow, dayClose, users, modules } = useShell();
  const blocks = useMergedSchedule(dayClose.schedule, serverNow);
  // Çizelge kapalıysa (Ayarlar › Modüller) kart görevlere götürür
  const scheduleOn = modules.cizelge;
  const now = useMinute();
  // Kendi bloğun yoksa (patron/yönetici) ekibin toplantılarına bakılır
  const mine = blocks.filter((b) => b.userId === viewer.id);
  const team = viewer.role !== "EMPLOYEE" && mine.length === 0;
  const pool = team ? blocks.filter((b) => b.kind === "MEETING") : mine;

  const t = now ?? 0;
  const sorted = [...pool].sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  const current = now ? sorted.find((b) => Date.parse(b.start) <= t && Date.parse(b.end) > t) : undefined;
  const next = now ? sorted.find((b) => Date.parse(b.start) > t) : undefined;
  const b = current ?? next;
  const k = b ? KINDS[b.kind] : null;
  const Icon = k?.icon;
  const who = b && team ? users.find((u) => u.id === b.userId)?.name.split(" ")[0] : null;

  let title = "Bugün başka plan yok";
  let sub = scheduleOn ? "Çizelgeye bir blok ekle" : "Sakin bir gün";
  let pct = -1;
  if (current) {
    const s = Date.parse(current.start);
    const e = Date.parse(current.end);
    title = current.title;
    sub = `${mins(e - t)} kaldı`;
    pct = Math.round(((t - s) / (e - s)) * 100);
  } else if (next) {
    title = next.title;
    sub = `${clock(next.start)} · ${mins(Date.parse(next.start) - t)} sonra${who ? ` · ${who}` : ""}`;
  }

  return (
    <Link
      href={scheduleOn ? "/cizelge" : "/gorevler"}
      className="group flex h-full items-center gap-3 rounded-xl p-2 transition-colors hover:bg-muted/60"
    >
      <span className={cn("relative grid size-9 shrink-0 place-items-center rounded-full bg-muted", k?.text)}>
        {Icon ? <Icon className="size-4" /> : <span className="text-base">🗓️</span>}
        {current && (
          <span className={cn("absolute -top-0.5 -right-0.5 size-2.5 rounded-full ring-2 ring-card", k?.dot)}>
            <span className={cn("absolute inset-0 animate-ping rounded-full opacity-60", k?.dot)} />
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block truncate text-sm font-medium">{now ? title : " "}</span>
        {pct >= 0 ? (
          <span className="mt-1 flex items-center gap-2">
            <span className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
              <motion.span
                className={cn("block h-full rounded-full", k?.dot)}
                initial={{ width: 0 }}
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.8, ease: "easeOut" }}
              />
            </span>
            <span className="shrink-0 text-[11px] text-muted-foreground">{sub}</span>
          </span>
        ) : (
          <span className="block truncate text-xs text-muted-foreground">
            {now ? (b ? (team ? "Toplantı · " : "Sıradaki · ") : "") + sub : " "}
          </span>
        )}
      </span>
    </Link>
  );
}

/* ─── ✅ Görevlerim ───────────────────────────────────────────────────────── */

export function TasksCard() {
  const { viewer, dayClose } = useShell();
  const tasks = useMergedTasks(dayClose.tasks);
  const now = useMinute();

  const mineAll = tasks.filter((x) => (x.assigneeIds ?? [x.assigneeId]).includes(viewer.id));
  // Patronun kendine atanmış görevi yoksa ekibin geneline bakar
  const team = viewer.role !== "EMPLOYEE" && mineAll.length === 0;
  const scope = team ? tasks : mineAll;

  const open = scope.filter((x) => x.status !== "DONE");
  const done = scope.length - open.length;
  const sod = now ? new Date(now).setHours(0, 0, 0, 0) : 0;
  const eod = sod + 86_400_000;
  const due = (x: (typeof open)[number]) => (x.dueDate ? Date.parse(x.dueDate) : NaN);
  const overdue = now ? open.filter((x) => due(x) < sod).length : 0;
  const today = now ? open.filter((x) => due(x) >= sod && due(x) < eod).length : 0;
  const review = open.filter((x) => x.status === "REVIEW").length;
  const pct = scope.length ? done / scope.length : 0;

  const R = 15;
  const C = 2 * Math.PI * R;
  const title = open.length === 0 ? "Hepsi bitti 🎉" : `${open.length} açık ${team ? "ekip görevi" : "görevin"}`;
  const parts = [
    overdue ? `${overdue} gecikmiş` : null,
    today ? `${today} bugün` : null,
    review ? `${review} incelemede` : null,
  ].filter(Boolean);

  return (
    <Link
      href="/gorevler"
      className="group flex h-full items-center gap-3 rounded-xl p-2 transition-colors hover:bg-muted/60"
    >
      <span className="relative grid size-9 shrink-0 place-items-center">
        <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90">
          <circle cx="18" cy="18" r={R} className="fill-none stroke-muted" strokeWidth="3.5" />
          <motion.circle
            cx="18"
            cy="18"
            r={R}
            className="fill-none stroke-success"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray={C}
            initial={{ strokeDashoffset: C }}
            animate={{ strokeDashoffset: C * (1 - pct) }}
            transition={{ duration: 1, ease: "easeOut" }}
          />
        </svg>
        <span className="relative font-mono text-[9.5px] font-semibold tabular-nums">%{Math.round(pct * 100)}</span>
      </span>
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block truncate text-sm font-medium">{title}</span>
        <span className={cn("block truncate text-xs", overdue ? "text-destructive" : "text-muted-foreground")}>
          {parts.length ? parts.join(" · ") : `${done} tamamlandı`}
        </span>
      </span>
    </Link>
  );
}
