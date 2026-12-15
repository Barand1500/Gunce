"use client";

import { Bell, Lock, Trash2, Users } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { PeoplePicker, Segmented } from "@/components/ui/form-bits";
import { Switch } from "@/components/ui/switch";
import { TimeSelect } from "@/components/ui/time-select";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/stores/workspace";
import type { CalendarData } from "@/server/repo";
import { deleteEvent, saveEvent } from "../actions";
import { addDaysYmd, hhmm, isYmd, joinIso, longDay, ymd } from "../dates";
import { dayOfIso } from "../layers";
import { EVENT_COLORS, NOTE_COLORS, type Audience, type CalColor, type CalEvent, type CalKind } from "../types";

type Remind = "none" | "at" | "15m" | "1h" | "1d" | "morning" | "eve" | "keep";

export type Draft = {
  id?: string;
  kind: CalKind;
  audience: Audience;
  branchId?: string;
  peopleIds: string[];
  title: string;
  note: string;
  day: string;
  endDay: string;
  allDay: boolean;
  start: string;
  end: string;
  color: CalColor;
  remind: Remind;
  /** Düzenlenen kaydın özel hatırlatma anı (hazır seçeneklere uymuyorsa korunur) */
  keepRemindAt?: string;
};

const plus = (t: string, min: number) => {
  const [h, m] = t.split(":").map(Number);
  const x = Math.min(23 * 60 + 45, h * 60 + m + min);
  return `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`;
};

/** Yeni taslak: seçili gün, (varsa) saat */
export function newDraft(day: string, opts: { time?: string; kind?: CalKind } = {}): Draft {
  const kind = opts.kind ?? "NOTE";
  return {
    kind,
    audience: "SELF",
    peopleIds: [],
    title: "",
    note: "",
    day,
    endDay: day,
    allDay: !opts.time,
    start: opts.time ?? "09:00",
    end: plus(opts.time ?? "09:00", 60),
    color: kind === "NOTE" ? "sticky-1" : "chart-1",
    remind: "none",
  };
}

export function draftOf(e: CalEvent): Draft {
  const day = dayOfIso(e.start);
  const start = e.allDay ? "09:00" : hhmm(new Date(e.start));
  const end = !e.allDay && e.end ? hhmm(new Date(e.end)) : plus(start, 60);
  const d: Draft = {
    id: e.id,
    kind: e.kind,
    audience: e.audience,
    branchId: e.branchId,
    peopleIds: e.peopleIds ?? [],
    title: e.title,
    note: e.note ?? "",
    day,
    endDay: e.end ? dayOfIso(e.end) : day,
    allDay: e.allDay,
    start,
    end,
    color: e.color,
    remind: "none",
  };
  if (e.remindAt) {
    const match = (["at", "15m", "1h", "1d", "morning", "eve"] as Remind[]).find(
      (r) => remindIso({ ...d, remind: r }) === new Date(e.remindAt!).toISOString(),
    );
    d.remind = match ?? "keep";
    if (!match) d.keepRemindAt = e.remindAt;
  }
  return d;
}

function remindIso(d: Draft): string | null {
  if (d.remind === "none") return null;
  if (d.remind === "keep") return d.keepRemindAt ?? null;
  if (d.allDay) {
    if (d.remind === "morning") return joinIso(d.day, "09:00");
    if (d.remind === "eve") return joinIso(addDaysYmd(d.day, -1), "09:00");
    return null;
  }
  const at = new Date(joinIso(d.day, d.start)).getTime();
  const back = { at: 0, "15m": 15, "1h": 60, "1d": 1440 }[d.remind as "at" | "15m" | "1h" | "1d"];
  return back === undefined ? null : new Date(at - back * 60_000).toISOString();
}

function toInput(d: Draft) {
  return {
    id: d.id,
    kind: d.kind,
    audience: d.audience,
    branchId: d.audience === "BRANCH" ? d.branchId : undefined,
    peopleIds: d.audience === "PEOPLE" ? d.peopleIds : undefined,
    title: d.title.trim(),
    note: d.note.trim() || undefined,
    start: d.allDay ? d.day : joinIso(d.day, d.start),
    end: d.allDay
      ? d.endDay > d.day
        ? d.endDay
        : undefined
      : joinIso(d.day, d.end > d.start ? d.end : plus(d.start, 30)),
    allDay: d.allDay,
    color: d.color,
    remindAt: remindIso(d),
  };
}

const REMIND_TIMED: { value: Remind; label: string }[] = [
  { value: "none", label: "Yok" },
  { value: "at", label: "Vaktinde" },
  { value: "15m", label: "15 dk önce" },
  { value: "1h", label: "1 sa önce" },
  { value: "1d", label: "1 gün önce" },
];
const REMIND_DAY: { value: Remind; label: string }[] = [
  { value: "none", label: "Yok" },
  { value: "morning", label: "O sabah 09:00" },
  { value: "eve", label: "Bir gün önce" },
];

/**
 * Kayıt düzenleyici: yapışkan not kâğıdının kendisi başlık alanıdır; altında renk, saat, hatırlatma
 * ve (patron/müdür için) kimin takvimine düşeceği.
 */
export function Editor({
  data,
  initial,
  onDone,
  onCancel,
}: {
  data: CalendarData;
  initial: Draft;
  onDone: (r: { saved?: CalEvent; deleted?: string }) => void;
  onCancel?: () => void;
}) {
  const toast = useWorkspace((s) => s.toast);
  const [d, setD] = useState<Draft>(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = (patch: Partial<Draft>) => {
    setErr(null);
    setD((x) => ({ ...x, ...patch }));
  };

  const me = data.viewer;
  const lead = me.role === "OWNER" || me.role === "MANAGER";
  const editing = !!d.id;
  const personal = d.audience === "SELF";
  const colors = d.kind === "NOTE" ? NOTE_COLORS : EVENT_COLORS;
  const myBranch = data.branches.find((b) => b.id === me.branchId);

  const kinds: { value: CalKind; label: string }[] = [
    { value: "NOTE", label: "Not" },
    { value: "EVENT", label: "Etkinlik" },
    ...(lead && !personal ? [{ value: "MEETING" as CalKind, label: "Toplantı" }] : []),
  ];
  const audiences: { value: Audience; label: React.ReactNode }[] = [
    {
      value: "SELF",
      label: (
        <>
          <Lock className="size-3.5" /> Yalnızca ben
        </>
      ),
    },
    ...(me.role === "OWNER" ? [{ value: "ALL" as Audience, label: "Herkes" }] : []),
    { value: "BRANCH", label: me.role === "OWNER" ? "Şube" : (myBranch?.name ?? "Şubem") },
    { value: "PEOPLE", label: "Kişiler" },
  ];
  const pickable = data.people.filter((p) => p.id !== me.id && (me.role === "OWNER" || p.branchId === me.branchId));
  const reach =
    d.audience === "ALL"
      ? data.people.length - 1
      : d.audience === "BRANCH"
        ? data.people.filter((p) => p.branchId === (d.branchId ?? me.branchId) && p.id !== me.id).length
        : d.audience === "PEOPLE"
          ? d.peopleIds.length
          : 0;

  const setKind = (kind: CalKind) => {
    const toNote = kind === "NOTE";
    const color = toNote
      ? (NOTE_COLORS as readonly string[]).includes(d.color)
        ? d.color
        : "sticky-1"
      : (EVENT_COLORS as readonly string[]).includes(d.color)
        ? d.color
        : kind === "MEETING"
          ? "chart-3"
          : "chart-1";
    set({ kind, color: color as CalColor, ...(kind === "MEETING" && d.allDay ? { allDay: false } : {}) });
  };
  const setAudience = (audience: Audience) => {
    const patch: Partial<Draft> = { audience };
    if (audience !== "SELF" && d.kind === "NOTE") Object.assign(patch, { kind: "EVENT", color: "chart-1" });
    if (audience === "SELF" && d.kind === "MEETING") patch.kind = "EVENT";
    if (audience === "BRANCH" && !d.branchId)
      patch.branchId = me.role === "OWNER" ? (data.branches[0]?.id ?? me.branchId) : me.branchId;
    set(patch);
  };

  const save = async () => {
    if (!d.title.trim()) return setErr("Bir başlık yaz");
    if (d.audience === "PEOPLE" && !d.peopleIds.length) return setErr("En az bir kişi seç");
    setBusy(true);
    const r = await saveEvent(toInput(d)).catch(() => ({ ok: false as const, error: "Bağlantı koptu, tekrar dene" }));
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    toast(
      personal
        ? editing
          ? "Not güncellendi"
          : "Takvime iğnelendi 📌"
        : editing
          ? "Takvim güncellendi"
          : `${reach} kişinin takvimine eklendi`,
      "success",
    );
    onDone({ saved: r.event });
  };

  const remove = async () => {
    if (!d.id) return;
    setBusy(true);
    const r = await deleteEvent(d.id).catch(() => ({ ok: false as const, error: "Bağlantı koptu" }));
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    toast(personal ? "Not kaldırıldı" : "Takvimden kaldırıldı", "info");
    onDone({ deleted: d.id });
  };

  const paperBg = d.kind === "NOTE" ? `var(--${d.color})` : `color-mix(in srgb, var(--${d.color}) 14%, var(--paper))`;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
      className="space-y-4"
    >
      {/* Kâğıt: başlık + not */}
      <div
        className="relative rounded-[6px] px-4 pt-5 pb-3 text-[var(--sticky-ink)] shadow-[0_1px_2px_rgb(0_0_0/0.08),0_12px_24px_-12px_rgb(0_0_0/0.3)] transition-colors dark:text-[var(--paper-ink)]"
        style={{ background: paperBg, rotate: d.kind === "NOTE" ? "-0.6deg" : "0deg" }}
      >
        {d.kind === "NOTE" ? (
          <span
            aria-hidden
            className="absolute -top-1.5 left-1/2 size-3.5 -translate-x-1/2 rounded-full bg-[var(--pin)] shadow-[0_2px_3px_rgb(0_0_0/0.3)]"
          />
        ) : (
          <span
            aria-hidden
            className="absolute inset-y-3 left-0 w-1 rounded-full"
            style={{ background: `var(--${d.color})` }}
          />
        )}
        <input
          autoFocus
          value={d.title}
          onChange={(e) => set({ title: e.target.value })}
          maxLength={160}
          placeholder={
            d.kind === "NOTE" ? "Unutmamak için yaz…" : d.kind === "MEETING" ? "Toplantının adı" : "Etkinliğin adı"
          }
          aria-label="Başlık"
          className="w-full bg-transparent font-display text-xl font-semibold tracking-tight outline-none placeholder:text-current placeholder:opacity-40"
        />
        <textarea
          value={d.note}
          onChange={(e) => set({ note: e.target.value })}
          rows={2}
          maxLength={4000}
          placeholder="Ayrıntı (isteğe bağlı)"
          aria-label="Not"
          className="mt-1 w-full resize-none bg-transparent text-sm leading-relaxed outline-none placeholder:text-current placeholder:opacity-40"
        />
        <div className="mt-1 flex items-center gap-1.5">
          {colors.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Renk ${c}`}
              aria-pressed={d.color === c}
              onClick={() => set({ color: c })}
              className={cn(
                "size-5 rounded-full border border-black/10 transition-transform dark:border-white/15",
                d.color === c
                  ? "scale-110 outline-2 outline-offset-2 outline-[var(--sticky-ink)]/45 dark:outline-[var(--paper-ink)]/50"
                  : "hover:scale-110",
              )}
              style={{ background: `var(--${c})` }}
            />
          ))}
        </div>
      </div>

      {lead && (
        <Field label="Kimin takviminde">
          <Segmented value={d.audience} onChange={setAudience} options={audiences} />
          {d.audience === "BRANCH" && me.role === "OWNER" && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {data.branches.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => set({ branchId: b.id })}
                  aria-pressed={d.branchId === b.id}
                  className={cn(
                    "h-8 rounded-full border px-3 text-sm transition-colors",
                    d.branchId === b.id
                      ? "border-primary bg-primary/10 font-medium text-primary"
                      : "border-border text-muted-foreground hover:text-foreground",
                  )}
                >
                  {b.name}
                </button>
              ))}
            </div>
          )}
          {d.audience === "PEOPLE" && (
            <div className="mt-2 max-h-56 overflow-y-auto">
              <PeoplePicker
                people={pickable}
                value={d.peopleIds}
                onChange={(peopleIds) => set({ peopleIds })}
                multiple
              />
            </div>
          )}
        </Field>
      )}

      {!personal && (
        <Field label="Tür">
          <Segmented value={d.kind} onChange={setKind} options={kinds} />
        </Field>
      )}

      <Field label="Ne zaman">
        <div className="flex flex-wrap items-center gap-2">
          <DatePicker
            value={d.day}
            onChange={(v) => v && set({ day: v, endDay: d.endDay < v ? v : d.endDay })}
            clearable={false}
            className="w-auto min-w-40 flex-1"
          />
          {!d.allDay ? (
            <>
              <TimeSelect
                value={d.start}
                onChange={(start) => set({ start, end: d.end > start ? d.end : plus(start, 60) })}
                step={15}
                label="Başlangıç"
                className="w-28"
              />
              <span className="text-muted-foreground">–</span>
              <TimeSelect
                value={d.end}
                onChange={(end) => set({ end })}
                step={15}
                min={plus(d.start, 15)}
                from={d.start}
                label="Bitiş"
                className="w-28"
              />
            </>
          ) : (
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              bitiş
              <DatePicker
                value={d.endDay}
                min={d.day}
                onChange={(v) => set({ endDay: v && v >= d.day ? v : d.day })}
                clearable={false}
                className="w-auto min-w-36"
              />
            </label>
          )}
        </div>
        <div className="mt-2.5 flex w-fit items-center gap-2.5 text-sm">
          <Switch
            checked={d.allDay}
            onChange={(allDay) => set({ allDay, remind: "none", endDay: d.day })}
            label="Tüm gün"
          />
          <button type="button" onClick={() => set({ allDay: !d.allDay, remind: "none", endDay: d.day })}>
            Tüm gün
          </button>
        </div>
      </Field>

      <Field
        label={
          <span className="flex items-center gap-1.5">
            <Bell className="size-3.5" /> Hatırlat
          </span>
        }
      >
        <div className="flex flex-wrap gap-1.5">
          {[
            ...(d.allDay ? REMIND_DAY : REMIND_TIMED),
            ...(d.keepRemindAt ? [{ value: "keep" as Remind, label: shortWhen(d.keepRemindAt) }] : []),
          ].map((o) => (
            <button
              key={o.value}
              type="button"
              aria-pressed={d.remind === o.value}
              onClick={() => set({ remind: o.value })}
              className={cn(
                "h-8 rounded-full border px-3 text-[13px] transition-colors",
                d.remind === o.value
                  ? "border-primary bg-primary/10 font-medium text-primary"
                  : "border-border text-muted-foreground hover:text-foreground",
              )}
            >
              {o.label}
            </button>
          ))}
        </div>
      </Field>

      <p className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
        {personal ? (
          <>
            <Lock className="size-3.5" /> Yalnızca sen görürsün — patron dahil.
          </>
        ) : (
          <>
            <Users className="size-3.5" /> {reach} kişinin takvimine düşer, hepsine bildirim gider.
          </>
        )}
      </p>

      {err && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {err}
        </p>
      )}

      <div className="flex items-center gap-2 pt-1">
        {editing && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={remove}
            disabled={busy}
            className="text-destructive hover:text-destructive"
          >
            <Trash2 className="size-4" /> Sil
          </Button>
        )}
        <span className="flex-1" />
        {onCancel && (
          <Button type="button" variant="ghost" size="sm" onClick={onCancel} disabled={busy}>
            Vazgeç
          </Button>
        )}
        <Button type="submit" size="sm" disabled={busy}>
          {busy ? "Kaydediliyor…" : editing ? "Kaydet" : personal ? "İğnele" : "Takvime ekle"}
        </Button>
      </div>
    </form>
  );
}

function Field({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 text-[13px] font-medium text-muted-foreground">{label}</div>
      {children}
    </div>
  );
}

function shortWhen(iso: string) {
  const day = ymd(new Date(iso));
  return `${isYmd(day) ? longDay(day).split(" ").slice(0, 2).join(" ") : ""} ${hhmm(new Date(iso))}`;
}
