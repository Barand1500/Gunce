"use client";

import { AnimatePresence, motion } from "motion/react";
import { Switch } from "@/components/ui/switch";
import { TimeSelect } from "@/components/ui/time-select";
import { cn } from "@/lib/utils";
import { useSettings, type AutoReports, type Reminder } from "@/stores/settings";
import { DayRuler, Row, Section, WeekLetters, dayPhrase, useAutosave } from "./parts";

/** Hatırlatma ve raporlar */
export function NotifyTab() {
  return (
    <>
      <ReminderSection />
      <ReportsSection />
    </>
  );
}

function ReminderSection() {
  const reminder = useSettings((s) => s.reminder);
  const work = useSettings((s) => s.work);
  const save = useSettings((s) => s.setReminder);
  const d = useAutosave<Reminder>(reminder, save, { delay: 300 });
  const v = d.value;
  const [hh, mm] = v.time.split(":");
  const channel =
    v.inApp && v.byMail ? "ekranda ve e-postayla" : v.byMail ? "e-postayla" : v.inApp ? "ekranda" : "sessizce";

  return (
    <Section
      id="hatirlatma"
      num="3.1"
      title="Rapor hatırlatması"
      note="Günlük raporunu girmeyenlere nazikçe hatırlatılır."
      aside={
        <span className="flex items-center gap-2.5">
          <span className="font-serif text-muted-foreground italic">{v.on ? "açık" : "kapalı"}</span>
          <Switch checked={v.on} onChange={(on) => d.set({ on })} label="Günlük rapor hatırlatması" />
        </span>
      }
    >
      <motion.div animate={{ opacity: v.on ? 1 : 0.35 }} className={cn(!v.on && "pointer-events-none")}>
        {/* Büyük saat + cümle */}
        <div className="flex flex-col gap-x-10 gap-y-4 pb-2 lg:flex-row lg:items-end">
          <p className="font-serif text-[5.5rem] leading-[0.85] tracking-tight tabular-nums sm:text-[7rem]">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={hh}
                initial={{ y: -16, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 16, opacity: 0 }}
                className="inline-block"
              >
                {hh}
              </motion.span>
            </AnimatePresence>
            <span className="text-primary">:</span>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={mm}
                initial={{ y: -16, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 16, opacity: 0 }}
                className="inline-block"
              >
                {mm}
              </motion.span>
            </AnimatePresence>
          </p>
          <p className="max-w-md pb-2 font-serif text-xl leading-snug text-muted-foreground italic">
            Ekip <span className="text-foreground not-italic">{dayPhrase(v.days)}</span> bu saatte{" "}
            <span className="text-foreground not-italic">{channel}</span> hatırlatılır.
          </p>
        </div>

        <DayRuler work={work} marker={v.time} markerLabel={`hatırlatma ${v.time}`} />

        <div className="mt-6">
          <Row label="Saat" hint="Mesai bitiminden biraz önce iyi olur">
            <TimeSelect
              label="Hatırlatma saati"
              value={v.time}
              onChange={(time) => d.set({ time })}
              step={15}
              className="w-32"
            />
          </Row>
          <Row label="Günler">
            <WeekLetters value={v.days} onChange={(days) => d.set({ days })} />
          </Row>
          <Row label="Uygulama içinde" hint="Günce açıkken küçük bir pencere çıkar">
            <Switch checked={v.inApp} onChange={(inApp) => d.set({ inApp })} label="Uygulama içi bildirim" />
          </Row>
          <Row label="E-postayla da" hint="E-posta sekmesindeki sunucu kullanılır">
            <Switch checked={v.byMail} onChange={(byMail) => d.set({ byMail })} label="E-posta ile gönder" />
          </Row>
        </div>
      </motion.div>
    </Section>
  );
}

function ReportsSection() {
  const reports = useSettings((s) => s.reports);
  const save = useSettings((s) => s.setReports);
  const d = useAutosave<AutoReports>(reports, save, { delay: 0 });

  const items = [
    {
      key: "daily" as const,
      title: "Günlük özet",
      when: "her akşam 19:00",
      text: "Günün raporları, kapanan görevler, kim neyle uğraştı.",
    },
    {
      key: "weekly" as const,
      title: "Haftalık özet",
      when: "cuma 18:00",
      text: "Haftanın raporları, biten işler ve öne çıkanlar.",
    },
  ];

  return (
    <Section id="raporlar" num="3.2" title="Otomatik raporlar" note="Patrona e-postayla giden özetler.">
      {items.map((it) => (
        <Row key={it.key} label={it.title} hint={it.when}>
          <div className="flex w-full items-center justify-between gap-6">
            <p className="font-serif text-[1.02rem] text-muted-foreground italic">{it.text}</p>
            <Switch checked={d.value[it.key]} onChange={(on) => d.set({ [it.key]: on })} label={it.title} />
          </div>
        </Row>
      ))}
    </Section>
  );
}
