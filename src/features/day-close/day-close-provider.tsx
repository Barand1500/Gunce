"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Sunset, X } from "lucide-react";
import { useEffect } from "react";
import { useShell } from "@/components/shell/shell-context";
import { useMounted } from "@/components/brand/intro";
import { useMeetStore } from "@/features/meet/store";
import { useSchedulePlan } from "@/features/schedule/store";
import { hoursOf, weekdayOf } from "@/features/schedule/time";
import { useNow } from "@/hooks/use-now";
import { hoursFor, useSettings } from "@/stores/settings";
import { useWorkspace } from "@/stores/workspace";
import { DayCloseDialog } from "./day-close-dialog";
import { formatMinutes } from "./generate";
import { useDayClose } from "./store";
import { useDayDraft } from "./use-day-draft";

/**
 * Kabuk seviyesinde "Günü kapat":
 * - gün içindeki görev değişikliklerini ve toplantıları saatleriyle kaydeder,
 * - mesai bitişine 1 saat kala nazik bir hatırlatıcı gösterir,
 * - pencereyi her sayfada açılabilir tutar.
 */
export function DayCloseProvider() {
  const { dayClose } = useShell();

  useEffect(() => {
    useDayClose.persist.rehydrate();
    useSchedulePlan.persist.rehydrate();

    const baseProgress = (id: string) => dayClose.tasks.find((t) => t.id === id)?.progress;
    const log = useDayClose.getState().logTask;

    // Çalışma alanı: görev durumu / ilerlemesi değişti (tarayıcıdan okuma anı sayılmaz)
    const offWs = useWorkspace.subscribe((s, prev) => {
      if (!useWorkspace.persist.hasHydrated()) return;
      const at = new Date().toISOString();
      for (const [id, status] of Object.entries(s.taskStatus)) {
        if (prev.taskStatus[id] !== status) log(id, { status }, at);
      }
      for (const [id, patch] of Object.entries(s.taskPatches)) {
        const p = patch.progress;
        const q = prev.taskPatches[id]?.progress;
        if (p !== undefined && p !== q) {
          const from = q ?? s.addedTasks.find((t) => t.id === id)?.progress ?? baseProgress(id) ?? 0;
          log(id, { progressFrom: from, progressTo: p }, at);
        }
      }
    });

    // Toplantı bitince özetini kaydet
    const offMeet = useMeetStore.subscribe((s, prev) => {
      const m = s.summary;
      if (!m || m === prev.summary || s.demo) return;
      useDayClose.getState().logMeeting({ title: m.title, startedAt: m.startedAt, endedAt: m.endedAt, people: m.people.map((p) => p.name) });
    });

    return () => {
      offWs();
      offMeet();
    };
  }, [dayClose.tasks]);

  return (
    <>
      <DayClosePrompt />
      <DayCloseDialog />
    </>
  );
}

/** Mesai bitişine 1 saat kala (bitişten 3 saat sonrasına kadar) günde bir kez çıkan kart */
function DayClosePrompt() {
  const shell = useShell();
  const mounted = useMounted();
  const now = useNow(shell.now, 60_000);
  const work = useSettings((s) => s.work);
  const dismissed = useDayClose((s) => s.promptDismissed);
  const dismiss = useDayClose((s) => s.dismissPrompt);
  const setOpen = useDayClose((s) => s.setOpen);
  const dialogOpen = useDayClose((s) => s.open);
  const { me, draft, reportedToday } = useDayDraft();

  const h = hourOf(now);
  const today = hoursFor(work, weekdayOf(now));
  const end = hoursOf(today?.end ?? work.end);
  const workday = !!today;
  const todayKey = new Date(now).toDateString();
  const show =
    mounted &&
    me.role !== "OWNER" &&
    workday &&
    !reportedToday &&
    !dialogOpen &&
    dismissed !== dayKeyOf(now) &&
    h >= end - 1 &&
    h <= end + 3;

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key={todayKey}
          role="dialog"
          aria-label="Günü kapat hatırlatması"
          initial={{ opacity: 0, y: 24, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.98 }}
          transition={{ type: "spring", stiffness: 340, damping: 30, delay: 1.2 }}
          className="fixed inset-x-3 bottom-28 z-50 overflow-hidden rounded-3xl text-white shadow-[0_30px_80px_-20px_rgb(var(--shadow-color)/0.5)] lg:inset-x-auto lg:right-6 lg:bottom-6 lg:w-[380px]"
          style={{ background: "linear-gradient(150deg, var(--sunset-4), var(--sunset-1) 60%, var(--sunset-2))" }}
        >
          <span aria-hidden className="absolute -top-10 -right-10 size-36 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--sunset-3)_85%,white),transparent_68%)] opacity-80" />
          <div className="relative p-5">
            <button
              onClick={dismiss}
              aria-label="Bugün gösterme"
              className="absolute top-3 right-3 grid size-8 place-items-center rounded-full text-white/80 transition-colors hover:bg-white/15 hover:text-white"
            >
              <X className="size-4" />
            </button>
            <p className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.2em] text-white/75 uppercase">
              <Sunset className="size-3.5" /> Mesai bitiyor
            </p>
            <p className="mt-1.5 pr-8 font-display text-lg leading-snug font-semibold tracking-tight">
              Günü kapatmaya hazır mısın, {me.name.split(" ")[0]}?
            </p>
            <p className="mt-1 text-sm text-white/80">
              {draft.lines.length
                ? `Taslağın hazır: ${draft.stats.doneCount} görev, ${formatMinutes(draft.stats.focusMin)} odak.`
                : "Tek tıkla bugünün raporunu hazırlayalım."}
            </p>
            <div className="mt-4 flex items-center gap-2">
              <button
                onClick={() => setOpen(true)}
                className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-white text-sm font-semibold text-[var(--sunset-4)] shadow-sm transition-transform active:scale-[0.98]"
              >
                Günü kapat <ArrowRight className="size-4" />
              </button>
              <button onClick={dismiss} className="h-10 rounded-full px-4 text-sm font-medium text-white/85 hover:bg-white/10">
                Sonra
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Panelde çalışan için giriş kartı (patron görmez) */
export function DayCloseEntry({ className }: { className?: string }) {
  const mounted = useMounted();
  const setOpen = useDayClose((s) => s.setOpen);
  const { me, draft, reportedToday } = useDayDraft();
  if (!mounted || me.role === "OWNER") return null;

  return (
    <button
      onClick={() => setOpen(true)}
      className={
        "group relative flex w-full items-center gap-4 overflow-hidden rounded-3xl p-4 text-left text-white shadow-[0_18px_40px_-18px_var(--primary)] transition-transform active:scale-[0.99] lg:p-5 " +
        (className ?? "")
      }
      style={{ background: "linear-gradient(120deg, var(--sunset-4), var(--sunset-1) 55%, var(--sunset-2))" }}
    >
      <span aria-hidden className="absolute -right-8 -bottom-14 size-40 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--sunset-3)_85%,white),transparent_68%)] opacity-70 transition-transform duration-700 group-hover:translate-y-3" />
      <span className="relative grid size-11 shrink-0 place-items-center rounded-2xl bg-white/15 backdrop-blur-sm">
        <Sunset className="size-5" />
      </span>
      <span className="relative min-w-0 flex-1">
        <span className="block font-display text-base font-semibold tracking-tight lg:text-lg">
          {reportedToday ? "Bugünkü raporun gönderildi" : "Günü kapat"}
        </span>
        <span className="block truncate text-sm text-white/80">
          {reportedToday
            ? "Ek bir şey eklemek istersen buradan."
            : draft.lines.length
              ? `Taslak hazır · ${draft.stats.doneCount} görev bitti · ${formatMinutes(draft.stats.focusMin)} odak`
              : "Çizelgen ve görevlerinden rapor taslağını hazırlayalım."}
        </span>
      </span>
      <ArrowRight className="relative size-5 shrink-0 transition-transform group-hover:translate-x-1" />
    </button>
  );
}

/**
 * Müdürün panelindeki "Seni bekleyenler" satırı için: bugünkü rapor henüz yazılmadıysa due = true
 * ve open() pencereyi açar. Büyük "Günü kapat" bandı yalnızca çalışanın panelinde kalır.
 */
export function useDayCloseDue() {
  const mounted = useMounted();
  const setOpen = useDayClose((s) => s.setOpen);
  const { me, reportedToday } = useDayDraft();
  return { due: mounted && me.role !== "OWNER" && !reportedToday, open: () => setOpen(true) };
}

/* İstanbul saatine göre yardımcılar */
function hourOf(iso: string) {
  const [h, m] = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .format(new Date(iso))
    .split(":")
    .map(Number);
  return h + m / 60;
}

function dayKeyOf(iso: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
}
