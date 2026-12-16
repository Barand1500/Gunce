"use client";

import { AnimatePresence, motion } from "motion/react";
import { BellRing, Blocks, Building2, Clock, HardDrive, History, LockKeyhole, Mail, Pencil } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { GunceMark } from "@/components/brand/gunce-logo";
import { useShell } from "@/components/shell/shell-context";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { AuditLog } from "@/features/audit/components/audit-log";
import { formatBytes } from "@/lib/format";
import { MODULE_IDS } from "@/lib/modules";
import { cn } from "@/lib/utils";
import type { FileItem, Project, User } from "@/server/types";
import { GB, idleLabel, useSettings } from "@/stores/settings";
import { CompanyTab, LOGO_INPUT_ID } from "./company-tab";
import { EmailTab } from "./email-tab";
import { ModulesTab } from "./modules-tab";
import { NotifyTab } from "./notify-tab";
import { OrbitHero, SavedInk, dayPhrase, dayRange } from "./parts";
import { SecurityTab } from "./security-tab";
import { StorageTab, useStorageUse } from "./storage-tab";
import { WorkTab } from "./work-tab";
import type { Payday } from "@/features/calendar/payday";
import type { StaleMonths } from "@/features/handbook/types";

/*
 * Ayarlar — tepede şirketin kendisi: ortada logo, etrafında ekip dönüyor;
 * solunda ve sağında şubeler ve en önemli ayarların şu anki hâli (dokununca o bölüme gider).
 * Altında solda kenar menüsüyle aynı dilde bir liste, sağda seçilen bölümün kartları.
 * Değişiklikler kendiliğinden kaydedilir (src/stores/settings.ts).
 * TODO(Aşama 7): `Setting` tablosuna yazılacak, SMTP şifresi şifrelenerek saklanacak.
 */

type TabId = "sirket" | "moduller" | "mesai" | "hatirlatma" | "eposta" | "depolama" | "guvenlik" | "gecmis";

/** Eski adresler (?sekme=subeler …) yeni bölüme gider; profil artık Hesabım'da */
const ALIAS: Record<string, { tab: TabId; section?: string }> = {
  subeler: { tab: "sirket", section: "subeler" },
  raporlar: { tab: "hatirlatma", section: "raporlar" },
};

/** people: şubelerin kişileri (şube kimliğiyle) */
type Props = {
  files: FileItem[];
  projects: Project[];
  now: string;
  people: User[];
  payday?: Payday;
  handbookStale?: StaleMonths;
};

export function SettingsView({ files, projects, now, people, payday, handbookStale }: Props) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { viewer, users, modules } = useShell();
  const modulesOn = MODULE_IDS.filter((id) => modules[id]).length;
  const isOwner = viewer.role === "OWNER";

  const company = useSettings((s) => s.company);
  const work = useSettings((s) => s.work);
  const reminder = useSettings((s) => s.reminder);
  const smtp = useSettings((s) => s.smtp);
  const storage = useSettings((s) => s.storage);
  const branches = useSettings((s) => s.branches);
  const idleMin = useSettings((s) => s.security.idleMin);
  const { used } = useStorageUse(files);
  const pct = Math.min(100, (used / (Math.max(storage.quotaGb, 1) * GB)) * 100);
  const pctText = `%${pct.toFixed(pct < 1 ? 1 : 0)}`;

  const hours = `${work.start}–${work.end}`;
  /** Tepedeki iki şube bilgisi: ilk iki şube; fazlası varsa ikincinin altında "+N şube" */
  const branchFact = (i: number) => {
    const b = branches[i];
    if (!b)
      return {
        icon: Building2,
        label: "Şube",
        value: "Şube ekle",
        sub: "Her şubenin kendi müdürü ve saatleri",
        onClick: () => go("sirket", "subeler"),
      };
    const n = people.filter((u) => u.branchId === b.id).length;
    const more = i === 1 && branches.length > 2 ? ` · +${branches.length - 2} şube` : "";
    return {
      icon: Building2,
      label: b.name,
      value: b.line || `${b.icon} Şube`,
      sub: `${n} kişi${b.hours ? ` · ${b.hours.start}–${b.hours.end}` : ""}${more}`,
      onClick: () => go("sirket", "subeler"),
    };
  };

  const TABS: { id: TabId; label: string; icon: typeof Building2; sub: string; owner?: boolean }[] = [
    { id: "sirket", label: "Şirket ve şubeler", icon: Building2, sub: `${company.name || "—"} · ${branches.length} şube` },
    {
      id: "moduller",
      label: "Modüller",
      icon: Blocks,
      sub: modulesOn === MODULE_IDS.length ? "Hepsi açık" : `${modulesOn}/${MODULE_IDS.length} açık`,
      owner: true,
    },
    {
      id: "mesai",
      label: "Çalışma saatleri",
      icon: Clock,
      sub: `${hours} · ${dayRange(work.days)}${Object.values(work.exceptions ?? {}).some(Boolean) ? " · özel günler" : ""}`,
    },
    {
      id: "hatirlatma",
      label: "Hatırlatma ve raporlar",
      icon: BellRing,
      sub: reminder.on ? `Her gün ${reminder.time}` : "Hatırlatma kapalı",
    },
    { id: "eposta", label: "E-posta", icon: Mail, sub: smtp.host || "Sunucu yok" },
    { id: "depolama", label: "Depolama", icon: HardDrive, sub: `${pctText} dolu` },
    {
      id: "guvenlik",
      label: "Güvenlik",
      icon: LockKeyhole,
      sub: idleMin ? `${idleLabel(idleMin)} boşta kalınca kilit` : "Kilit kapalı",
      owner: true,
    },
    { id: "gecmis", label: "İşlem geçmişi", icon: History, sub: "Kim neyi değiştirdi", owner: true },
  ];
  const tabs = TABS.filter((t) => !t.owner || isOwner);

  const raw = params.get("sekme") ?? "";
  const alias = ALIAS[raw];
  const fromUrl = alias?.tab ?? raw;
  const jumpTo = alias?.section ?? params.get("bolum");
  const tab: TabId = tabs.some((t) => t.id === fromUrl) ? (fromUrl as TabId) : "sirket";

  // Profil ayarları Hesabım'a taşındı
  useEffect(() => {
    if (raw === "profil") router.replace("/hesabim");
  }, [raw, router]);

  // Mobil şeritte seçili bölüm görünür olsun
  useEffect(() => {
    document
      .querySelector("[data-tab-strip] [aria-selected=true]")
      ?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [tab]);

  // Eski bağlantı ya da ?bolum= ile gelindiyse ilgili karta kaydır
  useEffect(() => {
    if (!jumpTo) return;
    const t = setTimeout(
      () => document.getElementById(`set-sec-${jumpTo}`)?.scrollIntoView({ behavior: "smooth", block: "start" }),
      300,
    );
    return () => clearTimeout(t);
  }, [jumpTo, tab]);

  const go = (id: TabId, section?: string) => {
    const q = new URLSearchParams();
    if (id !== "sirket") q.set("sekme", id);
    if (section) q.set("bolum", section);
    const qs = q.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    // Bölüme geçince kartlar görünsün
    if (!section)
      setTimeout(() => document.getElementById("set-panels")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  };

  const pickLogo = () => {
    go("sirket", "bilgiler");
    setTimeout(() => document.getElementById(LOGO_INPUT_ID)?.click(), 450);
  };

  return (
    <div className="space-y-5 pb-8 lg:space-y-6">
      <OrbitHero
        topLeft={<SavedInk />}
        topRight={
          <span className="hidden text-xs text-muted-foreground sm:inline">Değişiklikler kendiliğinden kaydedilir</span>
        }
        center={
          <button
            type="button"
            onClick={pickLogo}
            aria-label="Şirket logosunu değiştir"
            className="group relative grid size-36 place-items-center rounded-full bg-card shadow-[0_24px_48px_-20px_rgb(var(--shadow-color)/0.5)] ring-4 ring-card outline-none focus-visible:ring-primary sm:size-40"
          >
            <span className="grid size-full place-items-center overflow-hidden rounded-full">
              {company.logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={company.logo} alt="" className="size-[72%] object-contain" />
              ) : (
                <span className="transition-transform duration-500 group-hover:rotate-[-8deg]">
                  <GunceMark size={76} />
                </span>
              )}
            </span>
            <span className="absolute right-1.5 bottom-1.5 grid size-9 place-items-center rounded-full bg-primary text-primary-foreground shadow-[0_6px_16px_-6px_var(--primary)] ring-4 ring-card transition-transform group-hover:scale-110">
              <Pencil className="size-4" />
            </span>
          </button>
        }
        // Ekip, şirketin etrafında döner
        orbit={users.slice(0, 8).map((u) => (
          <Avatar key={u.id} name={u.name} size="sm" className="shadow-soft ring-2 ring-card" />
        ))}
        title={
          <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            {company.name || "Şirket adı"}
          </h1>
        }
        subtitle={<p className="text-sm text-muted-foreground">{company.slogan || "Slogan yok"}</p>}
        left={[
          branchFact(0),
          { icon: Clock, label: "Mesai", value: hours, sub: `${dayRange(work.days)} · öğle ${work.lunchMin || 0} dk`, onClick: () => go("mesai") },
          {
            icon: BellRing,
            label: "Rapor hatırlatması",
            value: reminder.on ? reminder.time : "Kapalı",
            sub: reminder.on ? dayPhrase(reminder.days) : "Kimse dürtülmüyor",
            onClick: () => go("hatirlatma"),
          },
        ]}
        right={[
          branchFact(1),
          {
            icon: HardDrive,
            label: "Depolama",
            value: `${pctText} dolu`,
            sub: `${formatBytes(used)} / ${storage.quotaGb} GB`,
            accent: pct >= 85,
            onClick: () => go("depolama"),
          },
          { icon: Mail, label: "Giden posta", value: smtp.host || "Sunucu yok", sub: `port ${smtp.port || "—"}`, onClick: () => go("eposta") },
        ]}
      />

      {/* Mobil: yatay bölüm şeridi */}
      <div className="sticky top-[4.5rem] z-20 -mx-3 bg-background/90 px-3 py-2 backdrop-blur-md sm:-mx-4 sm:px-4 lg:hidden">
        <div role="tablist" aria-label="Ayar bölümleri" data-tab-strip className="flex scrollbar-none gap-1.5 overflow-x-auto">
          {tabs.map((t) => {
            const on = t.id === tab;
            return (
              <button
                key={t.id}
                role="tab"
                aria-selected={on}
                onClick={() => go(t.id)}
                className={cn(
                  "relative flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors",
                  on ? "text-primary-foreground" : "text-muted-foreground ring-1 ring-border ring-inset",
                )}
              >
                {on && (
                  <motion.span
                    layoutId="set-tab-m"
                    className="absolute inset-0 rounded-full bg-primary"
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

      <div id="set-panels" className="grid scroll-mt-24 items-start gap-5 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-6">
        {/* Masaüstü: kenar menüsüyle aynı dilde liste; her satırda şu anki değer */}
        <Card className="sticky top-24 hidden p-2 lg:block">
          <nav role="tablist" aria-orientation="vertical" aria-label="Ayar bölümleri" className="space-y-0.5">
            {tabs.map((t) => {
              const on = t.id === tab;
              return (
                <button
                  key={t.id}
                  role="tab"
                  aria-selected={on}
                  onClick={() => go(t.id)}
                  className={cn(
                    "group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors",
                    on ? "text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                  )}
                >
                  {on && (
                    <motion.span
                      layoutId="set-tab"
                      className="absolute inset-0 rounded-xl bg-muted"
                      transition={{ type: "spring", stiffness: 420, damping: 36 }}
                    >
                      <span className="absolute top-1/2 -left-2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-primary" />
                    </motion.span>
                  )}
                  <t.icon className={cn("relative size-[18px] shrink-0", on && "text-primary")} />
                  <span className="relative min-w-0">
                    <span className="block truncate text-sm font-medium">{t.label}</span>
                    <span className="block truncate text-xs text-muted-foreground tabular-nums">{t.sub}</span>
                  </span>
                </button>
              );
            })}
          </nav>
        </Card>

        <div className="min-w-0">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={tab}
              role="tabpanel"
              aria-label={tabs.find((t) => t.id === tab)?.label}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
            >
              {tab === "sirket" && <CompanyTab people={people} />}
              {tab === "moduller" && isOwner && <ModulesTab />}
              {tab === "mesai" && <WorkTab payday={payday} now={now} handbookStale={handbookStale} />}
              {tab === "hatirlatma" && <NotifyTab />}
              {tab === "eposta" && <EmailTab />}
              {tab === "depolama" && <StorageTab files={files} projects={projects} now={now} />}
              {tab === "guvenlik" && isOwner && <SecurityTab />}
              {tab === "gecmis" && isOwner && (
                <Card className="p-5">
                  <h2 className="mb-4 flex items-center gap-2 font-display text-[1.05rem] font-semibold tracking-tight">
                    <History className="size-4 text-muted-foreground" />
                    İşlem geçmişi
                  </h2>
                  <AuditLog now={now} />
                </Card>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
