"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSession, viewOnlyBlock } from "@/server/auth/session";
import { BIO_MAX, type ProfilePrefs } from "./profile";
import { writeProfilePrefs } from "./server";

/*
 * Profil vitrini eylemi. Kişi YALNIZCA kendi tercihini değiştirebilir (kimlik oturumdan gelir, girdiden değil).
 * Bakış modunda çalışmaz.
 */

const schema = z.object({
  bio: z.string().trim().max(BIO_MAX, `En fazla ${BIO_MAX} harf`),
  show: z.object({ iz: z.boolean(), projects: z.boolean(), thanks: z.boolean(), phone: z.boolean() }),
});

export async function saveProfilePrefs(
  input: unknown,
): Promise<{ ok: true; prefs: ProfilePrefs } | { ok: false; error: string }> {
  const block = await viewOnlyBlock();
  if (block) return { ok: false, error: block };
  const s = await getSession();
  if (!s) return { ok: false, error: "Oturum bulunamadı" };
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Geçersiz bilgi" };
  // Satır sonu ve yan yana boşluklar tek boşluğa: "Hakkımda" tek satırdır
  const bio = parsed.data.bio.replace(/\s+/g, " ");
  const prefs = await writeProfilePrefs(s.user.id, { bio, show: parsed.data.show });
  revalidatePath("/ekip");
  revalidatePath(`/ekip/${s.user.id}`);
  return { ok: true, prefs };
}
