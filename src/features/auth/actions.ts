"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { auth, authReady, devOtp, isDemo } from "@/server/auth/auth";
import { DEMO_PASSWORD } from "@/server/auth/demo";
import { createInviteCode, redeemInvite } from "@/server/auth/invites";
import { clear, hit, waitMinutes } from "@/server/auth/limiter";
import { canInvite } from "@/server/auth/permissions";
import { getSession } from "@/server/auth/session";
import {
  acceptInviteSchema,
  passwordLoginSchema,
  resetPasswordSchema,
  sendCodeSchema,
  verifyCodeSchema,
  toFieldErrors,
  type ActionResult,
} from "./schema";

/*
 * Giriş eylemleri — Better Auth üzerinden.
 * Hata mesajları bilerek genel tutulur: "bu e-posta kayıtlı mı?" bilgisi dışarı sızmaz.
 */

const isProd = process.env.NODE_ENV === "production";
const BAD_LOGIN = "E-posta ya da şifre hatalı";
const BAD_CODE = "Kod hatalı ya da süresi dolmuş";

async function ip() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "yerel";
}

/** 5 dakikada en fazla `max` deneme (e-posta + IP başına). */
async function limited(kind: string, email: string, max = 8): Promise<ActionResult | null> {
  const key = `${kind}:${email.toLowerCase()}:${await ip()}`;
  if (hit(key, max, 5 * 60_000)) return null;
  return { ok: false, error: `Çok fazla deneme oldu. ${waitMinutes(key)} dakika sonra tekrar dene.` };
}

/** Pasif (işten ayrılmış) hesap giriş yapamaz. */
async function isInactive(email: string) {
  const ctx = await auth.$context;
  const found = await ctx.internalAdapter.findUserByEmail(email.toLowerCase());
  return (found?.user as { isActive?: boolean } | undefined)?.isActive === false;
}

/* ── Şifre ile giriş ─────────────────────────────────────────────── */

export async function loginWithPassword(input: unknown): Promise<ActionResult> {
  const parsed = passwordLoginSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
  const { email, password, remember } = parsed.data;
  const block = await limited("login", email);
  if (block) return block;
  await authReady();
  if (await isInactive(email)) return { ok: false, error: BAD_LOGIN };
  try {
    await auth.api.signInEmail({ body: { email, password, rememberMe: remember }, headers: await headers() });
    clear(`login:${email.toLowerCase()}:${await ip()}`);
    return { ok: true };
  } catch {
    return { ok: false, error: BAD_LOGIN };
  }
}

/* ── E-posta kodu ile giriş ──────────────────────────────────────── */

export async function sendLoginCode(input: unknown): Promise<ActionResult> {
  const parsed = sendCodeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
  const { email } = parsed.data;
  const block = await limited("otp-send", email, 5);
  if (block) return block;
  await authReady();
  try {
    await auth.api.sendVerificationOTP({ body: { email, type: "sign-in" } });
  } catch {
    // Kayıtlı olmayan e-postada da aynı yanıt: hesabın var olup olmadığı sızmasın
  }
  return { ok: true, devCode: devOtp(email, "sign-in") };
}

export async function verifyLoginCode(input: unknown): Promise<ActionResult> {
  const parsed = verifyCodeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
  const { email, code } = parsed.data;
  const block = await limited("otp", email);
  if (block) return block;
  await authReady();
  if (await isInactive(email)) return { ok: false, error: BAD_CODE };
  try {
    await auth.api.signInEmailOTP({ body: { email, otp: code }, headers: await headers() });
    return { ok: true };
  } catch {
    return { ok: false, error: BAD_CODE };
  }
}

/* ── Şifre yenileme ─────────────────────────────────────────────── */

export async function requestPasswordReset(input: unknown): Promise<ActionResult> {
  const parsed = sendCodeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
  const { email } = parsed.data;
  const block = await limited("reset-send", email, 5);
  if (block) return block;
  await authReady();
  try {
    await auth.api.requestPasswordResetEmailOTP({ body: { email } });
  } catch {}
  return { ok: true, devCode: devOtp(email, "forget-password") };
}

export async function verifyResetCode(input: unknown): Promise<ActionResult> {
  const parsed = verifyCodeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
  const { email, code } = parsed.data;
  const block = await limited("reset", email);
  if (block) return block;
  await authReady();
  try {
    await auth.api.checkVerificationOTP({ body: { email, type: "forget-password", otp: code } });
    return { ok: true };
  } catch {
    return { ok: false, error: BAD_CODE };
  }
}

export async function resetPassword(input: unknown): Promise<ActionResult> {
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
  const { email, code, password } = parsed.data;
  const block = await limited("reset", email);
  if (block) return block;
  await authReady();
  try {
    // Şifre sunucuda özetlenir; kişinin diğer açık oturumları kapatılır.
    await auth.api.resetPasswordEmailOTP({ body: { email, otp: code, password } });
    return { ok: true };
  } catch {
    return { ok: false, error: BAD_CODE };
  }
}

/* ── Davet ──────────────────────────────────────────────────────── */

const inviteSchema = z.object({
  name: z.string().trim().min(2),
  email: z.string().trim().email(),
  title: z.string().trim().max(120).default(""),
  role: z.enum(["EMPLOYEE", "MANAGER"]),
  branchId: z.string().trim().max(36).default(""),
});

export type CreateInviteResult = { ok: true; code: string } | { ok: false; error: string };

/** Ekip → kişi ekle → "Davet linki": davet sunucuda oluşturulur. */
export async function createInvite(input: unknown): Promise<CreateInviteResult> {
  const s = await getSession();
  if (!s) return { ok: false, error: "Oturumun kapanmış. Tekrar giriş yap." };
  const parsed = inviteSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Davet bilgileri eksik." };
  const d = parsed.data;
  if (!canInvite(s.user, { role: d.role, branchId: d.branchId })) {
    return { ok: false, error: "Bu kişiyi davet etmeye yetkin yok." };
  }
  const ctx = await auth.$context;
  if (await ctx.internalAdapter.findUserByEmail(d.email.toLowerCase())) {
    return { ok: false, error: "Bu e-postayla zaten bir hesap var." };
  }
  const code = await createInviteCode(
    { name: d.name, email: d.email, title: d.title, role: d.role, branch: d.branchId },
    { id: s.user.id, name: s.user.name },
  );
  return { ok: true, code };
}

export async function acceptInvite(input: unknown): Promise<ActionResult> {
  const parsed = acceptInviteSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
  const { code, name, password } = parsed.data;
  const block = await limited("invite", code.slice(0, 40), 6);
  if (block) return block;
  const res = await redeemInvite(code, name.replace(/\s+/g, " "), password);
  if (!res.ok) return { ok: false, error: res.error };
  try {
    await auth.api.signInEmail({ body: { email: res.email, password, rememberMe: true }, headers: await headers() });
  } catch {
    return { ok: false, error: "Hesabın açıldı ama giriş yapılamadı. Giriş ekranından dene." };
  }
  return { ok: true };
}

/* ── Çıkış ──────────────────────────────────────────────────────── */

export async function signOut(): Promise<ActionResult> {
  await authReady();
  try {
    await auth.api.signOut({ headers: await headers() });
  } catch {}
  return { ok: true };
}

/* ── Demo: hızlı giriş (yalnızca yerelde, veritabanı yokken) ──────── */

export async function quickLogin(userId: string): Promise<ActionResult> {
  if (!isDemo || isProd) return { ok: false, error: "Hızlı giriş kapalı." };
  await authReady();
  const ctx = await auth.$context;
  const found = await ctx.internalAdapter.findUserById(String(userId));
  if (!found) return { ok: false, error: "Kişi bulunamadı." };
  // Biri demo şifresini değiştirdiyse bile hızlı giriş çalışsın
  await ctx.internalAdapter.updatePassword(found.id, await ctx.password.hash(DEMO_PASSWORD));
  try {
    await auth.api.signInEmail({ body: { email: found.email, password: DEMO_PASSWORD, rememberMe: true }, headers: await headers() });
    return { ok: true };
  } catch {
    return { ok: false, error: "Giriş yapılamadı." };
  }
}
