"use client";

import { ChevronLeft, ChevronRight, Lock, Plus, Search, X } from "lucide-react";
import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Segmented } from "@/components/ui/form-bits";
import { Sheet } from "@/components/ui/sheet";
import { useIsDesktop } from "@/hooks/use-media";
import { useNow } from "@/hooks/use-now";
import type { CalendarData } from "@/server/repo";
import { useModule } from "@/components/shell/shell-context";
import { useDesk } from "@/features/desk/store";
import { useWorkspace } from "@/stores/workspace";
import { saveEvent } from "../actions";
import { addDays, addDaysYmd, dativeOf, isYmd, longDay, MONTHS, parseYmd, startOfWeek, ymd } from "../dates";
import { buildItems, deskItems, itemsOn, matches } from "../layers";
import { nextPayday } from "../payday";
import { holidayLookup } from "../holidays";
import { useCalView, useLayers, type CalView } from "../prefs";
import { NOTE_COLORS, type CalEvent, type CalItem, type LayerId } from "../types";
import { Agenda } from "./agenda";
import { ItemRow, LayerChips } from "./bits";
import { DayCard, DayDetail, type DayOpen } from "./day-card";
import { CalendarFeedButton } from "./feed-sheet";
import { MiniMonth } from "./mini-month";
import { TimeGrid } from "./time-grid";
import { TodayPanel } from "./today-panel";
import { WallMonth } from "./wall-month";

const VIEW_OPTIONS: { value: CalView; label: string }[] = [
  { value: "ay", label: "Ay" },
  { value: "hafta", label: "Hafta" },
  { value: "gun", label: "Gün" },
  { value: "ajanda", label: "Ajanda" },
];

/**
 * Takvim: kişisel + şirket. Masaüstünde duvar takvimi (solda kocaman bugün, sağda koparılan ay yaprağı),
 * mobilde küçük ay + seçili günün listesi. Veri sunucuda süzülmüş gelir (başkasının kişisel notu hiç gelmez).
 */
export function CalendarView({ data, initialDay }: { data: CalendarData; initialDay?: string }) {
  const router = useRouter();
  const toast = useWorkspace((s) => s.toast);
  const desktop = useIsDesktop();
  const nowIso = useNow(data.now, 60_000);
  const now = useMemo(() => new Date(nowIso), [nowIso]);
  const today = ymd(now);

  // Sunucudan gelen kayıtlar; kaydet/sil anında yerelde de güncellenir (sonra sayfa tazelenir)
  const [base, setBase] = useState(data.events);
  const [events, setEvents] = useState(data.events);
  if (base !== data.events) {
    setBase(data.events);
    setEvents(data.events);
  }

  const start = initialDay && isYmd(initialDay) ? initialDay : ymd(new Date(data.now));
  const [selected, setSelected] = useState(start);
  const [cursor, setCursor] = useState(() => ({ y: parseYmd(start).getFullYear(), m: parseYmd(start).getMonth() }));
  const [dir, setDir] = useState(1);
  const [open, setOpen] = useState<DayOpen | null>(initialDay && isYmd(initialDay) ? { day: initialDay } : null);
  const [justAdded, setJustAdded] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [view, setView] = useCalView();
  const { isOn, toggle } = useLayers();

  // Masam bağlantısı: tarihli işlerin "Masam" katmanında (bakış modunda kişinin masası gösterilmez)
  const deskOn = useModule("masam") && !data.viewOnly;
  const todos = useDesk((s) => s.todos);
  const deskReady = useDesk((s) => s.ready);
  // İzinler modülü kapalıysa "Kim yok" katmanı da yok
  const awayOn = useModule("izinler");
  const hideLayers: LayerId[] = [...(deskOn ? [] : (["desk"] as const)), ...(awayOn ? [] : (["away"] as const))];

  const ty = new Date(data.now).getFullYear();
  const all = useMemo(
    () => [
      ...buildItems(data, events, `${ty - 1}-01-01`, `${ty + 2}-12-31`),
      ...(deskOn && deskReady ? deskItems(todos) : []),
    ],
    [data, events, ty, deskOn, deskReady, todos],
  );
  const visible = all.filter((i) => isOn(i.layer) && matches(i, q.trim()));

  const monthKey = `${cursor.y}-${String(cursor.m + 1).padStart(2, "0")}`;
  const counts = useMemo(() => {
    const c: Partial<Record<LayerId, number>> = {};
    for (const i of all)
      if (i.day.startsWith(monthKey) || (i.day < monthKey && i.endDay >= monthKey)) c[i.layer] = (c[i.layer] ?? 0) + 1;
    return c;
  }, [all, monthKey]);
  const busyMonths = new Set(
    visible
      .filter((i) => i.layer === "personal" || i.layer === "company" || i.layer === "meetings")
      .map((i) => i.day.slice(0, 7)),
  );

  const todays = itemsOn(visible, today).filter((i) => i.layer !== "holidays" && i.layer !== "payday");
  const pinned = visible
    .filter((i) => i.layer === "personal" && i.day > today && i.day <= addDaysYmd(today, 30))
    .sort((a, b) => a.day.localeCompare(b.day));
  const payday = isOn("payday") ? nextPayday(data.payday, today, holidayLookup(data.holidays)) : null;

  /* ─── Gezinme ─── */
  const goMonth = (delta: number) => {
    setDir(delta);
    setCursor((c) => {
      const d = new Date(c.y, c.m + delta, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  };
  const jump = (y: number, m: number) => {
    setDir(y * 12 + m >= cursor.y * 12 + cursor.m ? 1 : -1);
    setCursor({ y, m });
  };
  const goToday = () => {
    jump(now.getFullYear(), now.getMonth());
    setSelected(today);
  };
  const select = (day: string) => {
    setSelected(day);
    const d = parseYmd(day);
    if (d.getMonth() !== cursor.m || d.getFullYear() !== cursor.y) jump(d.getFullYear(), d.getMonth());
  };
  const step = (delta: number) => {
    const n = view === "hafta" ? 7 : view === "gun" ? 1 : 7;
    select(addDaysYmd(selected, delta * n));
  };

  /* ─── Açma ─── */
  const openItem = (i: CalItem, rect?: DOMRect) => {
    if (i.auto && i.href) return router.push(i.href);
    setSelected(i.day);
    setOpen({ day: i.day, rect, focus: i });
  };
  const openDay = (day: string, rect?: DOMRect) => {
    setSelected(day);
    setOpen({ day, rect });
  };
  const close = () => setOpen(null);

  const onSaved = (e: CalEvent) => {
    setEvents((list) => {
      const i = list.findIndex((x) => x.id === e.id);
      if (i < 0) return [...list, e];
      const next = [...list];
      next[i] = e;
      return next;
    });
    if (!events.some((x) => x.id === e.id)) setJustAdded(e.id);
    router.refresh();
  };
  const onDeleted = (id: string) => {
    setEvents((list) => list.filter((x) => x.id !== id));
    router.refresh();
  };

  const quickAdd = async (title: string) => {
    const color = NOTE_COLORS[events.filter((e) => e.audience === "SELF").length % NOTE_COLORS.length];
    const r = await saveEvent({ kind: "NOTE", audience: "SELF", title, start: selected, allDay: true, color }).catch(
      () => null,
    );
    if (!r?.ok) {
      toast(r?.error ?? "Bağlantı koptu, tekrar dene", "info");
      return false;
    }
    onSaved(r.event);
    const d = parseYmd(selected);
    toast(selected === today ? "Bugüne iğnelendi 📌" : `${dativeOf(d.getDate())} iğnelendi 📌`, "success");
    // İğnelenen gün görünmüyorsa o aya geç
    if (d.getMonth() !== cursor.m || d.getFullYear() !== cursor.y) jump(d.getFullYear(), d.getMonth());
    return true;
  };

  const openItems = open ? itemsOn(all, open.day) : [];
  const searching = q.trim().length > 0;
  const weekStart = startOfWeek(parseYmd(selected));
  const weekDays = Array.from({ length: 7 }, (_, i) => ymd(addDays(weekStart, i)));

  /* ─── Üst kısım ─── */
  const header = (
    <motion.header
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col gap-3 pt-2 lg:flex-row lg:items-end lg:justify-between lg:pt-0"
    >
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[2rem] leading-tight font-semibold tracking-tight lg:text-[2.75rem]">
            Takvim
          </h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
            <Lock className="size-3.5" /> Notların yalnızca sana; şirketin günleri herkese.
          </p>
        </div>
        {!desktop && !data.viewOnly && (
          <button
            type="button"
            aria-label="Yeni kayıt"
            onClick={() => setOpen({ day: selected, create: true })}
            className="shadow-soft grid size-11 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground"
          >
            <Plus className="size-5" />
          </button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative flex h-10 min-w-0 flex-1 items-center lg:w-60 lg:flex-none">
          <Search className="pointer-events-none absolute left-3.5 size-4 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Takvimde ara…"
            aria-label="Takvimde ara"
            className="h-10 w-full rounded-full border border-border bg-card pr-9 pl-10 text-sm transition-shadow outline-none focus:ring-2 focus:ring-ring/40"
          />
          {q && (
            <button
              type="button"
              aria-label="Aramayı temizle"
              onClick={() => setQ("")}
              className="absolute right-2 grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-muted"
            >
              <X className="size-4" />
            </button>
          )}
        </label>
        {desktop && <Segmented value={view} onChange={setView} options={VIEW_OPTIONS} className="w-[19rem]" />}
        <CalendarFeedButton disabled={data.viewOnly} />
      </div>
    </motion.header>
  );

  const results = (
    <div className="shadow-soft rounded-[1.4rem] border border-paper-edge bg-paper px-6 py-5 text-paper-ink">
      <p className="mb-3 text-sm text-muted-foreground">“{q.trim()}” için sonuçlar</p>
      <Agenda
        from={addDaysYmd(today, -365)}
        days={365 * 2}
        items={visible.filter((i) => i.layer !== "payday" || matches(i, q))}
        today={today}
        onOpen={(i, r) => openItem(i, r)}
        empty={<p className="py-10 text-center text-sm text-muted-foreground">Eşleşen kayıt yok.</p>}
      />
    </div>
  );

  /* ─── Mobil ─── */
  if (!desktop) {
    const dayList = itemsOn(visible, selected);
    return (
      <div className="space-y-4">
        {header}
        <LayerChips isOn={isOn} toggle={toggle} hide={hideLayers} />
        <TodayPanel
          compact
          today={today}
          target={selected}
          todays={todays}
          pinned={pinned}
          payday={payday}
          onOpen={openItem}
          onQuickAdd={quickAdd}
          readOnly={data.viewOnly}
        />
        {searching ? (
          results
        ) : (
          <>
            <MiniMonth
              year={cursor.y}
              month={cursor.m}
              items={visible}
              today={today}
              selected={selected}
              onSelect={setSelected}
              onMonth={goMonth}
              onToday={goToday}
              dir={dir}
            />
            <section>
              <div className="mb-1.5 flex items-baseline justify-between gap-2 px-1">
                <h2 className="font-display text-lg font-semibold">
                  {selected === today ? "Bugün" : longDay(selected)}
                </h2>
                {!data.viewOnly && (
                  <button
                    type="button"
                    onClick={() => setOpen({ day: selected, create: true })}
                    className="text-sm font-medium text-primary"
                  >
                    + Ekle
                  </button>
                )}
              </div>
              {dayList.length ? (
                <div className="-mx-1 space-y-0.5">
                  {dayList.map((i) => (
                    <ItemRow key={i.id} item={i} onOpen={openItem} />
                  ))}
                </div>
              ) : (
                <p className="px-1 py-3 text-sm text-muted-foreground">
                  Boş bir gün. Unutmamak istediğin bir şey var mı?
                </p>
              )}
            </section>
            <section>
              <h2 className="mb-1.5 px-1 font-display text-lg font-semibold">Yaklaşanlar</h2>
              <Agenda
                from={addDaysYmd(selected, 1)}
                days={21}
                items={visible.filter((i) => i.layer !== "holidays" || i.day <= addDaysYmd(selected, 21))}
                today={today}
                onOpen={openItem}
                className="px-1"
              />
            </section>
          </>
        )}
        <Sheet open={!!open} onClose={close} title={open ? longDay(open.day) : undefined}>
          {open && (
            <div className="px-5 pb-6">
              <DayDetail
                key={`${open.day}:${open.focus?.id ?? ""}:${open.create ? 1 : 0}`}
                data={data}
                open={open}
                items={itemsOn(all, open.day)}
                onSaved={onSaved}
                onDeleted={onDeleted}
                onClose={close}
              />
            </div>
          )}
        </Sheet>
      </div>
    );
  }

  /* ─── Masaüstü ─── */
  const rangeLabel = (() => {
    if (view === "gun") return longDay(selected);
    const a = parseYmd(weekDays[0]);
    const b = parseYmd(weekDays[6]);
    if (a.getMonth() === b.getMonth())
      return `${a.getDate()} – ${b.getDate()} ${MONTHS[a.getMonth()]} ${a.getFullYear()}`;
    if (a.getFullYear() === b.getFullYear())
      return `${a.getDate()} ${MONTHS[a.getMonth()]} – ${b.getDate()} ${MONTHS[b.getMonth()]} ${b.getFullYear()}`;
    return `${a.getDate()} ${MONTHS[a.getMonth()]} ${a.getFullYear()} – ${b.getDate()} ${MONTHS[b.getMonth()]} ${b.getFullYear()}`;
  })();

  const toolbar = (
    <div className="mb-3 flex items-center gap-1">
      <h2 className="mr-auto font-display text-2xl font-semibold tracking-tight">
        {view === "ajanda" ? `${longDay(selected)} ve sonrası` : rangeLabel}
      </h2>
      {!weekDays.includes(today) || view === "gun" || view === "ajanda"
        ? selected !== today && (
            <button
              type="button"
              onClick={goToday}
              className="h-9 rounded-full px-3.5 text-sm font-medium text-primary transition-colors hover:bg-primary/10"
            >
              Bugün
            </button>
          )
        : null}
      <button
        type="button"
        aria-label="Geri"
        onClick={() => step(-1)}
        className="grid size-9 place-items-center rounded-full transition-colors hover:bg-muted"
      >
        <ChevronLeft className="size-5" />
      </button>
      <button
        type="button"
        aria-label="İleri"
        onClick={() => step(1)}
        className="grid size-9 place-items-center rounded-full transition-colors hover:bg-muted"
      >
        <ChevronRight className="size-5" />
      </button>
    </div>
  );

  return (
    <div className="space-y-4 lg:space-y-5">
      {header}
      <LayerChips isOn={isOn} toggle={toggle} hide={hideLayers} counts={counts} />
      <div className="grid items-start gap-6 lg:grid-cols-[18.5rem_minmax(0,1fr)] xl:grid-cols-[20rem_minmax(0,1fr)]">
        <div className="lg:sticky lg:top-4">
          <TodayPanel
            today={today}
            target={selected}
            todays={todays}
            pinned={pinned}
            payday={payday}
            onOpen={openItem}
            onQuickAdd={quickAdd}
            readOnly={data.viewOnly}
          />
        </div>
        <div className="min-w-0">
          {searching ? (
            results
          ) : view === "ay" ? (
            <WallMonth
              year={cursor.y}
              month={cursor.m}
              items={visible}
              today={today}
              selected={selected}
              justAdded={justAdded}
              busyMonths={busyMonths}
              onPickDay={openDay}
              onAdd={(day, rect) => {
                setSelected(day);
                setOpen({ day, rect, create: true });
              }}
              onOpenItem={openItem}
              onMonth={goMonth}
              onJump={jump}
              onToday={goToday}
            />
          ) : view === "ajanda" ? (
            <>
              {toolbar}
              <div className="shadow-soft rounded-[1.4rem] border border-paper-edge bg-paper px-6 py-5 text-paper-ink">
                <Agenda from={selected} items={visible} today={today} onOpen={openItem} />
              </div>
            </>
          ) : (
            <>
              {toolbar}
              <TimeGrid
                days={view === "gun" ? [selected] : weekDays}
                items={visible}
                today={today}
                now={now}
                onOpenItem={openItem}
                onSlot={(day, time, rect) => {
                  if (data.viewOnly) return;
                  setSelected(day);
                  setOpen({ day, rect, create: true, time });
                }}
              />
            </>
          )}
        </div>
      </div>
      <DayCard data={data} open={open} items={openItems} onClose={close} onSaved={onSaved} onDeleted={onDeleted} />
    </div>
  );
}
