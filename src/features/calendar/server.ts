import "server-only";
import { randomUUID } from "node:crypto";
import { isDemo } from "@/server/auth/auth";
import { demo } from "@/server/auth/demo";
import { db, hasDatabase } from "@/server/db";
import type { Role } from "@/server/types";
import { addDays, joinIso, startOfWeek, ymd } from "./dates";
import { DEFAULT_PAYDAY, normalizePayday, type Payday } from "./payday";
import type { Audience, CalColor, CalEvent, CalKind, EventInput } from "./types";

/*
 * Takvim — sunucu tarafı.
 *
 * Veritabanı varsa `calendar_event` tablosu; yoksa (demo modu) bellek (globalThis, sunucu yeniden başlayınca
 * örnek kayıtlara döner). Kim neyi görür burada, SUNUCUDA süzülür; tarayıcıya başkasının kişisel notu hiç gitmez:
 *   SELF   → yalnızca yazan (patron dahil kimse; bakış modunda da gizli)
 *   ALL    → herkes
 *   BRANCH → o şubedekiler + yazan
 *   PEOPLE → seçilen kişiler + yazan
 */

type Actor = { id: string; role: Role; branchId: string; name?: string };
type Person = { id: string; name: string; role: Role; branchId: string };

const g = globalThis as unknown as { __gunceCalendar?: CalEvent[]; __guncePayday?: Payday };

/* ─── Görünürlük ve yetki ───────────────────────────────── */

export function canSee(e: CalEvent, viewer: Actor, opts: { viewOnly?: boolean } = {}): boolean {
  if (e.audience === "SELF") return e.createdById === viewer.id && !opts.viewOnly;
  if (e.createdById === viewer.id) return true;
  if (e.audience === "ALL") return true;
  if (e.audience === "BRANCH") return !!e.branchId && e.branchId === viewer.branchId;
  return !!e.peopleIds?.includes(viewer.id);
}

/** Kim, kimin takvimine ne ekleyebilir. Hata metni ya da null döner. */
export function audienceError(
  actor: Actor,
  input: Pick<EventInput, "audience" | "branchId" | "peopleIds">,
  people: Person[],
): string | null {
  if (input.audience === "SELF") return null;
  if (actor.role === "EMPLOYEE") return "Başkasının takvimine yalnızca patron ve şube müdürü ekleyebilir";
  if (input.audience === "ALL") return actor.role === "OWNER" ? null : "Herkese eklemeyi yalnızca patron yapabilir";
  if (input.audience === "BRANCH") {
    if (!input.branchId) return "Şube seçilmedi";
    if (actor.role === "MANAGER" && input.branchId !== actor.branchId) return "Yalnızca kendi şubene ekleyebilirsin";
    return null;
  }
  const ids = input.peopleIds ?? [];
  if (!ids.length) return "Kimse seçilmedi";
  if (actor.role === "MANAGER") {
    const outside = ids.filter((id) => people.find((p) => p.id === id)?.branchId !== actor.branchId);
    if (outside.length) return "Yalnızca kendi şubendeki kişileri seçebilirsin";
  }
  return null;
}

/** Düzenleme/silme: yazan; şirket kayıtlarında patron da (kişisel notlara kimse dokunamaz) */
export function canEdit(e: CalEvent, actor: Actor): boolean {
  if (e.createdById === actor.id) return true;
  return e.audience !== "SELF" && actor.role === "OWNER";
}

/** Kaydı kimler görür (yazan hariç) — bildirim ve hatırlatma için */
export function recipientsOf(
  e: Pick<CalEvent, "audience" | "branchId" | "peopleIds" | "createdById">,
  people: Person[],
): string[] {
  const ids =
    e.audience === "ALL"
      ? people.map((p) => p.id)
      : e.audience === "BRANCH"
        ? people.filter((p) => p.branchId === e.branchId).map((p) => p.id)
        : e.audience === "PEOPLE"
          ? (e.peopleIds ?? [])
          : [];
  return [...new Set(ids)].filter((id) => id !== e.createdById);
}

/* ─── Kişiler ───────────────────────────────────────────── */

export async function activePeople(): Promise<Person[]> {
  if (isDemo) {
    const d = demo();
    await d.ready;
    return (d.db.user as Record<string, unknown>[])
      .filter((u) => u.isActive !== false)
      .map((u) => ({
        id: String(u.id),
        name: String(u.name),
        role: (u.role as Role) ?? "EMPLOYEE",
        branchId: String(u.branchId ?? ""),
      }));
  }
  const rows = await db().user.findMany({
    where: { isActive: true },
    select: { id: true, name: true, role: true, branchId: true },
  });
  return rows.map((r) => ({ id: r.id, name: r.name, role: r.role as Role, branchId: r.branchId ?? "" }));
}

/* ─── Depo ──────────────────────────────────────────────── */

function seed(): CalEvent[] {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = (n: number) => ymd(addDays(today, n));
  const at = (n: number, time: string) => joinIso(day(n), time);
  const nextMonday = Math.round((addDays(startOfWeek(today), 7).getTime() - today.getTime()) / 86_400_000);
  const stamp = now.toISOString();
  const base = { createdAt: stamp, updatedAt: stamp, remindedFor: [] as string[] };
  const yearEnd = new Date(today.getFullYear(), 11, 31);
  const toYearEnd = Math.max(1, Math.round((yearEnd.getTime() - today.getTime()) / 86_400_000));
  const ev = (e: Omit<CalEvent, "createdAt" | "updatedAt" | "remindedFor">): CalEvent => ({ ...base, ...e });
  return [
    ev({
      id: "cal-yilbasi",
      kind: "EVENT",
      audience: "ALL",
      createdById: "u-owner",
      title: "Yılbaşı kutlaması 🎉",
      note: "Ofiste küçük bir kutlama. Herkes davetli, pasta bizden.",
      start: at(toYearEnd, "17:00"),
      end: at(toYearEnd, "19:00"),
      allDay: false,
      color: "chart-1",
    }),
    ev({
      id: "cal-sayim",
      kind: "EVENT",
      audience: "ALL",
      createdById: "u-owner",
      title: "Yıl sonu sayımı",
      note: "Depo ve demirbaş sayımı. Bu günlerde izin planlamayın.",
      start: day(toYearEnd - 3),
      end: day(toYearEnd - 1),
      allDay: true,
      color: "chart-5",
    }),
    ev({
      id: "cal-kahvalti",
      kind: "EVENT",
      audience: "ALL",
      createdById: "u-owner",
      title: "Şirket kahvaltısı",
      start: at(-10, "09:00"),
      end: at(-10, "10:00"),
      allDay: false,
      color: "chart-2",
    }),
    ev({
      id: "cal-ceyrek",
      kind: "MEETING",
      audience: "BRANCH",
      branchId: "nev",
      createdById: "u-mgr",
      title: "Çeyrek planlama",
      note: "Ocak–Mart hedefleri. Herkes kendi listesini getirsin.",
      start: at(nextMonday, "10:00"),
      end: at(nextMonday, "11:30"),
      allDay: false,
      color: "chart-3",
      remindAt: at(nextMonday, "09:45"),
    }),
    ev({
      id: "cal-sunum",
      kind: "MEETING",
      audience: "PEOPLE",
      peopleIds: ["u-elif", "u-ahmet"],
      createdById: "u-mgr",
      title: "Bayi Portalı müşteri sunumu",
      note: "Sunum dosyası Dosyalar › Bayi Portalı klasöründe.",
      start: at(3, "14:00"),
      end: at(3, "15:00"),
      allDay: false,
      color: "chart-4",
      remindAt: at(3, "13:45"),
    }),
    ev({
      id: "cal-egitim",
      kind: "EVENT",
      audience: "BRANCH",
      branchId: "nev",
      createdById: "u-mgr",
      title: "Güvenlik eğitimi",
      start: day(8),
      end: day(9),
      allDay: true,
      color: "chart-2",
    }),
    // Kişisel notlar — yalnızca yazanı görür
    ev({
      id: "cal-disci",
      kind: "NOTE",
      audience: "SELF",
      createdById: "u-ahmet",
      title: "Dişçi randevusu",
      note: "Erken çık, 17:30'da orada ol.",
      start: at(2, "17:30"),
      allDay: false,
      color: "sticky-2",
      remindAt: at(2, "17:00"),
    }),
    ev({
      id: "cal-anne",
      kind: "NOTE",
      audience: "SELF",
      createdById: "u-ahmet",
      title: "Annemin doğum günü 🎂",
      start: day(6),
      allDay: true,
      color: "sticky-4",
    }),
    ev({
      id: "cal-muhasebe",
      kind: "NOTE",
      audience: "SELF",
      createdById: "u-owner",
      title: "Muhasebeciyle görüş",
      note: "Yıl sonu kapanışı, SGK bildirgeleri.",
      start: at(1, "11:00"),
      allDay: false,
      color: "sticky-1",
    }),
    ev({
      id: "cal-teklif",
      kind: "NOTE",
      audience: "SELF",
      createdById: "u-owner",
      title: "Teklif dosyasını imzala",
      start: day(0),
      allDay: true,
      color: "sticky-3",
    }),
    ev({
      id: "cal-emre",
      kind: "NOTE",
      audience: "SELF",
      createdById: "u-mgr",
      title: "İzin planını topla",
      start: day(4),
      allDay: true,
      color: "sticky-1",
    }),
  ];
}

function memory(): CalEvent[] {
  return (g.__gunceCalendar ??= seed());
}

type Row = {
  id: string;
  kind: string;
  audience: string;
  branchId: string | null;
  peopleIds: unknown;
  createdById: string;
  title: string;
  note: string | null;
  start: string;
  end: string | null;
  allDay: boolean;
  color: string;
  remindAt: Date | null;
  remindedFor: unknown;
  createdAt: Date;
  updatedAt: Date;
};

function fromRow(r: Row): CalEvent {
  return {
    id: r.id,
    kind: r.kind as CalKind,
    audience: r.audience as Audience,
    branchId: r.branchId ?? undefined,
    peopleIds: Array.isArray(r.peopleIds) ? (r.peopleIds as string[]) : undefined,
    createdById: r.createdById,
    title: r.title,
    note: r.note ?? undefined,
    start: r.start,
    end: r.end ?? undefined,
    allDay: r.allDay,
    color: r.color as CalColor,
    remindAt: r.remindAt?.toISOString(),
    remindedFor: Array.isArray(r.remindedFor) ? (r.remindedFor as string[]) : [],
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

/** Kişinin görebildiği tüm kayıtlar */
export async function listEvents(viewer: Actor, opts: { viewOnly?: boolean } = {}): Promise<CalEvent[]> {
  if (!hasDatabase) return memory().filter((e) => canSee(e, viewer, opts));
  // Kaba süzme veritabanında, kesin karar canSee'de (JSON kişi listesi için)
  const rows = await db().calendarEvent.findMany({
    where: {
      OR: [
        ...(opts.viewOnly ? [] : [{ audience: "SELF", createdById: viewer.id }]),
        { audience: { not: "SELF" }, createdById: viewer.id },
        { audience: "ALL" },
        { audience: "BRANCH", branchId: viewer.branchId },
        { audience: "PEOPLE" },
      ],
    },
    orderBy: { start: "asc" },
  });
  return rows.map(fromRow).filter((e) => canSee(e, viewer, opts));
}

export async function findEvent(id: string): Promise<CalEvent | null> {
  if (!hasDatabase) return memory().find((e) => e.id === id) ?? null;
  const r = await db().calendarEvent.findUnique({ where: { id } });
  return r ? fromRow(r) : null;
}

export async function upsertEvent(e: CalEvent): Promise<CalEvent> {
  if (!hasDatabase) {
    const list = memory();
    const i = list.findIndex((x) => x.id === e.id);
    if (i >= 0) list[i] = e;
    else list.push(e);
    return e;
  }
  const data = {
    kind: e.kind,
    audience: e.audience,
    branchId: e.branchId ?? null,
    peopleIds: e.peopleIds ?? undefined,
    createdById: e.createdById,
    title: e.title,
    note: e.note ?? null,
    start: e.start,
    end: e.end ?? null,
    allDay: e.allDay,
    color: e.color,
    remindAt: e.remindAt ? new Date(e.remindAt) : null,
    remindedFor: e.remindedFor ?? [],
  };
  const r = await db().calendarEvent.upsert({ where: { id: e.id }, create: { id: e.id, ...data }, update: data });
  return fromRow(r);
}

export async function removeEvent(id: string) {
  if (!hasDatabase) {
    const list = memory();
    const i = list.findIndex((x) => x.id === id);
    if (i >= 0) list.splice(i, 1);
    return;
  }
  await db()
    .calendarEvent.delete({ where: { id } })
    .catch(() => undefined);
}

/* ─── Bildirimler ───────────────────────────────────────── */

export async function notify(userIds: string[], n: { title: string; body: string; href: string }) {
  if (!userIds.length) return;
  const now = new Date();
  if (isDemo) {
    const list = demo().notifications;
    for (const userId of userIds) list.unshift({ id: randomUUID(), userId, type: "CALENDAR", ...n, createdAt: now });
    if (list.length > 300) list.length = 300;
    return;
  }
  await db().notification.createMany({
    data: userIds.map((userId) => ({ id: randomUUID(), userId, type: "CALENDAR", ...n, createdAt: now })),
  });
}

/* ─── Maaş günü (şirket ayarı) ──────────────────────────── */

const PAYDAY_KEY = "payday";

export async function getPayday(): Promise<Payday> {
  if (!hasDatabase) return normalizePayday(g.__guncePayday ?? DEFAULT_PAYDAY);
  try {
    const row = await db().setting.findUnique({ where: { key: PAYDAY_KEY } });
    return normalizePayday(row?.value ?? DEFAULT_PAYDAY);
  } catch {
    return { ...DEFAULT_PAYDAY };
  }
}

export async function writePayday(p: Payday, by: string): Promise<Payday> {
  const value = normalizePayday(p);
  if (!hasDatabase) {
    g.__guncePayday = value;
    return value;
  }
  await db().setting.upsert({
    where: { key: PAYDAY_KEY },
    create: { key: PAYDAY_KEY, value, updatedBy: by },
    update: { value, updatedBy: by },
  });
  return value;
}

/* ─── Hatırlatmalar ─────────────────────────────────────── */

/** Bir günden eski kaçırılmış hatırlatmalar artık gönderilmez (uygulama günlerce kapalı kaldıysa) */
const STALE_MS = 24 * 60 * 60 * 1000;

/**
 * Kişinin vakti gelen hatırlatmalarını alır ve "gönderildi" diye işaretler (tekrar gelmez).
 * TODO(canlı): uygulama kapalıyken de bildirim düşsün diye sunucuda dakikalık bir zamanlanmış iş
 * (cron) aynı mantıkla tüm kişiler için çalışmalı; şimdilik açık sekmedeki ReminderRunner tetikler.
 */
export async function takeDue(viewer: Actor, now = new Date()): Promise<CalEvent[]> {
  const t = now.getTime();
  const due = (await listEvents(viewer)).filter((e) => {
    if (!e.remindAt) return false;
    const r = Date.parse(e.remindAt);
    return r <= t && t - r < STALE_MS && !e.remindedFor?.includes(viewer.id);
  });
  for (const e of due) await upsertEvent({ ...e, remindedFor: [...(e.remindedFor ?? []), viewer.id] });
  return due;
}
