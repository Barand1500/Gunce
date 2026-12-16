"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, Copy, RefreshCw, Smartphone } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/stores/workspace";
import { disableMyCalendarFeed, getMyCalendarFeed, renewMyCalendarFeed, type FeedResult } from "../feed-actions";

const HOWTO: { who: string; how: string }[] = [
  { who: "iPhone", how: "“Telefonda aç”a dokun, “Abone ol” de. Ya da Ayarlar › Takvim › Hesaplar › Hesap ekle › Diğer › Takvim aboneliği." },
  { who: "Android", how: "Google Takvim’i bilgisayarda aç: Diğer takvimler › + › URL ile ekle. Telefonda kendiliğinden görünür." },
  { who: "Outlook", how: "Takvim › Takvim ekle › İnternetten abone ol, bağlantıyı yapıştır." },
];

/**
 * "Telefon takvimine ekle": kişiye özel, gizli bir .ics abonelik bağlantısı.
 * Takvim uygulaması saatte bir okur; notlar, şirket günleri, toplantılar, tatiller ve maaş günü gider.
 */
export function CalendarFeedButton({ disabled }: { disabled?: boolean }) {
  const toast = useWorkspace((s) => s.toast);
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState<string | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [sure, setSure] = useState<"renew" | "off" | null>(null);

  const apply = (res: FeedResult) => {
    if (!res.ok) {
      toast(res.error, "info");
      return false;
    }
    setUrl(res.url);
    return true;
  };

  const show = async () => {
    setOpen(true);
    setSure(null);
    if (url === undefined) apply(await getMyCalendarFeed().catch(() => ({ ok: false as const, error: "Bağlantı koptu, tekrar dene" })));
  };

  const run = async (fn: () => Promise<FeedResult>, done?: string) => {
    setBusy(true);
    const ok = apply(await fn().catch(() => ({ ok: false as const, error: "Bağlantı koptu, tekrar dene" })));
    setBusy(false);
    setSure(null);
    setCopied(false);
    if (ok && done) toast(done, "success");
  };

  const copy = async () => {
    if (!url) return;
    await navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <>
      <button
        type="button"
        onClick={show}
        disabled={disabled}
        aria-label="Telefon takvimine ekle"
        title="Telefon takvimine ekle"
        className="grid size-10 shrink-0 place-items-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
      >
        <Smartphone className="size-4" />
      </button>

      <Sheet open={open} onClose={() => setOpen(false)} title="Telefon takvimine ekle">
        <div className="space-y-5 px-5 pb-6">
          <p className="text-sm text-muted-foreground">
            Notların, şirket günleri, toplantıların, resmî tatiller ve maaş günü telefonunun takviminde de görünsün.
            Saatte bir kendiliğinden güncellenir; oradan değiştirilmez.
          </p>

          {url === undefined ? (
            <div className="h-24 animate-pulse rounded-xl bg-muted/60" />
          ) : url === null ? (
            <div className="flex flex-col items-start gap-3">
              <Button onClick={() => run(renewMyCalendarFeed)} disabled={busy}>
                <Smartphone /> Bağlantımı oluştur
              </Button>
              <p className="text-xs text-muted-foreground">Bağlantı yalnızca sana özel; istediğin an kapatabilirsin.</p>
            </div>
          ) : (
            <>
              <div>
                <div className="flex items-center gap-2">
                  <input
                    readOnly
                    value={url}
                    aria-label="Abonelik bağlantısı"
                    onFocus={(e) => e.currentTarget.select()}
                    className="h-11 min-w-0 flex-1 rounded-xl border border-border bg-muted/40 px-3 font-mono text-xs text-muted-foreground outline-none focus:ring-2 focus:ring-ring/40"
                  />
                  <Button variant="outline" onClick={copy} className="w-[7.5rem]">
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.span
                        key={copied ? "ok" : "copy"}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.15 }}
                        className={cn("flex items-center gap-2", copied && "text-success")}
                      >
                        {copied ? <Check /> : <Copy />}
                        {copied ? "Kopyalandı" : "Kopyala"}
                      </motion.span>
                    </AnimatePresence>
                  </Button>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  Bu bağlantıyı bilen takvimini görebilir: kimseyle paylaşma.
                </p>
              </div>

              <a
                href={url.replace(/^https?:/, "webcal:")}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
              >
                <Smartphone className="size-4" /> Telefonda aç
              </a>

              <ul className="space-y-2.5 border-t border-border/70 pt-4 text-sm">
                {HOWTO.map((h) => (
                  <li key={h.who} className="grid grid-cols-[4.5rem_1fr] gap-2">
                    <span className="font-medium">{h.who}</span>
                    <span className="text-muted-foreground">{h.how}</span>
                  </li>
                ))}
              </ul>

              <div className="flex flex-wrap items-center gap-2 border-t border-border/70 pt-4">
                {sure ? (
                  <>
                    <p className="min-w-0 flex-1 text-sm">
                      {sure === "renew"
                        ? "Eski bağlantı çalışmaz olur; telefona yenisini eklemen gerekir."
                        : "Telefondaki Günce takvimi bir sonraki güncellemede boşalır."}
                    </p>
                    <Button variant="ghost" size="sm" onClick={() => setSure(null)}>
                      Vazgeç
                    </Button>
                    <Button
                      size="sm"
                      variant={sure === "off" ? "outline" : "primary"}
                      className={cn(sure === "off" && "border-destructive/40 text-destructive hover:bg-destructive/10")}
                      disabled={busy}
                      onClick={() =>
                        sure === "renew"
                          ? run(renewMyCalendarFeed, "Yeni bağlantı hazır")
                          : run(disableMyCalendarFeed, "Abonelik kapatıldı")
                      }
                    >
                      {sure === "renew" ? "Yenile" : "Kapat"}
                    </Button>
                  </>
                ) : (
                  <>
                    <Button variant="ghost" size="sm" onClick={() => setSure("renew")}>
                      <RefreshCw /> Bağlantıyı yenile
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setSure("off")} className="ml-auto">
                      Aboneliği kapat
                    </Button>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </Sheet>
    </>
  );
}
