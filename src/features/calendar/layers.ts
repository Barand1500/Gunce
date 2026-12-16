import type { CalendarData } from "@/server/repo";
import { hhmm, isYmd, ymd } from "./dates";
import { HOLIDAYS, holidayLookup } from "./holidays";
import { paydayOf } from "./payday";
import type { CalEvent, CalItem, LayerId } from "./types";

/** Saklanan kaydın gün anahtarı */
export const dayOfIso = (s: string) => (isYmd(s) ? s : ymd(new Date(s)));

export function layerOf(e: CalEvent): LayerId {
  if (e.audience === "SELF") return "personal";
  return e.kind === "MEETING" ? "meetings" : "company";
}

export function eventItem(e: CalEvent, byName?: string): CalItem {
  const day = dayOfIso(e.start);
  return {
    id: e.id,
    layer: layerOf(e),
    title: e.title,
    note: e.note,
    day,
    endDay: e.end ? dayOfIso(e.end) : day,
    time: e.allDay ? undefined : hhmm(new Date(e.start)),
    endTime: !e.allDay && e.end ? hhmm(new Date(e.end)) : undefined,
    color: `var(--${e.color})`,
    event: e,
    by: e.audience === "SELF" ? undefined : byName,
    icon: e.kind === "MEETING" ? "👥" : undefined,
  };
}

/**
 * Takvimdeki her şeyi tek listede toplar: saklanan kayıtlar + kendiliğinden gelenler.
 * `from`–`to` ("YYYY-MM-DD") aralığı maaş günü üretimi için kullanılır.
 */
export function buildItems(data: CalendarData, events: CalEvent[], from: string, to: string): CalItem[] {
  const name = new Map(data.people.map((p) => [p.id, p.name.split(" ")[0]]));
  const items: CalItem[] = events.map((e) => eventItem(e, name.get(e.createdById)));

  for (const t of data.tasks) {
    const day = dayOfIso(t.dueDate);
    items.push({
      id: `task:${t.id}`,
      layer: "tasks",
      title: t.title,
      day,
      endDay: day,
      color: "var(--chart-4)",
      href: "/gorevler",
      icon: t.done ? "✓" : "⚑",
      auto: true,
    });
  }
  for (const m of data.milestones) {
    const day = dayOfIso(m.dueDate);
    items.push({
      id: `ms:${m.projectId}:${m.id}`,
      layer: "tasks",
      title: `${m.projectName} · ${m.title}`,
      day,
      endDay: day,
      color: m.color,
      href: `/projeler/${m.projectId}`,
      icon: m.done ? "✓" : "◆",
      auto: true,
    });
  }
  for (const b of data.meetingsToday) {
    const day = dayOfIso(b.start);
    items.push({
      id: `blk:${b.id}`,
      layer: "meetings",
      title: b.title,
      day,
      endDay: day,
      time: hhmm(new Date(b.start)),
      endTime: hhmm(new Date(b.end)),
      color: "var(--info)",
      href: "/cizelge",
      icon: "👥",
      auto: true,
    });
  }

  // Kim yok: izinli arkadaşlar (yalnızca "izinde"; tür ve not sunucudan hiç gelmez)
  for (const a of data.away ?? []) {
    if (a.end < from || a.start > to) continue;
    const who = a.userId === data.viewer.id ? "Sen" : (name.get(a.userId) ?? "Biri");
    const half = a.part === "AM" ? " · sabah" : a.part === "PM" ? " · öğleden sonra" : "";
    items.push({
      id: `away:${a.id}`,
      layer: "away",
      title: a.pending ? `${who} · izin bekliyor${half}` : `${who} izinde${half}`,
      day: a.start,
      endDay: a.end,
      color: a.pending ? "var(--muted-foreground)" : "var(--chart-5)",
      href: "/izinler",
      icon: a.pending ? "⏳" : "🌴",
      auto: true,
    });
  }

  // Sunucudan gelen tatil listesi (kaynak + elle doğrulanmış); yoksa elle doğrulanmış liste
  const holidays = data.holidays ?? HOLIDAYS;
  const holidayOn = holidayLookup(holidays);

  // Maaş günleri (yalnızca gün; tutar yok)
  const [fy, fm] = from.split("-").map(Number);
  const [ty, tm] = to.split("-").map(Number);
  for (let y = fy, m = fm - 1; y < ty || (y === ty && m <= tm - 1); m === 11 ? ((m = 0), y++) : m++) {
    const day = paydayOf(data.payday, y, m, holidayOn);
    if (day)
      items.push({
        id: `pay:${day}`,
        layer: "payday",
        title: "Maaş günü",
        day,
        endDay: day,
        color: "var(--success)",
        icon: "💸",
        auto: true,
      });
  }

  for (const h of holidays) {
    if (h.day < from || h.day > to) continue;
    items.push({
      id: `hol:${h.day}`,
      layer: "holidays",
      title: `${h.name}${h.half ? " (yarım gün)" : ""}${h.tentative ? " · tahmini" : ""}`,
      note: h.tentative ? "Tarih henüz kesinleşmedi; resmî ilanla değişebilir." : undefined,
      day: h.day,
      endDay: h.day,
      color: "var(--warning)",
      icon: "🎈",
      auto: true,
    });
  }
  return items;
}

/**
 * Masam'daki tarihli, bitmemiş işler takvimde "Masam" katmanında görünür. Masam tarayıcıda, kişiye
 * özel tutulduğu için bu kayıtlar sunucuya hiç gitmez; yalnızca sahibinin ekranında birleşir.
 */
export function deskItems(
  todos: { id: string; title: string; due?: string; time?: string; doneAt?: string }[],
): CalItem[] {
  return todos
    .filter((t) => t.due && !t.doneAt)
    .map((t) => ({
      id: `desk:${t.id}`,
      layer: "desk" as const,
      title: t.title,
      day: t.due!,
      endDay: t.due!,
      time: t.time,
      color: "var(--primary)",
      href: "/masam",
      icon: "☐",
      auto: true,
    }));
}

/** Bir güne düşen kayıtlar (çok günlüler dahil), saatsizler önce */
export function itemsOn(items: CalItem[], day: string): CalItem[] {
  return items
    .filter((i) => i.day <= day && i.endDay >= day)
    .sort(
      (a, b) =>
        order(a) - order(b) || (a.time ?? "").localeCompare(b.time ?? "") || a.title.localeCompare(b.title, "tr"),
    );
}

const ORDER: Record<LayerId, number> = {
  holidays: 0,
  payday: 1,
  company: 2,
  meetings: 3,
  tasks: 4,
  desk: 5,
  personal: 6,
  away: 7,
};
function order(i: CalItem) {
  return (i.time ? 10 : 0) + ORDER[i.layer];
}

export function matches(i: CalItem, q: string) {
  if (!q) return true;
  const s = q.toLocaleLowerCase("tr");
  return (
    i.title.toLocaleLowerCase("tr").includes(s) ||
    !!i.note?.toLocaleLowerCase("tr").includes(s) ||
    !!i.by?.toLocaleLowerCase("tr").includes(s)
  );
}
