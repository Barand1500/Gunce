"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { can } from "@/server/auth/permissions";
import { getSession, viewOnlyBlock } from "@/server/auth/session";
import { getModules } from "@/server/modules";
import { isYmd, longDay, parseYmd, hhmm, ymd } from "./dates";
import type { Payday } from "./payday";
import {
  activePeople,
  audienceError,
  canEdit,
  findEvent,
  notify,
  recipientsOf,
  removeEvent,
  takeDue,
  upsertEvent,
  writePayday,
} from "./server";
import { ALL_COLORS, type CalEvent } from "./types";

/*
 * Takvim eylemleri. Yetki HER ZAMAN burada, sunucuda denetlenir; arayüzde gizlemek yalnızca kolaylıktır.
 */

type Fail = { ok: false; error: string };

const isoOrDay = z.string().refine((s) => isYmd(s) || !Number.isNaN(Date.parse(s)), "Geçersiz tarih");

const inputSchema = z.object({
  id: z.string().max(64).optional(),
  kind: z.enum(["NOTE", "EVENT", "MEETING"]),
  audience: z.enum(["SELF", "ALL", "BRANCH", "PEOPLE"]),
  branchId: z.string().max(36).optional(),
  peopleIds: z.array(z.string().max(36)).max(500).optional(),
  title: z.string().trim().min(1, "Bir başlık yaz").max(160),
  note: z.string().max(4000).optional(),
  start: isoOrDay,
  end: isoOrDay.optional(),
  allDay: z.boolean(),
  color: z.enum(ALL_COLORS as [string, ...string[]]),
  remindAt: z.string().nullable().optional(),
});

async function actor() {
  const block = await viewOnlyBlock();
  if (block) return { error: block } as const;
  if (!(await getModules()).takvim) return { error: "Takvim modülü kapalı" } as const;
  const s = (await getSession())!;
  return { user: s.user } as const;
}

const dayOf = (s: string) => (isYmd(s) ? s : ymd(new Date(s)));

/** "18 Aralık Cuma · 14:00" */
function whenText(e: CalEvent) {
  const d = dayOf(e.start);
  return e.allDay ? longDay(d) : `${longDay(d)} · ${hhmm(new Date(e.start))}`;
}

/** Kaydet (yeni ya da düzenleme). Paylaşılan kayıtlarda alıcılara bildirim düşer. */
export async function saveEvent(input: unknown): Promise<{ ok: true; event: CalEvent } | Fail> {
  const a = await actor();
  if ("error" in a) return { ok: false, error: a.error! };
  const me = a.user;

  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Geçersiz kayıt" };
  const v = parsed.data;

  // Tarih tutarlılığı
  if (v.allDay ? !isYmd(v.start) || (v.end && !isYmd(v.end)) : isYmd(v.start))
    return { ok: false, error: "Geçersiz tarih" };
  if (v.end && (v.allDay ? v.end < v.start : Date.parse(v.end) < Date.parse(v.start)))
    return { ok: false, error: "Bitiş, başlangıçtan önce olamaz" };
  if (v.allDay && v.end && (parseYmd(v.end).getTime() - parseYmd(v.start).getTime()) / 86_400_000 > 62)
    return { ok: false, error: "En fazla iki ay süren bir kayıt eklenebilir" };
  if (v.remindAt && Number.isNaN(Date.parse(v.remindAt))) return { ok: false, error: "Geçersiz hatırlatma" };

  const people = await activePeople();
  const err = audienceError(me, v, people);
  if (err) return { ok: false, error: err };

  const prev = v.id ? await findEvent(v.id) : null;
  if (v.id && !prev) return { ok: false, error: "Kayıt bulunamadı" };
  if (prev && !canEdit(prev, me)) return { ok: false, error: "Bu kaydı yalnızca ekleyen değiştirebilir" };
  // Kişisel not başkasına dönüştürülemez (ve tersi): gizlilik sözü bozulmasın
  if (prev && (prev.audience === "SELF") !== (v.audience === "SELF"))
    return { ok: false, error: "Kişisel not paylaşılan bir kayda çevrilemez; yenisini ekle" };

  const now = new Date().toISOString();
  const remindAt = v.remindAt || undefined;
  const event: CalEvent = {
    id: prev?.id ?? randomUUID(),
    kind: v.audience === "SELF" && v.kind === "MEETING" ? "EVENT" : v.kind,
    audience: v.audience,
    branchId: v.audience === "BRANCH" ? v.branchId : undefined,
    peopleIds: v.audience === "PEOPLE" ? [...new Set(v.peopleIds)] : undefined,
    createdById: prev?.createdById ?? me.id,
    title: v.title,
    note: v.note?.trim() || undefined,
    start: v.start,
    end: v.end || undefined,
    allDay: v.allDay,
    color: v.color as CalEvent["color"],
    remindAt,
    // Hatırlatma anı değişirse yeniden hatırlatılır
    remindedFor: prev && prev.remindAt === remindAt ? (prev.remindedFor ?? []) : [],
    createdAt: prev?.createdAt ?? now,
    updatedAt: now,
  };
  await upsertEvent(event);

  // Bildirim: yeni paylaşılan kayıtta tüm alıcılara; düzenlemede yalnızca zaman/başlık değiştiyse ve yeni eklenenlere
  if (event.audience !== "SELF") {
    const to = recipientsOf(event, people).filter((id) => id !== me.id);
    const before = prev ? new Set(recipientsOf(prev, people)) : new Set<string>();
    const moved = !!prev && (prev.start !== event.start || prev.end !== event.end || prev.title !== event.title);
    const fresh = to.filter((id) => !before.has(id));
    const href = `/takvim?gun=${dayOf(event.start)}`;
    const what = event.kind === "MEETING" ? "Toplantı" : "Etkinlik";
    await notify(prev ? fresh : to, {
      title: `${me.name.split(" ")[0]} takvimine ekledi: ${event.title}`,
      body: `${what} · ${whenText(event)}`,
      href,
    });
    if (moved)
      await notify(
        to.filter((id) => before.has(id)),
        { title: `Takvim değişti: ${event.title}`, body: `Yeni zaman · ${whenText(event)}`, href },
      );
  }

  revalidatePath("/takvim");
  return { ok: true, event };
}

export async function deleteEvent(id: unknown): Promise<{ ok: true } | Fail> {
  const a = await actor();
  if ("error" in a) return { ok: false, error: a.error! };
  if (typeof id !== "string") return { ok: false, error: "Geçersiz kayıt" };
  const e = await findEvent(id);
  if (!e) return { ok: true };
  if (!canEdit(e, a.user)) return { ok: false, error: "Bu kaydı yalnızca ekleyen silebilir" };
  await removeEvent(id);
  // İleri tarihli paylaşılan kayıt kaldırıldıysa alıcılar haberdar olsun
  if (e.audience !== "SELF" && dayOf(e.start) >= ymd(new Date())) {
    const people = await activePeople();
    await notify(
      recipientsOf(e, people).filter((x) => x !== a.user.id),
      {
        title: `Takvimden kaldırıldı: ${e.title}`,
        body: whenText(e),
        href: `/takvim?gun=${dayOf(e.start)}`,
      },
    );
  }
  revalidatePath("/takvim");
  return { ok: true };
}

/** Vakti gelen hatırlatmalar: zil bildirimi yazılır, toast için liste döner. Bakış modunda çalışmaz. */
export async function takeDueReminders(): Promise<
  { ok: true; due: { id: string; title: string; when: string; href: string }[] } | Fail
> {
  const a = await actor();
  if ("error" in a) return { ok: false, error: a.error! };
  const due = await takeDue(a.user);
  for (const e of due) {
    await notify([a.user.id], { title: `⏰ ${e.title}`, body: whenText(e), href: `/takvim?gun=${dayOf(e.start)}` });
  }
  return {
    ok: true,
    due: due.map((e) => ({ id: e.id, title: e.title, when: whenText(e), href: `/takvim?gun=${dayOf(e.start)}` })),
  };
}

const paydaySchema = z.object({
  day: z.union([z.literal("last"), z.number().int().min(1).max(31)]),
  enabled: z.boolean(),
});

/** Maaş günü (Ayarlar › Çalışma saatleri) — yalnızca patron. Yalnızca gün tutulur, tutar asla. */
export async function savePayday(input: unknown): Promise<{ ok: true; payday: Payday } | Fail> {
  const block = await viewOnlyBlock();
  if (block) return { ok: false, error: block };
  const s = (await getSession())!;
  if (!can(s.user, "settings.manage")) return { ok: false, error: "Maaş gününü yalnızca patron değiştirebilir" };
  const parsed = paydaySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Geçersiz gün" };
  const payday = await writePayday(parsed.data, s.user.id);
  revalidatePath("/takvim");
  revalidatePath("/ayarlar");
  return { ok: true, payday };
}
