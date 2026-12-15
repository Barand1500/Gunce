"use server";

import { z } from "zod";
import { getSession, viewOnlyBlock } from "@/server/auth/session";
import { HHMM, toMin, type WorkHours } from "./hours";
import { hoursOf, saveHours } from "./server";

/*
 * Mesai saatleri: herkes yalnızca KENDİ saatini değiştirir. Bakış modunda yazılmaz.
 */

type Result = { ok: true; hours: WorkHours } | { ok: false; error: string };

const schema = z
  .object({
    start: z.string().regex(HHMM, "Saat 09:00 biçiminde olmalı"),
    end: z.string().regex(HHMM, "Saat 18:00 biçiminde olmalı"),
    days: z.array(z.number().int().min(0).max(6)).min(1, "En az bir gün seç").max(7),
  })
  .refine((h) => toMin(h.start) < toMin(h.end), { message: "Mesai bitmeden başlayamaz 🙂" })
  .refine((h) => toMin(h.end) - toMin(h.start) >= 30, { message: "Mesai en az yarım saat olmalı" });

export async function getMyWorkHours(): Promise<WorkHours | null> {
  const s = await getSession();
  return s ? hoursOf(s.user.id) : null;
}

export async function saveMyWorkHours(input: unknown): Promise<Result> {
  const block = await viewOnlyBlock();
  if (block) return { ok: false, error: block };
  const s = (await getSession())!;
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Saatler geçersiz" };
  saveHours(s.user.id, parsed.data);
  return { ok: true, hours: hoursOf(s.user.id) };
}
