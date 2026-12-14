"use server";

import {
  passwordLoginSchema,
  sendCodeSchema,
  verifyCodeSchema,
  toFieldErrors,
  type ActionResult,
} from "./schema";

/*
 * ⚠️ DEMO MODU — Aşama 1'de Better Auth + MySQL ile değiştirilecek.
 * Şu an doğrulama kuralları gerçek, ancak kimlik kontrolü yapılmıyor:
 * geçerli biçimdeki her giriş kabul edilir. Arayüzü denemek içindir.
 */
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function loginWithPassword(input: unknown): Promise<ActionResult> {
  const parsed = passwordLoginSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
  await wait(900);
  // TODO(Aşama 1): auth.api.signInEmail(...)
  return { ok: true };
}

export async function sendLoginCode(input: unknown): Promise<ActionResult> {
  const parsed = sendCodeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
  await wait(800);
  // TODO(Aşama 1): auth.api.sendVerificationOTP({ email, type: "sign-in" })
  return { ok: true };
}

export async function verifyLoginCode(input: unknown): Promise<ActionResult> {
  const parsed = verifyCodeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
  await wait(800);
  // Demo: "000000" hatalı kod örneği olarak reddedilir (hata animasyonunu görmek için)
  if (parsed.data.code === "000000") return { ok: false, error: "Kod hatalı ya da süresi dolmuş" };
  // TODO(Aşama 1): auth.api.signInEmailOTP(...)
  return { ok: true };
}
