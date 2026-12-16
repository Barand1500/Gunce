import "server-only";
import { randomUUID } from "node:crypto";
import { isDemo } from "@/server/auth/auth";
import { demo } from "@/server/auth/demo";
import { db, hasDatabase } from "@/server/db";
import { activePeople } from "@/features/expenses/server";
import { HOLIDAYS } from "@/features/calendar/holidays";
import { getHolidays } from "@/features/calendar/holiday-source";
import {
  approversOf,
  canDecide,
  canSeeAway,
  canSeeLeave,
  canSetAllowance,
  visiblePeople,
  type Actor,
  type Person,
} from "./rules";
import {
  addDays,
  coversDay,
  DEFAULT_ALLOWANCE,
  localYmd,
  piggy,
  workdays,
  type HolidayLike,
  type Leave,
  type LeaveKind,
  type LeavePart,
  type LeaveStatus,
} from "./types";

/*
 * İzinler — sunucu tarafı.
 *
 * Veritabanı varsa leave_request tablosu + setting "leaveAllowances"; yoksa (demo modu) bellek (globalThis;
 * sunucu yeniden başlayınca örnek kayıtlara döner). Kim neyi görür burada, SUNUCUDA süzülür: çalışanın
 * tarayıcısına başkasının izin türü ya da notu hiç gitmez; yalnızca "izinde" bilgisi gider.
 */

export { activePeople };

type Store = { leaves: Leave[]; allowances: Record<string, number> };
const g = globalThis as unknown as { __gunceLeaves?: Store };

/** Gün sayımında kullanılan resmî tatiller: bu yıl ve gelecek yıl (izin yıl sonunu aşabilir) */
export async function holidays(): Promise<HolidayLike[]> {
  const y = new Date().getFullYear();
  try {
    const lists = await Promise.all([getHolidays(`${y}-06-01`), getHolidays(`${y + 1}-06-01`)]);
    const map = new Map<string, HolidayLike>();
    for (const h of [...HOLIDAYS, ...lists.flat()]) map.set(h.day, { day: h.day, half: h.half, name: h.name });
    return [...map.values()];
  } catch {
    return HOLIDAYS;
  }
}

/* ─── Örnek veri (demo) ─────────────────────────────────── */

function seed(): Store {
  const today = localYmd(new Date());
  // Bir sonraki Pazartesi'den itibaren n gün (hafta sonuna denk gelmesin)
  const monday = (weeks: number) => {
    const d = new Date();
    d.setHours(12);
    d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7) + weeks * 7);
    return localYmd(d);
  };
  const ago = (n: number) => addDays(today, -n);
  const stamp = (day: string, h = 10) => `${day}T${String(h).padStart(2, "0")}:00:00.000Z`;
  const L = (
    id: string,
    userId: string,
    kind: LeaveKind,
    start: string,
    end: string,
    status: LeaveStatus,
    extra: Partial<Leave> = {},
  ): Leave => {
    const part: LeavePart = extra.part ?? "FULL";
    const created = extra.createdAt ?? stamp(addDays(start < today ? start : today, start < today ? -6 : -1));
    const decided = status === "APPROVED" || status === "REJECTED";
    return {
      id,
      userId,
      kind,
      start,
      end,
      part,
      days: workdays(start, end, part, HOLIDAYS),
      status,
      createdAt: created,
      updatedAt: created,
      ...(decided ? { decidedById: extra.decidedById ?? "u-mgr", decidedAt: created } : {}),
      ...extra,
    };
  };
  const leaves: Leave[] = [
    // Onay bekleyenler: müdürün masasına bir yıllık izin, patronun masasına müdürün yarım günü
    L("lv-demo-1", "u-ahmet", "ANNUAL", monday(1), addDays(monday(1), 2), "PENDING", {
      note: "Ailemin yanına gidiyorum. İşlerimi Can'a devrettim.",
      createdAt: stamp(ago(1), 9),
    }),
    L("lv-demo-2", "u-mgr", "EXCUSE", addDays(monday(0), 3), addDays(monday(0), 3), "PENDING", {
      part: "PM",
      note: "Tapu dairesinde randevum var.",
      createdAt: stamp(today, 8),
    }),
    // Onaylı, yaklaşan
    L("lv-demo-3", "u-zeynep", "ANNUAL", addDays(monday(0), 1), addDays(monday(0), 2), "APPROVED", {
      note: "Kısa bir nefes.",
      decisionNote: "İyi dinlen 🌿",
    }),
    // Bugün raporlu (örnek veride çevrimdışı görünen kişi)
    L("lv-demo-4", "u-selin", "SICK", today, today, "APPROVED", { note: "Grip.", decisionNote: "Geçmiş olsun." }),
    // Geçmiş
    L("lv-demo-5", "u-burak", "ANNUAL", ago(40), ago(36), "APPROVED", { decidedById: "u-mgr" }),
    L("lv-demo-6", "u-elif", "EXCUSE", ago(21), ago(21), "APPROVED", { note: "Kardeşimin nişanı." }),
    L("lv-demo-7", "u-can", "ANNUAL", ago(12), ago(9), "REJECTED", {
      note: "Uzun hafta sonu yapmak istiyorum.",
      decisionNote: "Teslim haftası, bir sonraki haftaya alabilir miyiz?",
    }),
  ];
  return { leaves, allowances: { "u-burak": 20, "u-mgr": 20 } };
}

function memory(): Store {
  return (g.__gunceLeaves ??= seed());
}

/* ─── Satır dönüşümü (veritabanı) ───────────────────────── */

type Row = {
  id: string;
  userId: string;
  kind: string;
  start: string;
  end: string;
  part: string;
  halfDays: number;
  note: string | null;
  status: string;
  decidedById: string | null;
  decidedAt: Date | null;
  decisionNote: string | null;
  createdAt: Date;
  updatedAt: Date;
};
const fromRow = (r: Row): Leave => ({
  id: r.id,
  userId: r.userId,
  kind: r.kind as LeaveKind,
  start: r.start,
  end: r.end,
  part: r.part as LeavePart,
  days: r.halfDays / 2,
  note: r.note ?? undefined,
  status: r.status as LeaveStatus,
  decidedById: r.decidedById ?? undefined,
  decidedAt: r.decidedAt?.toISOString(),
  decisionNote: r.decisionNote ?? undefined,
  createdAt: r.createdAt.toISOString(),
  updatedAt: r.updatedAt.toISOString(),
});

/* ─── Kayıtlar ──────────────────────────────────────────── */

/** Ham liste (süzülmemiş!) — yalnızca sunucu içinde kullanılır */
export async function listLeaves(): Promise<Leave[]> {
  if (!hasDatabase) return memory().leaves;
  const rows = await db().leaveRequest.findMany({ orderBy: { start: "desc" } });
  return rows.map(fromRow);
}

export async function findLeave(id: string): Promise<Leave | null> {
  if (!hasDatabase) return memory().leaves.find((l) => l.id === id) ?? null;
  const r = await db().leaveRequest.findUnique({ where: { id } });
  return r ? fromRow(r) : null;
}

export async function upsertLeave(l: Leave): Promise<Leave> {
  if (!hasDatabase) {
    const list = memory().leaves;
    const i = list.findIndex((x) => x.id === l.id);
    if (i >= 0) list[i] = l;
    else list.unshift(l);
    return l;
  }
  const data = {
    userId: l.userId,
    kind: l.kind,
    start: l.start,
    end: l.end,
    part: l.part,
    halfDays: Math.round(l.days * 2),
    note: l.note ?? null,
    status: l.status,
    decidedById: l.decidedById ?? null,
    decidedAt: l.decidedAt ? new Date(l.decidedAt) : null,
    decisionNote: l.decisionNote ?? null,
  };
  return fromRow(await db().leaveRequest.upsert({ where: { id: l.id }, create: { id: l.id, ...data }, update: data }));
}

/* ─── Yıllık izin hakları ───────────────────────────────── */

const ALLOW_KEY = "leaveAllowances";

export async function listAllowances(): Promise<Record<string, number>> {
  if (!hasDatabase) return memory().allowances;
  try {
    const row = await db().setting.findUnique({ where: { key: ALLOW_KEY } });
    const v = row?.value;
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, number>) : {};
  } catch {
    return {};
  }
}

export async function writeAllowance(userId: string, days: number, by: string) {
  const next = { ...(await listAllowances()), [userId]: days };
  if (!hasDatabase) {
    memory().allowances = next;
    return;
  }
  await db().setting.upsert({
    where: { key: ALLOW_KEY },
    create: { key: ALLOW_KEY, value: next, updatedBy: by },
    update: { value: next, updatedBy: by },
  });
}

export const allowanceOf = (all: Record<string, number>, id: string) =>
  typeof all[id] === "number" ? all[id] : DEFAULT_ALLOWANCE;

/* ─── Bildirimler ───────────────────────────────────────── */

export async function notify(userIds: string[], n: { title: string; body: string; href: string }) {
  const ids = [...new Set(userIds)];
  if (!ids.length) return;
  const now = new Date();
  if (isDemo) {
    const list = demo().notifications;
    for (const userId of ids) list.unshift({ id: randomUUID(), userId, type: "LEAVE", ...n, createdAt: now });
    if (list.length > 300) list.length = 300;
    return;
  }
  await db().notification.createMany({
    data: ids.map((userId) => ({ id: randomUUID(), userId, type: "LEAVE", ...n, createdAt: now })),
  });
}

/* ─── Kişiye göre süzülmüş görünüm ──────────────────────── */

/** Başkasının görebildiği en az bilgi: kim, hangi günler. Tür, not ve durum yok. */
export type Away = { id: string; userId: string; start: string; end: string; part: LeavePart; pending?: boolean };

const toAway = (l: Leave): Away => ({ id: l.id, userId: l.userId, start: l.start, end: l.end, part: l.part });

/**
 * Bir tarih aralığında kim yok. Onaylı izinler herkese (kapsamındaki kişiler için) "izinde" olarak gider;
 * karar verebilen (patron/müdür) bekleyenleri de soluk görür.
 */
export async function awayBetween(viewer: Actor, from: string, to: string): Promise<Away[]> {
  const [all, people] = await Promise.all([listLeaves(), activePeople()]);
  return all
    .filter((l) => l.start <= to && l.end >= from)
    .flatMap((l): Away[] => {
      if (l.status === "APPROVED" && canSeeAway(l, viewer, people)) return [toAway(l)];
      if (l.status === "PENDING" && (l.userId === viewer.id || canDecide(l, viewer, people)))
        return [{ ...toAway(l), pending: true }];
      return [];
    });
}

/** Bugün izinde olanlar (onaylı): Genel bakış ve onay masası için */
export async function awayToday(viewer: Actor, today = localYmd(new Date())) {
  const list = await awayBetween(viewer, today, today);
  return list.filter((a) => !a.pending && coversDay(a, today));
}

/** Karar bekleyen dilekçeler (bakanın karar verebildikleri), en eskisi önce */
export async function pendingFor(viewer: Actor): Promise<Leave[]> {
  const [all, people] = await Promise.all([listLeaves(), activePeople()]);
  return all.filter((l) => canDecide(l, viewer, people)).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** İzinler sayfası: kişinin görebildiği her şey */
export async function scopedLeaves(viewer: Actor, year: number) {
  const [all, people, allowances] = await Promise.all([listLeaves(), activePeople(), listAllowances()]);
  const visible = all.filter((l) => canSeeLeave(l, viewer, people));
  const mineOrTeam = visiblePeople(viewer, people);
  // Kumbaralar: kendi + karar verebildiği / görebildiği kişiler (çalışan yalnızca kendisininkini)
  const piggyPeople =
    viewer.role === "EMPLOYEE"
      ? people.filter((p) => p.id === viewer.id)
      : mineOrTeam.filter((p) => canSeeLeave({ userId: p.id }, viewer, people));
  // Hitap: önce kişinin şube müdürü, yoksa patron
  const approvers = approversOf(viewer.id, people).map((id) => people.find((p) => p.id === id)!);
  const approver = approvers.find((p) => p.role === "MANAGER") ?? approvers[0];
  return {
    approverName: approver?.name ?? null,
    people: mineOrTeam,
    leaves: visible.sort((a, b) => b.start.localeCompare(a.start) || b.createdAt.localeCompare(a.createdAt)),
    pending: visible.filter((l) => canDecide(l, viewer, people)).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    piggies: piggyPeople.map((p) => ({
      userId: p.id,
      editable: canSetAllowance(p.id, viewer, people),
      ...piggy(all, p.id, year, allowanceOf(allowances, p.id)),
    })),
    /** Çalışan için şube arkadaşlarının yalnızca "izinde" bilgisi (bu ay ± 2 ay) */
    away: await awayBetween(viewer, addDays(`${year}-01-01`, -31), addDays(`${year}-12-31`, 31)),
  };
}

export type { Person, Actor };
