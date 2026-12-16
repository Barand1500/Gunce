"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSession, viewOnlyBlock } from "@/server/auth/session";
import { getModules } from "@/server/modules";
import { approversOf, canDecide, canSeeLeave, canSetAllowance } from "./rules";
import {
  activePeople,
  findLeave,
  holidays,
  listLeaves,
  notify,
  teamLeaves,
  upsertLeave,
  writeAllowance,
  type TeamLeave,
} from "./server";
import {
  addDays,
  daysLabel,
  isYmd,
  kindOf,
  localYmd,
  MAX_ALLOWANCE,
  MAX_SPAN,
  rangeLabel,
  spanDays,
  workdays,
  type Leave,
} from "./types";

/*
 * İzinler eylemleri. Yetki HER ZAMAN burada, sunucuda denetlenir; arayüzde gizlemek yalnızca kolaylıktır.
 * Bakış modunda hiçbir eylem çalışmaz.
 */

type Fail = { ok: false; error: string };
const fail = (error: string): Fail => ({ ok: false, error });

async function actor() {
  const block = await viewOnlyBlock();
  if (block) return { error: block } as const;
  if (!(await getModules()).izinler) return { error: "İzinler modülü kapalı" } as const;
  const s = (await getSession())!;
  return { user: s.user } as const;
}

const first = (name: string) => name.split(" ")[0];
const refresh = () => {
  revalidatePath("/izinler");
  revalidatePath("/onay");
  revalidatePath("/takvim");
  revalidatePath("/panel");
};
const href = (l: Pick<Leave, "id">) => `/izinler?dilekce=${l.id}`;

/* ─── Dilekçe ver ───────────────────────────────────────── */

const requestSchema = z.object({
  kind: z.enum(["ANNUAL", "EXCUSE", "SICK", "UNPAID"]),
  start: z.string().refine(isYmd, "Geçersiz tarih"),
  end: z.string().refine(isYmd, "Geçersiz tarih"),
  part: z.enum(["FULL", "AM", "PM"]),
  note: z.string().trim().max(300, "Not en fazla 300 harf").optional(),
});

export async function requestLeave(input: unknown): Promise<{ ok: true; leave: Leave } | Fail> {
  const a = await actor();
  if ("error" in a) return fail(a.error!);
  const parsed = requestSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Geçersiz dilekçe");
  const v = parsed.data;
  // Patron izin dilekçesi vermez: kimseye sormadan izin yapar, takvimine eklemesi yeter
  if (a.user.role === "OWNER") return fail("Patronun izni dilekçeye bağlı değil; takvimine eklemen yeterli 🙂");
  const end = v.part === "FULL" ? v.end : v.start;
  if (end < v.start) return fail("Bitiş, başlangıçtan önce olamaz");
  if (spanDays(v.start, end) > MAX_SPAN) return fail("Tek dilekçe en fazla iki ay sürebilir");
  const today = localYmd(new Date());
  // Sağlık raporu geriye dönük verilebilir (rapor sonradan gelir); diğerleri bugünden itibaren
  const earliest = v.kind === "SICK" ? addDays(today, -30) : today;
  if (v.start < earliest)
    return fail(v.kind === "SICK" ? "Rapor en fazla 30 gün geriye yazılabilir" : "Geçmiş bir güne izin istenemez");
  if (v.start > addDays(today, 366)) return fail("En fazla bir yıl sonrası için izin istenebilir");

  const me = a.user;
  const all = await listLeaves();
  const clash = all.find(
    (l) =>
      l.userId === me.id && (l.status === "PENDING" || l.status === "APPROVED") && l.start <= end && l.end >= v.start,
  );
  if (clash) return fail(`Bu günlerde zaten bir dilekçen var (${rangeLabel(clash)})`);

  const days = workdays(v.start, end, v.part, await holidays());
  if (days === 0) return fail("Seçtiğin günlerin hepsi tatil; izin gerekmiyor 🙂");

  const now = new Date().toISOString();
  const people = await activePeople();
  const approvers = approversOf(me.id, people);
  // Karar verecek kimse yoksa (ör. tek patron): dilekçe bilgi olarak işlenir, takvimde "kim yok"a düşer
  const self = approvers.length === 0;
  const leave: Leave = {
    id: randomUUID(),
    userId: me.id,
    kind: v.kind,
    start: v.start,
    end,
    part: v.part,
    days,
    note: v.note || undefined,
    status: self ? "APPROVED" : "PENDING",
    ...(self ? { decidedById: me.id, decidedAt: now } : {}),
    createdAt: now,
    updatedAt: now,
  };
  await upsertLeave(leave);
  await notify(approvers, {
    title: `${first(me.name)} izin istiyor`,
    // Bildirim metninde tür yazar (yalnızca karar verecek kişilere gider)
    body: `${kindOf(v.kind).label} · ${rangeLabel(leave)} · ${daysLabel(days)}`,
    href: href(leave),
  });
  refresh();
  return { ok: true, leave };
}

/* ─── Ekibin izinleri: arama + sayfa ───────────────────── */

const pageSchema = z.object({
  q: z.string().max(60).optional(),
  status: z.enum(["ALL", "PENDING", "APPROVED", "REJECTED"]).optional(),
  offset: z.number().int().min(0).max(10_000).optional(),
});

/** Okuma: bakış modunda da çalışır. Kapsam sunucuda (teamLeaves) süzülür. */
export async function loadTeamLeaves(
  input: unknown,
): Promise<{ ok: true; rows: TeamLeave[]; total: number; all: number } | Fail> {
  const s = await getSession();
  if (!s) return fail("Oturum bulunamadı");
  if (!(await getModules()).izinler) return fail("İzinler modülü kapalı");
  const parsed = pageSchema.safeParse(input);
  if (!parsed.success) return fail("Geçersiz istek");
  return { ok: true, ...(await teamLeaves(s.user, parsed.data)) };
}

/* ─── Geri çek (karar verilmeden ya da başlamamış onaylı izin) ─── */

export async function cancelLeave(id: string): Promise<{ ok: true; leave: Leave } | Fail> {
  const a = await actor();
  if ("error" in a) return fail(a.error!);
  if (typeof id !== "string" || id.length > 64) return fail("Geçersiz istek");
  const l = await findLeave(id);
  if (!l || l.userId !== a.user.id) return fail("Dilekçe bulunamadı");
  const today = localYmd(new Date());
  if (l.status === "APPROVED" && l.start <= today) return fail("Başlamış bir izin geri çekilemez");
  if (l.status !== "PENDING" && l.status !== "APPROVED") return fail("Bu dilekçe zaten kapanmış");
  const next: Leave = { ...l, status: "CANCELLED", updatedAt: new Date().toISOString() };
  await upsertLeave(next);
  if (l.status === "APPROVED") {
    const people = await activePeople();
    await notify(approversOf(l.userId, people), {
      title: `${first(a.user.name)} iznini geri çekti`,
      body: `${rangeLabel(l)} · ${daysLabel(l.days)}`,
      href: "/izinler",
    });
  }
  refresh();
  return { ok: true, leave: next };
}

/* ─── Karar ─────────────────────────────────────────────── */

const decisionSchema = z.object({
  id: z.string().max(64),
  decision: z.enum(["APPROVED", "REJECTED"]),
  note: z.string().trim().max(300).optional(),
});

export async function decideLeave(input: unknown): Promise<{ ok: true; leave: Leave } | Fail> {
  const a = await actor();
  if ("error" in a) return fail(a.error!);
  const parsed = decisionSchema.safeParse(input);
  if (!parsed.success) return fail("Geçersiz istek");
  const v = parsed.data;
  const [l, people] = await Promise.all([findLeave(v.id), activePeople()]);
  if (!l || !canSeeLeave(l, a.user, people)) return fail("Dilekçe bulunamadı");
  if (l.status !== "PENDING") return fail("Bu dilekçeye zaten karar verilmiş");
  if (!canDecide(l, a.user, people)) return fail("Bu dilekçeye karar veremezsin");
  if (v.decision === "REJECTED" && !v.note) return fail("Geri çevirirken kısa bir not yaz");
  const now = new Date().toISOString();
  const next: Leave = {
    ...l,
    status: v.decision,
    decidedById: a.user.id,
    decidedAt: now,
    decisionNote: v.note || undefined,
    updatedAt: now,
  };
  await upsertLeave(next);
  await notify([l.userId], {
    title: v.decision === "APPROVED" ? "İznin onaylandı 🌴" : "İznin geri çevrildi",
    body:
      v.decision === "APPROVED"
        ? `${rangeLabel(l)} · ${daysLabel(l.days)}.${v.note ? ` ${first(a.user.name)}: “${v.note}”` : " İyi dinlen."}`
        : `${rangeLabel(l)}. ${first(a.user.name)}: “${v.note}”`,
    href: href(l),
  });
  refresh();
  return { ok: true, leave: next };
}

/* ─── Yıllık izin hakkı ─────────────────────────────────── */

const allowanceSchema = z.object({
  userId: z.string().max(36),
  days: z.number().int("Tam gün yaz").min(0).max(MAX_ALLOWANCE, `En fazla ${MAX_ALLOWANCE} gün`),
});

export async function setAllowance(input: unknown): Promise<{ ok: true } | Fail> {
  const a = await actor();
  if ("error" in a) return fail(a.error!);
  const parsed = allowanceSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Geçersiz istek");
  const people = await activePeople();
  if (!people.some((p) => p.id === parsed.data.userId)) return fail("Kişi bulunamadı");
  if (!canSetAllowance(parsed.data.userId, a.user, people)) return fail("Bu kişinin izin hakkını değiştiremezsin");
  await writeAllowance(parsed.data.userId, parsed.data.days, a.user.id);
  refresh();
  return { ok: true };
}
