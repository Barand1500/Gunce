"use client";

import { AnimatePresence, motion } from "motion/react";
import { BellRing, FileText } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { TimeSelect } from "@/components/ui/time-select";
import { cn } from "@/lib/utils";
import { useSettings, type AutoReports, type Reminder } from "@/stores/settings";
import { DayRuler, Panel, Row, ToggleRow, WeekLetters, dayPhrase, useAutosave } from "./parts";

/** Hatırlatma ve raporlar */
export function NotifyTab() {
  return (
    <div className="space-y-5">
      <ReminderPanel />
      <ReportsPanel />
    </div>
  );
}

function ReminderPanel() {
  const reminder = useSettings((s) => s.reminder);
  const work = useSettings((s) => s.work);
  const save = useSettings((s) => s.setReminder);
  const d = useAutosave<Reminder>(reminder, save, { delay: 300 });
  const v = d.value;
  const [hh, mm] = v.time.split(":");
  const channel =
    v.inApp && v.byMail ? "ekranda ve e-postayla" : v.byMail ? "e-postayla" : v.inApp ? "ekranda" : "sessizce";

  return (
    <Panel
      id="hatirlatma"
      icon={BellRing}
      title="Rapor hatırlatması"
      note="Günlük raporunu girmeyenlere nazikçe hatırlatılır."
      action={<Switch checked={v.on} onChange={(on) => d.set({ on })} label="Günlük rapor hatırlatması" />}
    >
      <motion.div animate={{ opacity: v.on ? 1 : 0.4 }} className={cn(!v.on && "pointer-events-none")}>
        {/* Büyük saat + cümle */}
        <div className="flex flex-col gap-x-8 gap-y-2 pt-2 sm:flex-row sm:items-end">
          <p className="font-display text-6xl leading-none font-semibold tracking-tight tabular-nums sm:text-7xl">
            <Digit v={hh} />
            <span className="text-primary">:</span>
            <Digit v={mm} />
          </p>
          <p className="max-w-sm pb-1 text-sm text-muted-foreground">
            Ekip <span className="font-medium text-foreground">{dayPhrase(v.days)}</span> bu saatte{" "}
            <span className="font-medium text-foreground">{channel}</span> hatırlatılır.
          </p>
        </div>

        <div className="pt-3 pb-2">
          <DayRuler work={work} marker={v.time} markerLabel={`hatırlatma ${v.time}`} />
        </div>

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
        <ToggleRow label="Uygulama içinde" hint="Günce açıkken küçük bir pencere çıkar">
          <Switch checked={v.inApp} onChange={(inApp) => d.set({ inApp })} label="Uygulama içi bildirim" />
        </ToggleRow>
        <ToggleRow label="E-postayla da" hint="E-posta bölümündeki sunucu kullanılır">
          <Switch checked={v.byMail} onChange={(byMail) => d.set({ byMail })} label="E-posta ile gönder" />
        </ToggleRow>
      </motion.div>
    </Panel>
  );
}

function Digit({ v }: { v: string }) {
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.span
        key={v}
        initial={{ y: -14, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 14, opacity: 0 }}
        className="inline-block"
      >
        {v}
      </motion.span>
    </AnimatePresence>
  );
}

function ReportsPanel() {
  const reports = useSettings((s) => s.reports);
  const save = useSettings((s) => s.setReports);
  const d = useAutosave<AutoReports>(reports, save, { delay: 0 });

  const items = [
    {
      key: "daily" as const,
      title: "Günlük özet",
      when: "Her akşam 19:00",
      text: "Günün raporları, kapanan görevler, kim neyle uğraştı.",
    },
    {
      key: "weekly" as const,
      title: "Haftalık özet",
      when: "Cuma 18:00",
      text: "Haftanın raporları, biten işler ve öne çıkanlar.",
    },
  ];

  return (
    <Panel id="raporlar" icon={FileText} title="Otomatik raporlar" note="Patrona e-postayla giden özetler.">
      {items.map((it) => (
        <ToggleRow key={it.key} label={`${it.title} · ${it.when}`} hint={it.text}>
          <Switch checked={d.value[it.key]} onChange={(on) => d.set({ [it.key]: on })} label={it.title} />
        </ToggleRow>
      ))}
    </Panel>
  );
}
