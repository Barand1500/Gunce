"use client";

import { AnimatePresence, motion } from "motion/react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { useShell } from "@/components/shell/shell-context";
import { AuditLog } from "@/features/audit/components/audit-log";
import { cn } from "@/lib/utils";
import type { FileItem, Project } from "@/server/types";
import { CompanyTab } from "./company-tab";
import { EmailTab } from "./email-tab";
import { NotifyTab } from "./notify-tab";
import { SavedInk } from "./parts";
import { ProfileSection } from "./profile-section";
import { StorageTab } from "./storage-tab";

/*
 * Ayarlar — bir belge gibi: solda numaralı içindekiler, sağda akan sayfa.
 * Değişiklikler kendiliğinden kaydedilir (src/stores/settings.ts).
 * TODO(Aşama 7): `Setting` tablosuna yazılacak, SMTP şifresi şifrelenerek saklanacak.
 */

const TABS = [
  { id: "profil", label: "Profil", intro: "Ekibin seni nasıl gördüğü." },
  { id: "sirket", label: "Şirket", intro: "Antet, mesai ve şubeler — Günce'nin çatısı." },
  { id: "hatirlatma", label: "Hatırlatma ve raporlar", short: "Hatırlatma", intro: "Kim, ne zaman, nasıl dürtülür." },
  { id: "eposta", label: "E-posta", intro: "Günce'nin postaları hangi kapıdan çıkar." },
  { id: "depolama", label: "Depolama", intro: "Ne kadar yer var, ne kadarı dolu." },
  { id: "gecmis", label: "İşlem geçmişi", short: "Geçmiş", intro: "Kim, neyi, ne zaman değiştirdi.", owner: true },
] as const;
type TabId = (typeof TABS)[number]["id"];

/** Eski sekme adresleri (?sekme=mesai …) yeni sekme + bölüme gider */
const ALIAS: Record<string, { tab: TabId; section?: string }> = {
  mesai: { tab: "sirket", section: "mesai" },
  subeler: { tab: "sirket", section: "subeler" },
  raporlar: { tab: "hatirlatma", section: "raporlar" },
};

type Props = { files: FileItem[]; projects: Project[]; now: string };

export function SettingsView({ files, projects, now }: Props) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const raw = params.get("sekme") ?? "";
  const alias = ALIAS[raw];
  const fromUrl = alias?.tab ?? raw;
  const jumpTo = alias?.section ?? params.get("bolum");
  // İşlem geçmişi yalnızca patrona görünür
  const isOwner = useShell().viewer.role === "OWNER";
  const tabs = TABS.filter((t) => !("owner" in t) || isOwner);
  const tab: TabId = tabs.some((t) => t.id === fromUrl) ? (fromUrl as TabId) : "profil";
  const index = tabs.findIndex((t) => t.id === tab);
  const current = tabs[index];
  const num = (i: number) => String(i + 1).padStart(2, "0");

  // Mobil şeritte seçili sekme görünür olsun
  useEffect(() => {
    document
      .querySelector("[data-tab-strip] [aria-selected=true]")
      ?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [tab]);

  // Eski bağlantı ya da ?bolum= ile gelindiyse ilgili bölüme kaydır
  useEffect(() => {
    if (!jumpTo) return;
    const t = setTimeout(
      () => document.getElementById(`set-sec-${jumpTo}`)?.scrollIntoView({ behavior: "smooth", block: "start" }),
      300,
    );
    return () => clearTimeout(t);
  }, [jumpTo, tab]);

  const go = (id: TabId) => router.replace(id === "profil" ? pathname : `${pathname}?sekme=${id}`, { scroll: false });

  return (
    <div className="pb-16">
      {/* Mobil: numaralı kelimeler, yatay */}
      <div className="sticky top-[4.5rem] z-20 -mx-3 mb-6 border-b border-border bg-background/90 px-3 backdrop-blur-md sm:-mx-4 sm:px-4 lg:hidden">
        <div
          role="tablist"
          aria-label="Ayar bölümleri"
          data-tab-strip
          className="flex scrollbar-none gap-6 overflow-x-auto"
        >
          {tabs.map((t, i) => {
            const on = t.id === tab;
            return (
              <button
                key={t.id}
                role="tab"
                aria-selected={on}
                onClick={() => go(t.id)}
                className={cn(
                  "relative flex shrink-0 items-baseline gap-1.5 py-3 font-serif text-lg transition-colors",
                  on ? "text-foreground" : "text-muted-foreground",
                )}
              >
                <span className="font-mono text-[10px]">{num(i)}</span>
                {"short" in t ? t.short : t.label}
                {on && (
                  <motion.span
                    layoutId="set-ink-m"
                    className="absolute inset-x-0 -bottom-px h-[2px] bg-foreground"
                    transition={{ type: "spring", stiffness: 420, damping: 36 }}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-10 lg:grid-cols-[210px_minmax(0,1fr)] xl:grid-cols-[250px_minmax(0,1fr)] xl:gap-16 2xl:gap-24">
        {/* Masaüstü: içindekiler — kutusuz, numaralı */}
        <nav className="hidden lg:block" aria-label="Ayar bölümleri">
          <div className="sticky top-28 pt-3">
            <p className="mb-5 font-mono text-[11px] tracking-[0.2em] text-muted-foreground uppercase">İçindekiler</p>
            <ol role="tablist" aria-orientation="vertical" className="relative space-y-1 border-l border-border">
              {tabs.map((t, i) => {
                const on = t.id === tab;
                return (
                  <li key={t.id} className="relative">
                    {on && (
                      <motion.span
                        layoutId="set-ink"
                        className="absolute top-0 bottom-0 -left-px w-[2px] bg-foreground"
                        transition={{ type: "spring", stiffness: 380, damping: 34 }}
                      />
                    )}
                    <button
                      role="tab"
                      aria-selected={on}
                      onClick={() => go(t.id)}
                      className={cn(
                        "group flex w-full items-baseline gap-3 py-2 pl-5 text-left transition-colors",
                        on ? "text-foreground" : "text-muted-foreground/80 hover:text-foreground",
                      )}
                    >
                      <span className={cn("font-mono text-[11px] transition-colors", on && "text-primary")}>
                        {num(i)}
                      </span>
                      <motion.span
                        animate={{ fontSize: on ? "1.6rem" : "1.2rem" }}
                        transition={{ type: "spring", stiffness: 300, damping: 30 }}
                        className={cn("font-serif leading-tight", !on && "group-hover:italic")}
                      >
                        {t.label}
                      </motion.span>
                    </button>
                  </li>
                );
              })}
            </ol>
            <p className="mt-8 max-w-[14rem] font-serif text-sm leading-relaxed text-muted-foreground italic">
              Değişiklikler kendiliğinden kaydedilir. Kaydet düğmesi aramana gerek yok.
            </p>
          </div>
        </nav>

        {/* Sayfa */}
        <article className="min-w-0">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={tab}
              role="tabpanel"
              aria-label={current.label}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
            >
              <header className="mb-10 border-b border-border pb-8">
                <div className="flex items-baseline justify-between gap-4">
                  <p className="font-mono text-[11px] tracking-[0.2em] text-muted-foreground uppercase">
                    {num(index)} — Ayarlar
                  </p>
                  <SavedInk />
                </div>
                <h2 className="mt-3 font-serif text-5xl leading-none tracking-tight sm:text-6xl xl:text-7xl">
                  {current.label}
                </h2>
                <p className="mt-4 font-serif text-xl text-muted-foreground italic">{current.intro}</p>
              </header>

              {tab === "profil" && <ProfileSection />}
              {tab === "sirket" && <CompanyTab />}
              {tab === "hatirlatma" && <NotifyTab />}
              {tab === "eposta" && <EmailTab />}
              {tab === "depolama" && <StorageTab files={files} projects={projects} now={now} />}
              {tab === "gecmis" && isOwner && (
                <div
                  className={cn(
                    // İşlem geçmişi: ince çizgi ve noktalarla dikey zaman çizgisi
                    "[&_[data-audit-log]_ol]:ml-4 [&_[data-audit-log]_ol]:space-y-0 [&_[data-audit-log]_ol]:border-l [&_[data-audit-log]_ol]:border-border",
                    "[&_[data-audit-row]]:-ml-4 [&_[data-audit-row]]:rounded-none [&_[data-audit-row]]:py-3 [&_[data-audit-row]]:hover:bg-transparent",
                    "[&_[data-audit-log]_.border-dashed]:rounded-none [&_[data-audit-log]_.border-dashed]:border-x-0 [&_[data-audit-log]_.border-dashed]:border-solid [&_[data-audit-log]_.border-dashed>span]:hidden",
                    "[&_[data-audit-log]_h3]:font-serif [&_[data-audit-log]_h3]:text-xl [&_[data-audit-log]_h3]:font-normal [&_[data-audit-log]_h3]:tracking-normal [&_[data-audit-log]_h3]:normal-case [&_[data-audit-log]_h3]:italic",
                  )}
                >
                  <AuditLog now={now} />
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </article>
      </div>
    </div>
  );
}
