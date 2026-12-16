"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSession, viewOnlyBlock } from "@/server/auth/session";
import { BIO_MAX, cleanTags, isMonthDay, TAG_LEN, TAG_MAX, type ProfilePrefs } from "./profile";
import { writeProfilePrefs } from "./server";

/*
 * Profil vitrini eylemi. Kişi YALNIZCA kendi tercihini değiştirebilir (kimlik oturumdan gelir, girdiden değil).
 * Bakış modunda çalışmaz.
 */

const schema = z.object({
  bio: z.string().trim().max(BIO_MAX, `En fazla ${BIO_MAX} harf`),
  tags: z.array(z.string().trim().min(1).max(TAG_LEN, `Etiket en fazla ${TAG_LEN} harf`)).max(TAG_MAX, `En fazla ${TAG_MAX} etiket`),
  // Yalnızca gün + ay ("AA-GG"); boş = yok. Yıl hiç alınmaz.
  birthday: z.string().refine((v) => v === "" || isMonthDay(v), "Geçersiz tarih"),
  show: z.object({
    iz: z.boolean(),
    projects: z.boolean(),
    thanks: z.boolean(),
    phone: z.boolean(),
    birthday: z.boolean(),
    anniversary: z.boolean(),
  }),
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
  // Kutlama kapalıysa tarih hiç saklanmaz; tarih yoksa kutlama açık kalamaz
  const celebrate = parsed.data.show.birthday && !!parsed.data.birthday;
  const prefs = await writeProfilePrefs(s.user.id, {
    bio,
    tags: cleanTags(parsed.data.tags),
    birthday: celebrate ? parsed.data.birthday : "",
    show: { ...parsed.data.show, birthday: celebrate },
  });
  revalidatePath("/ekip");
  revalidatePath("/panel");
  revalidatePath(`/ekip/${s.user.id}`);
  return { ok: true, prefs };
}
