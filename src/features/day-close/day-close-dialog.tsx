"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Check, Clock, ListChecks, Moon, RotateCcw, Send, Sunset, Users, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Confetti } from "@/components/motion/confetti";
import { ColorDot } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label, TextArea, TextInput } from "@/components/ui/form-bits";
import { Sheet } from "@/components/ui/sheet";
import { KINDS } from "@/features/schedule/kinds";
import { hoursOf, weekdayOf } from "@/features/schedule/time";
import { cn } from "@/lib/utils";
import { hoursFor, useSettings } from "@/stores/settings";
import { useWorkspace } from "@/stores/workspace";
import { composeReport, formatMinutes, type Draft } from "./generate";
import { useDayClose } from "./store";
import { useDayDraft } from "./use-day-draft";
import { DeskCarryLine } from "@/features/desk/components/carry-line";
import { useModule } from "@/components/shell/shell-context";

const first = (name: string) => name.split(" ")[0];

/** Saat (İstanbul) → ondalıklı saat */
const hourIn = (iso: string) => {
  const [h, m] = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .format(new Date(iso))
    .split(":")
    .map(Number);
  return h + m / 60;
};

/** "Günü kapat" penceresi — kabukta bir kez çizilir, her yerden açılır. */
export function DayCloseDialog() {
  const open = useDayClose((s) => s.open);
  const setOpen = useDayClose((s) => s.setOpen);
  return (
    <Sheet open={open} onClose={() => setOpen(false)} className="lg:max-w-2xl">
      <DayCloseBody onClose={() => setOpen(false)} />
    </Sheet>
  );
}

function DayCloseBody({ onClose }: { onClose: () => void }) {
  const { me, draft, projects, reportedToday } = useDayDraft();
  const addReport = useWorkspace((s) => s.addReport);
  const [phase, setPhase] = useState<"form" | "done" | "already">(reportedToday ? "already" : "form");
  const [sent, setSent] = useState<Draft["stats"] | null>(null);

  return (
    <div className="relative">
      <Header name={first(me.name)} draft={draft} done={phase === "done"} onClose={onClose} />
      <AnimatePresence mode="wait" initial={false}>
        {phase === "form" && (
          <motion.div key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <DraftForm
              draft={draft}
              projects={projects}
              onCancel={onClose}
              onSubmit={(content, projectIds) => {
                addReport({
                  id: crypto.randomUUID(),
                  userId: me.id,
                  createdAt: new Date().toISOString(),
                  content,
                  projectIds,
                  status: "SUBMITTED",
                  attachments: [],
                  comments: [],
                  reactions: 0,
                });
                setSent(draft.stats);
                setPhase("done");
              }}
            />
          </motion.div>
        )}
        {phase === "done" && sent && (
          <motion.div key="done" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <Farewell name={first(me.name)} stats={sent} onClose={onClose} />
          </motion.div>
        )}
        {phase === "already" && (
          <motion.div key="already" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="px-5 pt-5 pb-6 text-center">
            <span className="mx-auto grid size-12 place-items-center rounded-full bg-success/12 text-success">
              <Check className="size-6" />
            </span>
            <p className="mt-3 font-display text-lg font-semibold tracking-tight">Bugünkü raporun gönderildi</p>
            <p className="mt-1 text-sm text-muted-foreground">Bir şey eklemek istersen ek rapor yazabilirsin.</p>
            <div className="mt-5 flex justify-center gap-2">
              <Link href="/akis" onClick={onClose} className="flex h-10 items-center gap-1.5 rounded-full border border-border px-4 text-sm font-medium hover:bg-muted">
                Akış&apos;ta gör <ArrowRight className="size-4" />
              </Link>
              <Button onClick={() => setPhase("form")} className="h-10 rounded-full px-4">
                Ek rapor yaz
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ───────── Üst: gün batımı bandı + zaman şeridi ───────── */

function Header({ name, draft, done, onClose }: { name: string; draft: Draft; done: boolean; onClose: () => void }) {
  const s = draft.stats;
  return (
    <div
      className="relative overflow-hidden px-5 pt-4 pb-5 text-white lg:pt-6"
      style={{ background: "linear-gradient(160deg, var(--sunset-4), var(--sunset-1) 55%, var(--sunset-2))" }}
    >
      {/* Batan güneş */}
      <motion.span
        aria-hidden
        className="absolute -right-6 -bottom-16 size-40 rounded-full"
        style={{ background: "radial-gradient(circle, color-mix(in srgb, var(--sunset-3) 90%, white) 0%, transparent 68%)" }}
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: done ? 30 : 0, opacity: done ? 0.4 : 0.9 }}
        transition={{ duration: 1.2, ease: "easeOut" }}
      />
      <button
        onClick={onClose}
        aria-label="Kapat"
        className="absolute top-3 right-3 z-10 grid size-9 place-items-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25 lg:top-4 lg:right-4"
      >
        <X className="size-[18px]" />
      </button>
      <div className="relative flex items-center gap-2 text-xs font-medium tracking-[0.2em] text-white/75 uppercase">
        {done ? <Moon className="size-3.5" /> : <Sunset className="size-3.5" />}
        Günü kapat
      </div>
      <h2 className="relative mt-1.5 font-display text-2xl font-semibold tracking-tight lg:text-[1.7rem]">
        {done ? `İyi akşamlar, ${name} 🌙` : <>Bugün nasıl geçti, <span className="font-serif font-normal italic">{name}</span>?</>}
      </h2>
      <div className="relative mt-3 flex flex-wrap gap-1.5 text-xs">
        <Chip icon={Clock}>{formatMinutes(s.focusMin)} odak</Chip>
        <Chip icon={ListChecks}>{s.doneCount} görev bitti</Chip>
        {s.meetingCount > 0 && <Chip icon={Users}>{s.meetingCount} toplantı</Chip>}
      </div>
      {!done && <Timeline draft={draft} />}
    </div>
  );
}

function Chip({ icon: Icon, children }: { icon: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 font-medium backdrop-blur-sm">
      <Icon className="size-3.5" />
      {children}
    </span>
  );
}

function Timeline({ draft }: { draft: Draft }) {
  const base = useSettings((s) => s.work);
  // Bugünün mesaisi (güne özel saat varsa o)
  const work = hoursFor(base, weekdayOf(new Date().toISOString())) ?? base;
  const from = Math.floor(hoursOf(work.start));
  const to = Math.ceil(hoursOf(work.end));
  const span = Math.max(1, to - from);
  const pct = (h: number) => `${(Math.min(Math.max(h, from), to) - from) / span * 100}%`;
  const hours = Array.from({ length: span + 1 }, (_, i) => from + i);
  const empty = draft.timeline.length === 0;

  return (
    <div className="relative mt-4">
      <div className="relative h-11 rounded-xl bg-black/15 ring-1 ring-white/10">
        {draft.timeline.map((it) =>
          it.type === "block" ? (
            <motion.div
              key={it.id}
              title={`${it.title} · ${KINDS[it.kind].label}`}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.5, ease: "easeOut" }}
              className={cn("absolute inset-y-1.5 origin-left rounded-md bg-white/85", it.kind === "BREAK" && "bg-white/35")}
              style={{ left: pct(hourIn(it.start)), width: `calc(${pct(hourIn(it.end))} - ${pct(hourIn(it.start))})` }}
            >
              <span className={cn("absolute inset-y-0 left-0 w-1 rounded-l-md", KINDS[it.kind].dot)} />
            </motion.div>
          ) : (
            <motion.span
              key={it.id}
              title={`${it.title} tamamlandı`}
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 420, damping: 18, delay: 0.3 }}
              className="absolute top-1/2 z-10 grid size-6 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-success text-white shadow-md ring-2 ring-white"
              style={{ left: pct(hourIn(it.at)) }}
            >
              <Check className="size-3.5" strokeWidth={3} />
            </motion.span>
          ),
        )}
        {empty && <p className="absolute inset-0 grid place-items-center text-xs text-white/70">Çizelgede bugün için plan yok</p>}
      </div>
      <div className="relative mt-1 h-4 font-mono text-[10px] text-white/70">
        {hours.map((h, i) => (
          <span
            key={h}
            className={cn("absolute", i === 0 ? "" : i === hours.length - 1 ? "-translate-x-full" : "-translate-x-1/2", i % 2 && i !== hours.length - 1 && "max-sm:hidden")}
            style={{ left: pct(h) }}
          >
            {String(h).padStart(2, "0")}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ───────── Form: düzenlenebilir taslak ───────── */

function DraftForm({
  draft,
  projects,
  onCancel,
  onSubmit,
}: {
  draft: Draft;
  projects: { id: string; name: string; color: number; customColor?: string }[];
  onCancel: () => void;
  onSubmit: (content: string, projectIds: string[]) => void;
}) {
  // Pencere her açılışta yeniden kurulur; taslak o anki verilerden başlar
  const [body, setBody] = useState(draft.text);
  const [picked, setPicked] = useState<string[]>(draft.projectIds);
  const [tomorrow, setTomorrow] = useState("");
  const [blocker, setBlocker] = useState("");
  // Kullanıcı yazmaya başlamadıkça taslak, geç gelen verilerle (kimlik, depolar) güncel kalır
  const [edited, setEdited] = useState(false);
  const [seen, setSeen] = useState(draft.text);
  if (!edited && seen !== draft.text) {
    setSeen(draft.text);
    setBody(draft.text);
    setPicked(draft.projectIds);
  }
  const content = composeReport(body, tomorrow, blocker);

  return (
    <div className="space-y-4 px-5 pt-4 pb-5">
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <Label className="mb-0">Rapor taslağın · istediğin gibi düzenle</Label>
          <button
            type="button"
            onClick={() => {
              setBody(draft.text);
              setPicked(draft.projectIds);
              setEdited(false);
            }}
            className="flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-primary"
          >
            <RotateCcw className="size-3" /> Taslağı yenile
          </button>
        </div>
        <TextArea
          value={body}
          onChange={(e) => {
            setBody(e.target.value);
            setEdited(true);
          }}
          // Uzun satırlar dar ekranda kayar; kabaca 44 karakterde bir satır say
          rows={Math.min(10, Math.max(4, body.split("\n").reduce((n, l) => n + Math.max(1, Math.ceil(l.length / 44)), 0) + 1))}
          placeholder="Bugün çizelgede ya da görevlerde kayıt yok. Neler yaptığını kısaca yaz…"
          className="leading-relaxed"
        />
      </div>

      {projects.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {projects.map((p) => {
            const on = picked.includes(p.id);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setPicked((cur) => (on ? cur.filter((x) => x !== p.id) : [...cur, p.id]))}
                className={cn(
                  "flex h-8 items-center gap-2 rounded-full border px-3 text-xs font-medium transition-colors",
                  on ? "border-primary/40 bg-primary/10 text-foreground" : "border-border text-muted-foreground hover:text-foreground",
                )}
              >
                <ColorDot color={p.color} custom={p.customColor} />
                {p.name}
                {on && <Check className="size-3 text-primary" />}
              </button>
            );
          })}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label>Yarın için not (isteğe bağlı)</Label>
          <TextInput value={tomorrow} onChange={(e) => setTomorrow(e.target.value)} placeholder="Ör. Ödeme testlerine devam" />
        </div>
        <div>
          <Label>Takıldığım bir şey var (isteğe bağlı)</Label>
          <TextInput value={blocker} onChange={(e) => setBlocker(e.target.value)} placeholder="Ör. API anahtarı bekleniyor" />
        </div>
      </div>

      {/* Masam: yarım kalan kişisel işler (Masam modülü açıksa) */}
      <DeskOnly />

      <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
        <Button variant="ghost" onClick={onCancel}>
          Vazgeç
        </Button>
        <Button onClick={() => onSubmit(content, picked)} disabled={!body.trim()} className="px-5">
          <Send /> Gönder ve günü kapat
        </Button>
      </div>
    </div>
  );
}

/* ───────── Kapanış ───────── */

function Farewell({ name, stats, onClose }: { name: string; stats: Draft["stats"]; onClose: () => void }) {
  return (
    <div className="relative px-5 pt-6 pb-6 text-center">
      <div className="pointer-events-none absolute top-6 left-1/2">
        <Confetti seed={7} count={34} />
      </div>
      <p className="font-serif text-xl text-foreground/80 italic">Raporun Akış&apos;a düştü. Emeğine sağlık, {name}.</p>
      <div className="mx-auto mt-5 grid max-w-sm grid-cols-3 gap-2">
        <Stat label="odak" value={formatMinutes(stats.focusMin)} />
        <Stat label="görev bitti" value={String(stats.doneCount)} />
        <Stat label="planlı süre" value={formatMinutes(stats.plannedMin)} />
      </div>
      <div className="mt-6 flex justify-center gap-2">
        <Link href="/akis" onClick={onClose} className="flex h-10 items-center gap-1.5 rounded-full border border-border px-4 text-sm font-medium hover:bg-muted">
          Akış&apos;ta gör <ArrowRight className="size-4" />
        </Link>
        <Button onClick={onClose} className="h-10 rounded-full px-5">
          İyi akşamlar
        </Button>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-muted/60 px-2 py-3">
      <p className="font-display text-lg font-semibold tracking-tight">{value}</p>
      <p className="text-[11px] text-muted-foreground">{label}</p>
    </div>
  );
}

function DeskOnly() {
  return useModule("masam") ? <DeskCarryLine /> : null;
}
