"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { auth, authReady, devOtp, isDemo } from "@/server/auth/auth";
import { DEMO_PASSWORD } from "@/server/auth/demo";
import { createInviteCode, redeemInvite } from "@/server/auth/invites";
import { clear, hit, waitMinutes } from "@/server/auth/limiter";
import { canInvite } from "@/server/auth/permissions";
import { noteLogin } from "@/server/auth/security";
import { getSession, viewOnlyBlock } from "@/server/auth/session";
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
    const res = await auth.api.signInEmail({ body: { email, password, rememberMe: remember }, headers: await headers() });
    clear(`login:${email.toLowerCase()}:${await ip()}`);
    await noteLogin(res.user.id);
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
    const res = await auth.api.signInEmailOTP({ body: { email, otp: code }, headers: await headers() });
    await noteLogin(res.user.id);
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
  const block = await viewOnlyBlock();
  if (block) return { ok: false, error: block };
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
    const signed = await auth.api.signInEmail({ body: { email: res.email, password, rememberMe: true }, headers: await headers() });
    await noteLogin(signed.user.id);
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
    await noteLogin(found.id);
    return { ok: true };
  } catch {
    return { ok: false, error: "Giriş yapılamadı." };
  }
}

/* ── Bakış modu: patron, bir çalışanın ekranını onun gözünden görür ──
 * • Yalnızca patron açabilir; başka bir patronun gözünden bakılamaz.
 * • Patron "Çık" diyene kadar sürer (unutulursa 12 saatte kendiliğinden kapanır). Bu sırada yazma işlemleri engellenir
 *   (sunucuda viewOnlyBlock, arayüzde "Bakış modundasın" uyarısı).
 * • Patronun kendi oturumu imzalı bir çerezde bekler; "Çık" deyince geri döner.
 */

export type ViewAsResult = { ok: true; name: string } | { ok: false; error: string };

export async function viewAs(userId: string): Promise<ViewAsResult> {
  const s = await getSession();
  if (!s || s.user.role !== "OWNER" || s.impersonatedBy) return { ok: false, error: "Bunu yalnızca patron açabilir." };
  if (userId === s.user.id) return { ok: false, error: "Zaten kendi gözünden bakıyorsun 🙂" };
  await authReady();
  const ctx = await auth.$context;
  const target = (await ctx.internalAdapter.findUserById(String(userId))) as
    | ({ id: string; name: string; role?: string; isActive?: boolean } & Record<string, unknown>)
    | null;
  if (!target) return { ok: false, error: "Kişi bulunamadı." };
  if (target.role === "OWNER") return { ok: false, error: "Başka bir patronun gözünden bakılamaz." };
  if (target.isActive === false) return { ok: false, error: "Bu hesap kapalı." };
  try {
    await auth.api.impersonateUser({ body: { userId: target.id }, headers: await headers() });
    console.info(`[Günce] bakış modu: ${s.user.id} → ${target.id}`);
    return { ok: true, name: String(target.name) };
  } catch {
    return { ok: false, error: "Bakış modu açılamadı." };
  }
}

export async function stopViewAs(): Promise<ActionResult> {
  const s = await getSession();
  if (!s?.impersonatedBy) return { ok: true };
  try {
    await auth.api.stopImpersonating({ headers: await headers() });
    console.info(`[Günce] bakış modu bitti: ${s.impersonatedBy} ← ${s.user.id}`);
    return { ok: true };
  } catch {
    // Patronun asıl oturumu bulunamazsa güvenli taraf: bakış oturumunu kapat, yeniden giriş istenir
    try {
      await auth.api.signOut({ headers: await headers() });
    } catch {}
    return { ok: false, error: "Asıl oturumun bulunamadı, tekrar giriş yapman gerekiyor." };
  }
}
