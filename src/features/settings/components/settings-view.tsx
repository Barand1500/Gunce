"use client";

import { AnimatePresence, motion } from "motion/react";
import {
  BellRing,
  Building2,
  Check,
  Clock,
  HardDrive,
  History,
  KeyRound,
  Mail,
  MailCheck,
  Newspaper,
  RotateCcw,
  Server,
  Smile,
  Trash2,
  User,
} from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { fileCategory } from "@/components/ui/file-icon";
import { Field } from "@/components/ui/input";
import { Select, type SelectOption } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { TimeSelect } from "@/components/ui/time-select";
import { useShell } from "@/components/shell/shell-context";
import { AuditLog } from "@/features/audit/components/audit-log";
import { useAllFiles, useFiles } from "@/features/files/store";
import { formatBytes } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { FileItem, Project } from "@/server/types";
import { GB, useSettings, type Storage, type WorkHours } from "@/stores/settings";
import { useWorkspace } from "@/stores/workspace";
import { ease } from "@/theme/motion";
import { ProfileSection } from "./profile-section";

/*
 * Ayarlar tarayıcıda saklanır (src/stores/settings.ts) — Dosyalar sayfası da aynı değerleri okur.
 * TODO(Aşama 7): `Setting` tablosuna yazılacak, SMTP şifresi şifrelenerek saklanacak.
 */

const TABS = [
  { id: "profil", label: "Profil", desc: "Avatarın ve görünüşün", icon: Smile },
  { id: "mesai", label: "Çalışma saatleri", desc: "Mesai, öğle arası, günler", icon: Clock },
  { id: "eposta", label: "E-posta", desc: "SMTP sunucusu ve test", icon: Mail },
  { id: "hatirlatma", label: "Hatırlatmalar", desc: "Rapor hatırlatma saati", icon: BellRing },
  { id: "raporlar", label: "Otomatik raporlar", desc: "Günlük ve haftalık özet", icon: Newspaper },
  { id: "depolama", label: "Depolama", desc: "Kota, sınırlar, temizlik", icon: HardDrive },
  { id: "subeler", label: "Şubeler", desc: "Nevşehir ve Antalya", icon: Building2 },
  { id: "gecmis", label: "İşlem geçmişi", desc: "Kim, neyi, ne zaman değiştirdi", icon: History, owner: true },
] as const;
type TabId = (typeof TABS)[number]["id"];

const DAYS = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
const QUOTAS = [5, 10, 20, 50, 100];

type Props = { files: FileItem[]; projects: Project[]; now: string };

export function SettingsView({ files, projects, now }: Props) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const fromUrl = params.get("sekme");
  // İşlem geçmişi yalnızca patrona görünür
  const isOwner = useShell().viewer.role === "OWNER";
  const tabs = TABS.filter((t) => !("owner" in t) || isOwner);
  const tab: TabId = tabs.some((t) => t.id === fromUrl) ? (fromUrl as TabId) : "profil";
  const current = tabs.find((t) => t.id === tab)!;

  // Mobil şeritte seçili sekme görünür olsun
  useEffect(() => {
    document
      .querySelector("[data-tab-strip] [aria-selected=true]")
      ?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [tab]);

  const go = (id: TabId) => router.replace(id === "profil" ? pathname : `${pathname}?sekme=${id}`, { scroll: false });

  return (
    <div className="mx-auto max-w-6xl">
      {/* Mobil: yatay sekme şeridi */}
      <div className="sticky top-[4.5rem] z-20 -mx-4 mb-4 bg-background/85 px-4 py-2 backdrop-blur-md lg:hidden">
        <div
          role="tablist"
          aria-label="Ayar bölümleri"
          data-tab-strip
          className="flex scrollbar-none gap-1.5 overflow-x-auto"
        >
          {tabs.map((t) => {
            const on = t.id === tab;
            return (
              <button
                key={t.id}
                role="tab"
                aria-selected={on}
                onClick={() => go(t.id)}
                className={cn(
                  "relative flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors",
                  on ? "text-background" : "border border-border bg-card text-muted-foreground",
                )}
              >
                {on && (
                  <motion.span
                    layoutId="set-tab-m"
                    className="absolute inset-0 rounded-full bg-foreground"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  />
                )}
                <t.icon className="relative size-4" />
                <span className="relative">{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[270px_1fr]">
        {/* Masaüstü: dikey sekmeler */}
        <nav className="hidden lg:block">
          <div
            role="tablist"
            aria-orientation="vertical"
            aria-label="Ayar bölümleri"
            className="shadow-soft sticky top-28 space-y-1 rounded-2xl border border-border bg-card/60 p-2"
          >
            {tabs.map((t) => {
              const on = t.id === tab;
              return (
                <button
                  key={t.id}
                  role="tab"
                  aria-selected={on}
                  onClick={() => go(t.id)}
                  className={cn(
                    "relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors",
                    on ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {on && (
                    <motion.span
                      layoutId="set-tab"
                      className="shadow-soft absolute inset-0 rounded-xl bg-card ring-1 ring-border"
                      transition={{ type: "spring", stiffness: 420, damping: 36 }}
                    />
                  )}
                  <span
                    className={cn(
                      "relative grid size-9 shrink-0 place-items-center rounded-xl transition-colors",
                      on ? "bg-primary text-primary-foreground" : "bg-muted",
                    )}
                  >
                    <t.icon className="size-[18px]" />
                  </span>
                  <span className="relative min-w-0">
                    <span className="block text-sm font-medium">{t.label}</span>
                    <span className="block truncate text-xs text-muted-foreground">{t.desc}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Kart yerinde sabit kalır; yalnızca içerik solarak değişir (zıplama yok) */}
        <Card className="p-5 lg:min-h-[54rem] lg:p-7" data-settings-card>
          <header className="mb-6 flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-2xl bg-primary/10 text-primary">
              <current.icon className="size-5" />
            </span>
            <div>
              <h2 className="font-display text-xl font-semibold tracking-tight">{current.label}</h2>
              <p className="text-sm text-muted-foreground">{current.desc}</p>
            </div>
          </header>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={tab}
              role="tabpanel"
              aria-label={current.label}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.14, ease: ease.out }}
            >
              {tab === "profil" && <ProfileSection />}
              {tab === "mesai" && <WorkTab />}
              {tab === "eposta" && <EmailTab />}
              {tab === "hatirlatma" && <ReminderTab />}
              {tab === "raporlar" && <ReportsTab />}
              {tab === "depolama" && <StorageTab files={files} projects={projects} now={now} />}
              {tab === "subeler" && <BranchesTab />}
              {tab === "gecmis" && isOwner && <AuditLog now={now} />}
            </motion.div>
          </AnimatePresence>
        </Card>
      </div>
    </div>
  );
}

/* ─── Ortak parçalar ─────────────────────────────────────── */

/** Kaydedilene kadar değişiklikler taslakta durur. */
function useDraft<T extends object>(stored: T) {
  const [draft, setDraft] = useState<T | null>(null);
  const value = draft ?? stored;
  return {
    value,
    set: (patch: Partial<T>) => setDraft({ ...value, ...patch }),
    dirty: draft !== null && JSON.stringify(draft) !== JSON.stringify(stored),
    reset: () => setDraft(null),
  };
}

function SaveBar({
  dirty,
  onSave,
  onReset,
  children,
  disabled,
}: {
  dirty: boolean;
  onSave: () => void;
  onReset: () => void;
  children?: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <div className="mt-6 flex flex-wrap items-center justify-end gap-2 border-t border-border pt-5">
      <AnimatePresence>
        {dirty && (
          <motion.span
            initial={{ opacity: 0, x: 6 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0 }}
            className="mr-auto flex items-center gap-1.5 text-xs text-warning"
          >
            <span className="size-1.5 rounded-full bg-warning" />
            Kaydedilmemiş değişiklik
          </motion.span>
        )}
      </AnimatePresence>
      {children}
      {dirty && (
        <Button variant="ghost" onClick={onReset}>
          <RotateCcw className="size-4" />
          Geri al
        </Button>
      )}
      <Button onClick={onSave} disabled={!dirty || disabled}>
        <Check className="size-4" />
        Kaydet
      </Button>
    </div>
  );
}

function Row({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-t border-border py-4 first:border-t-0 first:pt-0">
      <div>
        <p className="text-sm font-medium">{title}</p>
        {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

/* ─── Sekmeler ───────────────────────────────────────────── */

function EmailTab() {
  const toast = useWorkspace((s) => s.toast);
  const smtp = useSettings((s) => s.smtp);
  const save = useSettings((s) => s.setSmtp);
  const d = useDraft(smtp);
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          label="SMTP sunucusu"
          icon={Server}
          value={d.value.host}
          onChange={(e) => d.set({ host: e.target.value })}
        />
        <Field
          label="Port"
          inputMode="numeric"
          value={d.value.port}
          onChange={(e) => d.set({ port: e.target.value.replace(/\D/g, "") })}
        />
        <Field
          label="Kullanıcı adı"
          icon={User}
          value={d.value.user}
          onChange={(e) => d.set({ user: e.target.value })}
        />
        <Field
          label="Şifre"
          type="password"
          icon={KeyRound}
          value={d.value.pass}
          onChange={(e) => d.set({ pass: e.target.value })}
        />
        <Field
          label="Gönderen adı"
          value={d.value.from}
          onChange={(e) => d.set({ from: e.target.value })}
          className="sm:col-span-2"
        />
      </div>
      <SaveBar
        dirty={d.dirty}
        onReset={d.reset}
        onSave={() => {
          save(d.value);
          d.reset();
          toast("E-posta ayarları kaydedildi");
        }}
      >
        <Button variant="outline" onClick={() => toast(`Test e-postası ${d.value.user} adresine gönderildi`, "info")}>
          <MailCheck className="size-4" />
          Test gönder
        </Button>
      </SaveBar>
    </>
  );
}

const LUNCH = [0, 30, 45, 60, 90];

/** Mesai saatleri — çizelgenin görünür aralığı, taralı alanlar ve öğle bandı buradan gelir. */
function WorkTab() {
  const toast = useWorkspace((s) => s.toast);
  const work = useSettings((s) => s.work);
  const save = useSettings((s) => s.setWork);
  const d = useDraft<WorkHours>(work);
  const v = d.value;
  const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  const total = toMin(v.end) - toMin(v.start) - v.lunchMin;
  const invalid = toMin(v.end) <= toMin(v.start) || v.days.length === 0;
  const lunchOut =
    v.lunchMin > 0 && (toMin(v.lunchStart) < toMin(v.start) || toMin(v.lunchStart) + v.lunchMin > toMin(v.end));
  const fmtDur = (m: number) => `${Math.floor(m / 60)} sa${m % 60 ? ` ${m % 60} dk` : ""}`;

  // Günün şeridi: 06:00–22:00 arasında mesai ve öğle arası
  const pct = (t: number) => `${((t - 360) / (16 * 60)) * 100}%`;
  return (
    <>
      <div className="mb-5 rounded-2xl bg-muted/50 p-4">
        <div className="flex items-baseline justify-between text-xs text-muted-foreground">
          <span>Günün akışı</span>
          <span className="font-mono">{invalid ? "—" : `Günde ${fmtDur(Math.max(0, total))} çalışma`}</span>
        </div>
        <div className="relative mt-3 h-3 overflow-hidden rounded-full bg-muted">
          {!invalid && (
            <>
              <span
                className="absolute inset-y-0 rounded-full bg-primary/70 transition-all"
                style={{ left: pct(toMin(v.start)), right: `calc(100% - ${pct(toMin(v.end))})` }}
              />
              {v.lunchMin > 0 && (
                <span
                  className="absolute inset-y-0 bg-chart-4 transition-all"
                  style={{ left: pct(toMin(v.lunchStart)), width: `${(v.lunchMin / (16 * 60)) * 100}%` }}
                />
              )}
            </>
          )}
        </div>
        <div className="mt-1.5 flex justify-between font-mono text-[10px] text-muted-foreground/70">
          {["06", "10", "14", "18", "22"].map((h) => (
            <span key={h}>{h}:00</span>
          ))}
        </div>
      </div>

      <Row title="Mesai başlangıcı" hint="Çizelge bir saat öncesinden başlar">
        <TimeSelect
          label="Mesai başlangıcı"
          value={v.start}
          onChange={(start) => d.set({ start })}
          min="05:00"
          max="13:00"
          className="w-36"
        />
      </Row>
      <Row title="Mesai bitişi">
        <TimeSelect
          label="Mesai bitişi"
          value={v.end}
          onChange={(end) => d.set({ end })}
          min="12:00"
          max="23:30"
          from={v.start}
          className="w-36"
        />
      </Row>
      <Row title="Öğle arası" hint="Çizelgede yeşil bant olarak görünür">
        <div className="flex items-center gap-2">
          <TimeSelect
            label="Öğle arası başlangıcı"
            value={v.lunchStart}
            onChange={(lunchStart) => d.set({ lunchStart })}
            min={v.start}
            max={v.end}
            step={15}
            className={cn("w-32", v.lunchMin === 0 && "pointer-events-none opacity-40")}
          />
          <Select
            label="Öğle arası süresi"
            value={String(v.lunchMin)}
            onChange={(m) => d.set({ lunchMin: Number(m) })}
            options={LUNCH.map((m) => ({ value: String(m), label: m ? `${m} dk` : "Yok" }))}
            className="w-28"
          />
        </div>
      </Row>
      <Row title="Çalışma günleri" hint="Diğer günlerde çizelge boş görünür">
        <div className="flex flex-wrap justify-end gap-1">
          {DAYS.map((day, i) => {
            const on = v.days.includes(i);
            return (
              <button
                key={day}
                aria-pressed={on}
                onClick={() => d.set({ days: on ? v.days.filter((x) => x !== i) : [...v.days, i].sort() })}
                className={cn(
                  "size-9 rounded-full text-xs font-medium transition-colors",
                  on ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground",
                )}
              >
                {day}
              </button>
            );
          })}
        </div>
      </Row>
      {(invalid || lunchOut) && (
        <p className="mt-2 rounded-xl bg-warning/10 px-3 py-2.5 text-xs text-warning">
          {v.days.length === 0
            ? "En az bir çalışma günü seç."
            : invalid
              ? "Mesai bitişi başlangıçtan sonra olmalı."
              : "Öğle arası mesai saatlerinin içinde olmalı."}
        </p>
      )}
      <SaveBar
        dirty={d.dirty}
        disabled={invalid || lunchOut}
        onReset={d.reset}
        onSave={() => {
          save(v);
          d.reset();
          toast(`Mesai ${v.start}–${v.end} olarak kaydedildi`);
        }}
      />
    </>
  );
}

function ReminderTab() {
  const toast = useWorkspace((s) => s.toast);
  const reminder = useSettings((s) => s.reminder);
  const save = useSettings((s) => s.setReminder);
  const d = useDraft(reminder);
  const v = d.value;
  return (
    <>
      <Row title="Günlük rapor hatırlatması" hint="Raporunu girmeyenlere ekranda hatırlatma gösterilir">
        <Switch checked={v.on} onChange={(on) => d.set({ on })} label="Günlük rapor hatırlatması" />
      </Row>
      <motion.div animate={{ opacity: v.on ? 1 : 0.4 }} className={cn(!v.on && "pointer-events-none")}>
        <Row title="Saat">
          <TimeSelect
            label="Hatırlatma saati"
            value={v.time}
            onChange={(time) => d.set({ time })}
            step={15}
            className="w-36"
          />
        </Row>
        <Row title="Günler">
          <div className="flex flex-wrap justify-end gap-1">
            {DAYS.map((day, i) => {
              const on = v.days.includes(i);
              return (
                <button
                  key={day}
                  aria-pressed={on}
                  onClick={() => d.set({ days: on ? v.days.filter((x) => x !== i) : [...v.days, i].sort() })}
                  className={cn(
                    "size-9 rounded-full text-xs font-medium transition-colors",
                    on ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground",
                  )}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </Row>
        <Row title="Uygulama içi bildirim">
          <Switch checked={v.inApp} onChange={(inApp) => d.set({ inApp })} label="Uygulama içi bildirim" />
        </Row>
        <Row title="E-posta ile de gönder">
          <Switch checked={v.byMail} onChange={(byMail) => d.set({ byMail })} label="E-posta ile gönder" />
        </Row>
      </motion.div>
      <SaveBar
        dirty={d.dirty}
        onReset={d.reset}
        onSave={() => {
          save(v);
          d.reset();
          toast(v.on ? `Hatırlatma ${v.time}'da gönderilecek` : "Hatırlatma kapatıldı");
        }}
      />
    </>
  );
}

function ReportsTab() {
  const toast = useWorkspace((s) => s.toast);
  const reports = useSettings((s) => s.reports);
  const save = useSettings((s) => s.setReports);
  const d = useDraft(reports);
  return (
    <>
      <Row title="Günlük özet" hint="Her akşam 19:00'da patrona e-posta">
        <Switch checked={d.value.daily} onChange={(daily) => d.set({ daily })} label="Günlük özet" />
      </Row>
      <Row title="Haftalık özet" hint="Cuma 18:00 — haftanın raporları, kapanan görevler">
        <Switch checked={d.value.weekly} onChange={(weekly) => d.set({ weekly })} label="Haftalık özet" />
      </Row>
      <SaveBar
        dirty={d.dirty}
        onReset={d.reset}
        onSave={() => {
          save(d.value);
          d.reset();
          toast("Otomatik rapor ayarları kaydedildi");
        }}
      />
    </>
  );
}

const CATS = [
  { id: "image", label: "Görsel", c: "bg-file-image" },
  { id: "video", label: "Video", c: "bg-file-video" },
  { id: "doc", label: "Belge", c: "bg-file-doc" },
  { id: "archive", label: "Arşiv", c: "bg-file-archive" },
] as const;

function StorageTab({ files: server, projects, now }: Props) {
  const toast = useWorkspace((s) => s.toast);
  const storage = useSettings((s) => s.storage);
  const save = useSettings((s) => s.setStorage);
  const removeFiles = useFiles((s) => s.remove);
  const d = useDraft<Storage>(storage);
  const v = d.value;
  const [custom, setCustom] = useState(!QUOTAS.includes(storage.quotaGb));
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    useFiles.persist.rehydrate();
  }, []);

  const files = useAllFiles(server);
  const by = useMemo(() => {
    const r = { image: 0, video: 0, doc: 0, archive: 0 };
    for (const f of files) r[fileCategory(f.name, f.kind)] += f.size;
    return r;
  }, [files]);
  const used = by.image + by.video + by.doc + by.archive;
  const quota = v.quotaGb * GB;
  const tooSmall = quota < used;
  const limitsBad = v.fileMb < 1 || v.videoMb < 1 || v.fileMb > 2048 || v.videoMb > 2048;

  // Toplu temizlik: gerçek dosyalardan hesaplanır
  const cleanups = useMemo(() => {
    const age = (iso: string) => (new Date(now).getTime() - new Date(iso).getTime()) / 86_400_000;
    const done = new Set(projects.filter((p) => p.status === "DONE").map((p) => p.id));
    const groups: Record<string, FileItem[]> = {
      video90: files.filter((f) => f.kind === "VIDEO" && age(f.createdAt) > 90),
      image180: files.filter((f) => f.kind === "IMAGE" && age(f.createdAt) > 180),
      done: files.filter((f) => f.projectId && done.has(f.projectId)),
      video30: files.filter((f) => f.kind === "VIDEO" && age(f.createdAt) > 30),
    };
    return groups;
  }, [files, projects, now]);
  const CLEANUPS: SelectOption[] = [
    { value: "video90", label: "90 günden eski videolar" },
    { value: "image180", label: "180 günden eski görseller" },
    { value: "video30", label: "30 günden eski videolar" },
    { value: "done", label: "Tamamlanan projelerin ekleri" },
  ].map((o) => {
    const list = cleanups[o.value];
    return {
      ...o,
      hint: list.length ? `${list.length} · ${formatBytes(list.reduce((a, f) => a + f.size, 0))}` : "boş",
    };
  });
  const [cleanup, setCleanup] = useState("video90");
  const target = cleanups[cleanup] ?? [];

  return (
    <>
      {/* Kullanım */}
      <div className="rounded-2xl bg-muted/50 p-4 lg:p-5">
        <div className="flex items-baseline justify-between gap-3">
          <p className="font-display text-3xl font-semibold tracking-tight">
            {formatBytes(used)} <span className="text-lg font-normal text-muted-foreground">/ {v.quotaGb} GB</span>
          </p>
          <span className="font-mono text-sm text-muted-foreground">
            %{Math.min(100, (used / quota) * 100).toFixed(used / quota < 0.01 ? 1 : 0)}
          </span>
        </div>
        <div className="mt-3 flex h-3 gap-0.5 overflow-hidden rounded-full bg-background">
          {CATS.map((c, i) => (
            <motion.span
              key={c.id}
              className={cn("h-full", c.c)}
              initial={{ width: 0 }}
              animate={{ width: `${Math.max((by[c.id] / quota) * 100, by[c.id] ? 1 : 0)}%` }}
              transition={{ delay: 0.1 + i * 0.08, duration: 0.8, ease: ease.out }}
            />
          ))}
        </div>
        <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {CATS.map((c) => (
            <span key={c.id} className="flex items-center gap-1.5">
              <span className={cn("size-2 rounded-full", c.c)} />
              {c.label} <span className="font-mono text-foreground">{formatBytes(by[c.id])}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Kota */}
      <div className="mt-6">
        <p className="text-sm font-medium">Toplam kota</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Sunucuda ekip için ayrılan alan. Dosyalar sayfası bu değere göre dolar.
        </p>
        <div role="radiogroup" aria-label="Toplam kota" className="mt-3 flex flex-wrap gap-2">
          {QUOTAS.map((g) => {
            const on = !custom && v.quotaGb === g;
            return (
              <button
                key={g}
                role="radio"
                aria-checked={on}
                onClick={() => {
                  setCustom(false);
                  d.set({ quotaGb: g });
                }}
                className={cn(
                  "h-11 min-w-[4.5rem] rounded-xl border px-4 font-mono text-sm font-medium transition-colors",
                  on
                    ? "shadow-soft border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                {g} GB
              </button>
            );
          })}
          <button
            role="radio"
            aria-checked={custom}
            onClick={() => setCustom(true)}
            className={cn(
              "h-11 rounded-xl border px-4 text-sm font-medium transition-colors",
              custom
                ? "border-primary bg-primary/10 text-foreground"
                : "border-border bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            Özel
          </button>
          <AnimatePresence>
            {custom && (
              <motion.label
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: "auto" }}
                exit={{ opacity: 0, width: 0 }}
                className="flex h-11 items-center gap-2 overflow-hidden rounded-xl border border-input bg-card px-3 focus-within:border-primary"
              >
                <input
                  aria-label="Özel kota (GB)"
                  inputMode="numeric"
                  autoFocus
                  value={String(v.quotaGb)}
                  onChange={(e) => d.set({ quotaGb: Math.min(5000, Number(e.target.value.replace(/\D/g, "")) || 0) })}
                  className="w-16 bg-transparent font-mono text-sm outline-none"
                />
                <span className="text-xs text-muted-foreground">GB</span>
              </motion.label>
            )}
          </AnimatePresence>
        </div>
        {tooSmall && (
          <p className="mt-2 text-xs text-destructive">Kota, kullanılan alandan ({formatBytes(used)}) küçük olamaz.</p>
        )}
      </div>

      {/* Sınırlar */}
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <Field
          label="Dosya başına sınır (MB)"
          inputMode="numeric"
          value={String(v.fileMb)}
          onChange={(e) => d.set({ fileMb: Number(e.target.value.replace(/\D/g, "")) || 0 })}
          error={v.fileMb < 1 || v.fileMb > 2048 ? "1–2048 MB arası" : undefined}
        />
        <Field
          label="Video başına sınır (MB)"
          inputMode="numeric"
          value={String(v.videoMb)}
          onChange={(e) => d.set({ videoMb: Number(e.target.value.replace(/\D/g, "")) || 0 })}
          error={v.videoMb < 1 || v.videoMb > 2048 ? "1–2048 MB arası" : undefined}
        />
      </div>

      <SaveBar
        dirty={d.dirty}
        disabled={tooSmall || limitsBad || v.quotaGb < 1}
        onReset={() => {
          d.reset();
          setCustom(!QUOTAS.includes(storage.quotaGb));
        }}
        onSave={() => {
          save(v);
          d.reset();
          toast(`Depolama: ${v.quotaGb} GB kota · dosya ${v.fileMb} MB · video ${v.videoMb} MB`);
        }}
      />

      {/* Toplu temizlik */}
      <div className="mt-6 rounded-2xl border border-destructive/25 bg-destructive/5 p-4">
        <p className="flex items-center gap-2 text-sm font-medium">
          <Trash2 className="size-4 text-destructive" /> Toplu temizlik
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">Seçilen gruptaki dosyalar kalıcı olarak silinir.</p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <Select
            value={cleanup}
            onChange={(c) => {
              setCleanup(c);
              setConfirm(false);
            }}
            options={CLEANUPS}
            label="Temizlenecekler"
            tone="danger"
            className="flex-1"
          />
          <Button
            variant="outline"
            disabled={!target.length}
            className={cn(
              "h-11 border-destructive/40 text-destructive hover:bg-destructive/10",
              confirm && "bg-destructive text-destructive-foreground hover:bg-destructive/90",
            )}
            onClick={() => {
              if (!confirm) return setConfirm(true);
              removeFiles(target.map((f) => f.id));
              setConfirm(false);
              toast(
                `${target.length} dosya silindi · ${formatBytes(target.reduce((a, f) => a + f.size, 0))} yer açıldı`,
                "info",
              );
            }}
          >
            {confirm ? `Evet, ${target.length} dosyayı sil` : "Temizle"}
          </Button>
        </div>
      </div>
    </>
  );
}

function BranchesTab() {
  const toast = useWorkspace((s) => s.toast);
  const antalya = useSettings((s) => s.antalya);
  const save = useSettings((s) => s.setAntalya);
  const d = useDraft({ antalya });
  return (
    <>
      <Row title="Nevşehir" hint="Yazılım ekibi · 7 kişi">
        <span className="rounded-full bg-success/12 px-2.5 py-1 text-xs font-medium text-success">Aktif</span>
      </Row>
      <Row title="Antalya" hint="Satış modülü — şimdilik kapalı">
        <Switch checked={d.value.antalya} onChange={(on) => d.set({ antalya: on })} label="Antalya modülü" />
      </Row>
      <SaveBar
        dirty={d.dirty}
        onReset={d.reset}
        onSave={() => {
          save(d.value.antalya);
          d.reset();
          toast(d.value.antalya ? "Antalya modülü açıldı" : "Antalya modülü kapatıldı");
        }}
      />
    </>
  );
}
