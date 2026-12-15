"use client";

import { AnimatePresence, motion } from "motion/react";
import { BellRing, PenLine, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useFocused } from "@/features/focus/components";
import { useTourBusy } from "@/features/tour/store";
import { firstName } from "@/lib/format";
import { TIME_ZONE } from "@/lib/utils";
import { useSettings, type Reminder } from "@/stores/settings";
import { useWorkspace } from "@/stores/workspace";
import { ease } from "@/theme/motion";
import { useShell } from "./shell-context";

const KEY = "gunce-reminder-seen";
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Türkiye saatine göre şu an hatırlatma vakti mi? (gün Pzt=0 … Paz=6, saat "HH:MM") */
function isDue(r: Reminder, at = new Date()) {
  if (!r.on || !r.inApp) return false;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(at);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const day = WEEKDAYS.indexOf(get("weekday"));
  return r.days.includes(day) && `${get("hour")}:${get("minute")}` >= r.time;
}

/**
 * Kişiye özel hatırlatma kartı — günde bir kez, Ayarlar › Bildirimler'deki saatte belirir.
 * Sayfa açıkken saat gelirse de çıkar (dakikada bir bakılır).
 *  • Patron / müdür: bugün rapor girmeyenleri gösterir, tek tıkla hatırlatma gönderir.
 *  • Çalışan: kendi raporunu henüz girmediyse "Şimdi yaz" der.
 */
export function ReminderModal() {
  const { viewer, missingToday, viewerReportedToday } = useShell();
  const toast = useWorkspace((s) => s.toast);
  const openComposer = useWorkspace((s) => s.setComposer);
  const reminder = useSettings((s) => s.reminder);
  const [open, setOpen] = useState(false);
  // Saat kontrolü yalnızca tarayıcıda (hidrasyon uyumu); sonra dakikada bir
  const [due, setDue] = useState(false);
  useEffect(() => {
    const check = () => setDue(isDue(reminder));
    const first = setTimeout(check, 0);
    const id = setInterval(check, 30_000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [reminder]);
  const isLead = viewer.role !== "EMPLOYEE";
  // Odak modundayken hatırlatma beklesin; odak bitince belirir
  const focused = useFocused();
  // İlk rehber açıkken (ya da açılmak üzereyken) de bekler; rehber bitince belirir
  const touring = useTourBusy();
  const relevant = due && (isLead ? missingToday.length > 0 : !viewerReportedToday) && !focused && !touring;

  useEffect(() => {
    if (!relevant) return;
    try {
      // Günde bir kez (tüm sekmelerde): kapatılınca o günün tarihi saklanır
      if (localStorage.getItem(KEY) === new Date().toDateString()) return;
    } catch {}
    const t = setTimeout(() => setOpen(true), 1800);
    return () => clearTimeout(t);
  }, [relevant]);

  const close = () => {
    setOpen(false);
    try {
      localStorage.setItem(KEY, new Date().toDateString());
    } catch {}
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-label="Hatırlatma"
          initial={{ opacity: 0, y: 40, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 30, scale: 0.97 }}
          transition={{ type: "spring", stiffness: 320, damping: 28 }}
          className="fixed inset-x-3 bottom-28 z-50 overflow-hidden rounded-3xl border border-border bg-popover shadow-[0_30px_80px_-20px_rgb(var(--shadow-color)/0.45)] lg:inset-x-auto lg:right-6 lg:bottom-6 lg:w-[400px]"
        >
          {/* Üst ışık şeridi */}
          <div
            className="h-1 w-full"
            style={{ background: "linear-gradient(90deg, var(--sunset-4), var(--sunset-2), var(--sunset-3))" }}
          />
          <div className="p-5">
            <div className="flex items-start gap-3">
              <motion.span
                className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/12 text-primary"
                animate={{ rotate: [0, -14, 12, -8, 6, 0] }}
                transition={{ duration: 0.9, delay: 0.3, ease: ease.out }}
              >
                <BellRing className="size-5" />
              </motion.span>
              <div className="min-w-0 flex-1">
                <p className="font-display text-lg leading-tight font-semibold tracking-tight">
                  {isLead ? `${missingToday.length} kişi bugün rapor girmedi` : "Bugünkü raporun bekleniyor"}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {isLead ? "Tek tıkla hatırlatma gönderebilirsin." : "Bugün neler yaptığını birkaç cümleyle paylaş."}
                </p>
              </div>
              <button
                onClick={close}
                aria-label="Kapat"
                className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>

            {isLead && (
              <div className="mt-4 space-y-1.5">
                {missingToday.map((u, i) => (
                  <motion.div
                    key={u.id}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.25 + i * 0.08, ease: ease.out }}
                    className="flex items-center gap-3 rounded-xl bg-muted/60 px-3 py-2"
                  >
                    <Avatar name={u.name} size="sm" ring="pending" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{u.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{u.title}</p>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}

            <div className="mt-4 flex gap-2">
              <Button variant="ghost" className="flex-1" onClick={close}>
                Sonra
              </Button>
              {isLead ? (
                <Button
                  className="flex-[2]"
                  onClick={() => {
                    toast(`${missingToday.map((u) => firstName(u.name)).join(" ve ")} için hatırlatma gönderildi`);
                    close();
                  }}
                >
                  <BellRing />
                  Hepsine hatırlat
                </Button>
              ) : (
                <Button
                  className="flex-[2]"
                  onClick={() => {
                    close();
                    openComposer(true);
                  }}
                >
                  <PenLine />
                  Şimdi yaz
                </Button>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
