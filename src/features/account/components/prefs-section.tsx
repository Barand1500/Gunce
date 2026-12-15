"use client";

import { Monitor, Moon, SlidersHorizontal, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Segmented } from "@/components/ui/form-bits";
import { Switch } from "@/components/ui/switch";
import { Chips, Panel, Row, ToggleRow, useSaveInk } from "@/features/settings/components/parts";
import { cn } from "@/lib/utils";
import { useSettings } from "@/stores/settings";
import { DEFAULT_PREFS, useAccount, type Prefs } from "../store";

const noop = () => () => {};
const FOCUS_KEY = "gunce-focus-last";
const FOCUS_STEPS = [25, 45, 60, 90];

/** Tercihler: yalnızca bu kişiyi etkiler */
export function PrefsPanel({ userId }: { userId: string }) {
  const prefs = useAccount((s) => s.prefs[userId]) ?? DEFAULT_PREFS;
  const setPrefs = useAccount((s) => s.setPrefs);
  const reminder = useSettings((s) => s.reminder);
  const mark = useSaveInk((s) => s.mark);
  const set = (patch: Partial<Prefs>) => {
    setPrefs(userId, { ...prefs, ...patch });
    mark();
  };

  return (
    <Panel id="tercihler" icon={SlidersHorizontal} title="Tercihler" note="Yalnızca seni etkiler.">
      <Row label="Görünüm">
        <ThemeChoice onPick={mark} />
      </Row>

      <Row label="Odak süresi" hint="Odak düğmesi bu süreyle açılır.">
        <FocusChoice onPick={mark} />
      </Row>

      <ToggleRow label="Bildirim sesleri" hint="Yeni mesajda kısa bir “tık”.">
        <Switch checked={prefs.sound} onChange={(v) => set({ sound: v })} label="Bildirim sesleri" />
      </ToggleRow>

      <ToggleRow
        label="Rapor hatırlatması"
        hint={
          reminder.on
            ? `Raporu yazmadıysan ${reminder.time}'da Güni seni dürter.`
            : "Patron hatırlatmaları şimdilik kapattı."
        }
      >
        <Switch
          checked={prefs.nudge && reminder.on}
          onChange={(v) => set({ nudge: v })}
          label="Rapor hatırlatması"
          className={cn(!reminder.on && "pointer-events-none opacity-40")}
        />
      </ToggleRow>

      <ToggleRow label="Haftalık özet" hint="Cuma akşamı e-postana kısa bir özet.">
        <Switch checked={prefs.weekly} onChange={(v) => set({ weekly: v })} label="Haftalık özet e-postası" />
      </ToggleRow>
    </Panel>
  );
}

function ThemeChoice({ onPick }: { onPick: () => void }) {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  return (
    <Segmented
      value={mounted ? (theme ?? "system") : "system"}
      onChange={(v) => {
        setTheme(v);
        onPick();
      }}
      className="w-full max-w-sm"
      options={[
        { value: "light", label: (<><Sun className="size-3.5" /> Gündüz</>) },
        { value: "dark", label: (<><Moon className="size-3.5" /> Gece</>) },
        { value: "system", label: (<><Monitor className="size-3.5" /> Cihaz</>) },
      ]}
    />
  );
}

function FocusChoice({ onPick }: { onPick: () => void }) {
  const [v, setV] = useState<number | null>(null);
  useEffect(() => {
    const raw = localStorage.getItem(FOCUS_KEY);
    const n = Number(raw);
    // Son seçim yalnızca tarayıcıda okunabilir
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setV(FOCUS_STEPS.includes(n) ? n : raw ? null : 25);
  }, []);
  return (
    <Chips
      label="Odak süresi"
      value={v}
      onChange={(n) => {
        setV(n);
        localStorage.setItem(FOCUS_KEY, String(n));
        onPick();
      }}
      options={FOCUS_STEPS.map((n) => ({ value: n, label: `${n} dk` }))}
    />
  );
}
