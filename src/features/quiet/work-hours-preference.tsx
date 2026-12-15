"use client";

import { AnimatePresence, motion } from "motion/react";
import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { useViewOnly } from "@/components/shell/view-as";
import { TimeSelect } from "@/components/ui/time-select";
import { Row, WeekLetters, useAutosave } from "@/features/settings/components/parts";
import { useWorkspace } from "@/stores/workspace";
import { getMyWorkHours, saveMyWorkHours } from "./actions";
import { DEFAULT_HOURS, atTime, shift, toMin, validHours, type WorkHours } from "./hours";

/*
 * Hesabım › Tercihler › "Mesai saatlerim" — Sessiz saatlerin kişiye ait ucu.
 * Bu saatler dışında yazan biri "sabah iletilsin mi?" diye sorulur; hemen gönderse bile bildirim sabahı bekler.
 * Kayıt sunucuda (Server Action); bakış modunda değiştirilmez. Diğer tercih satırları gibi kendiliğinden kaydeder.
 */

/** WeekLetters Pazartesi'den sayar (0 = Pazartesi); WorkHours ise Date.getDay (0 = Pazar) */
const toLetters = (days: number[]) => days.map((d) => (d + 6) % 7).sort((a, b) => a - b);
const fromLetters = (idx: number[]) => idx.map((i) => (i + 1) % 7).sort((a, b) => a - b);

const ok = (h: WorkHours) => validHours(h) && toMin(h.end) - toMin(h.start) >= 30;

export function WorkHoursPreference() {
  const [stored, setStored] = useState<WorkHours | null>(null);
  const viewOnly = useViewOnly();
  const toast = useWorkspace((s) => s.toast);

  useEffect(() => {
    let live = true;
    void getMyWorkHours().then((h) => live && setStored(h ?? DEFAULT_HOURS));
    return () => {
      live = false;
    };
  }, []);

  const { value, set } = useAutosave<WorkHours>(
    stored ?? DEFAULT_HOURS,
    (h) => {
      void saveMyWorkHours(h).then((r) => {
        if (r.ok) setStored(r.hours);
        else toast(r.error, "info");
      });
    },
    { valid: ok },
  );
  const change = (patch: Partial<WorkHours>) => {
    if (!stored || viewOnly.guard()) return;
    set(patch);
  };

  const bad = stored && !ok(value);
  return (
    <Row
      label="Mesai saatlerim"
      hint="Bu saatler dışında sana yazan, mesajını sabaha bırakabilir. Hemen gelse bile bildirimi seni uyandırmaz."
      align="start"
    >
      <div className={stored ? "space-y-3" : "pointer-events-none space-y-3 opacity-50"} aria-busy={!stored}>
        <div className="flex flex-wrap items-center gap-2">
          <TimeSelect label="Mesai başlangıcı" value={value.start} onChange={(start) => change({ start })} min="05:00" max="14:00" className="w-28" />
          <span className="text-sm text-muted-foreground">–</span>
          <TimeSelect label="Mesai bitişi" value={value.end} onChange={(end) => change({ end })} min="09:00" max="23:30" from={value.start} className="w-28" />
        </div>
        <WeekLetters value={toLetters(value.days)} onChange={(idx) => change({ days: fromLetters(idx) })} />
        {bad ? (
          <p className="text-xs text-destructive">
            {!value.days.length ? "En az bir gün seç." : "Mesai en az yarım saat sürmeli, bitişten önce başlamalı."}
          </p>
        ) : (
          stored && <NowLine hours={value} />
        )}
      </div>
    </Row>
  );
}

/** Küçük tatlı an: şu an mesaide mi, değilse ne zaman başlıyor */
function NowLine({ hours }: { hours: WorkHours }) {
  // Yalnız tarayıcıda çizilir (saatler yüklendikten sonra); dakikada bir tazelenir
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);
  const sh = shift(hours, now);
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.p
        key={sh.on ? "on" : "off"}
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -4 }}
        transition={{ duration: 0.2 }}
        className="flex items-center gap-1.5 text-xs text-muted-foreground"
      >
        {sh.on ? (
          <>
            <Sun className="size-3.5 text-[var(--sunset-2)]" />
            Şu an mesaidesin · {atTime(hours.end)}n sonra yazılanlar sabahı bekler.
          </>
        ) : (
          <>
            <Moon className="size-3.5 fill-current text-[var(--sunset-2)] dark:text-[var(--moon)]" strokeWidth={0} />
            Şu an mesai dışındasın · mesaj geldiğinde rahatsız edilmezsin. Mesain {sh.nextLabel} başlar.
          </>
        )}
      </motion.p>
    </AnimatePresence>
  );
}
