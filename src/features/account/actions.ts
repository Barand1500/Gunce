"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { avatarById } from "@/components/avatars/presets";
import { describeIp, parseUserAgent, type DeviceKind } from "@/lib/user-agent";
import { auth, authReady } from "@/server/auth/auth";
import { getSession, viewOnlyBlock } from "@/server/auth/session";

/*
 * Hesabım eylemleri — hepsi oturumdaki kişinin KENDİ hesabı üzerinde çalışır.
 * Rol, şube ve e-posta buradan değişmez. Unvanı yalnızca patron (kendi unvanını) yazabilir.
 * Bakış modunda (patron başkasının gözünden bakarken) hiçbir yazma işlemi yapılmaz.
 */

type Result = { ok: true } | { ok: false; error: string };

/* ── Kimlik: ad, telefon, avatar, (patronsa) unvan ───────────────── */

const profileSchema = z.object({
  name: z.string().trim().min(2, "Ad en az 2 harf olmalı").max(120).optional(),
  phone: z
    .string()
    .trim()
    .regex(/^(05\d{9})?$/, "Numara 05 ile başlamalı ve 11 hane olmalı")
    .optional(),
  title: z.string().trim().max(120).optional(),
  avatar: z.string().trim().max(40).optional(),
});

export async function saveProfile(input: unknown): Promise<Result> {
  const block = await viewOnlyBlock();
  if (block) return { ok: false, error: block };
  const s = (await getSession())!;
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Bilgiler geçersiz" };
  const d = parsed.data;
  if (d.avatar && !avatarById(d.avatar)) return { ok: false, error: "Böyle bir avatar yok" };
  if (d.title !== undefined && s.user.role !== "OWNER") return { ok: false, error: "Unvanını patron belirler" };

  const patch: Record<string, string | null> = {};
  if (d.name !== undefined) patch.name = d.name.replace(/\s+/g, " ");
  if (d.phone !== undefined) patch.phone = d.phone || null;
  if (d.title !== undefined) patch.title = d.title;
  if (d.avatar !== undefined) patch.avatar = d.avatar;
  if (!Object.keys(patch).length) return { ok: true };

  await authReady();
  const ctx = await auth.$context;
  await ctx.internalAdapter.updateUser(s.user.id, patch);
  return { ok: true };
}

/* ── Şifre ────────────────────────────────────────────────────── */

const passwordSchema = z.object({
  current: z.string().min(1).max(128),
  next: z.string().min(8).max(128),
  revokeOthers: z.boolean().default(false),
});

export async function changeMyPassword(input: unknown): Promise<Result> {
  const block = await viewOnlyBlock();
  if (block) return { ok: false, error: block };
  const parsed = passwordSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Yeni şifre en az 8 karakter olmalı" };
  const { current, next, revokeOthers } = parsed.data;
  if (current === next) return { ok: false, error: "Yeni şifre eskisinden farklı olmalı" };
  await authReady();
  try {
    // Mevcut şifre sunucuda doğrulanır, yeni şifre özetlenerek yazılır
    await auth.api.changePassword({
      body: { currentPassword: current, newPassword: next, revokeOtherSessions: revokeOthers },
      headers: await headers(),
    });
    return { ok: true };
  } catch {
    return { ok: false, error: "Mevcut şifre doğru değil" };
  }
}

/* ── Açık oturumlar ────────────────────────────────────────────── */

export type MySession = {
  id: string;
  current: boolean;
  kind: DeviceKind;
  label: string;
  place: string;
  createdAt: string;
  lastActive: string;
};

/** Kişinin açık oturumları (bakış modu oturumları listelenmez). Belirteçler tarayıcıya gönderilmez. */
export async function listMySessions(): Promise<MySession[]> {
  const s = await getSession();
  if (!s) return [];
  await authReady();
  const ctx = await auth.$context;
  const now = Date.now();
  const rows = await ctx.internalAdapter.listSessions(s.user.id);
  return rows
    .filter((r) => new Date(r.expiresAt).getTime() > now && !(r as { impersonatedBy?: string | null }).impersonatedBy)
    .map((r) => {
      const d = parseUserAgent(r.userAgent);
      return {
        id: r.id,
        current: r.id === s.sessionId,
        kind: d.kind,
        label: d.label,
        place: describeIp(r.ipAddress),
        createdAt: new Date(r.createdAt).toISOString(),
        lastActive: new Date(r.updatedAt ?? r.createdAt).toISOString(),
      };
    })
    .sort((a, b) => Number(b.current) - Number(a.current) || b.lastActive.localeCompare(a.lastActive));
}

/** Tek bir oturumu kapatır (bu cihaz hariç; çıkış için "Çıkış yap" kullanılır). */
export async function revokeMySession(id: string): Promise<Result> {
  const block = await viewOnlyBlock();
  if (block) return { ok: false, error: block };
  const s = (await getSession())!;
  if (id === s.sessionId) return { ok: false, error: "Bu cihazdan çıkmak için Çıkış yap'ı kullan" };
  const ctx = await auth.$context;
  const row = (await ctx.internalAdapter.listSessions(s.user.id)).find((r) => r.id === id);
  if (!row) return { ok: false, error: "Oturum zaten kapanmış" };
  await ctx.internalAdapter.deleteSession(row.token);
  return { ok: true };
}

/** Bu cihaz dışındaki tüm oturumları kapatır. */
export async function revokeOtherSessions(): Promise<Result & { count?: number }> {
  const block = await viewOnlyBlock();
  if (block) return { ok: false, error: block };
  const s = (await getSession())!;
  const ctx = await auth.$context;
  const others = (await ctx.internalAdapter.listSessions(s.user.id)).filter(
    (r) => r.id !== s.sessionId && !(r as { impersonatedBy?: string | null }).impersonatedBy,
  );
  if (others.length) await ctx.internalAdapter.deleteSessions(others.map((r) => r.token));
  return { ok: true, count: others.length };
}

/** Şifrenin en son değiştiği an (şifre hesabının güncellenme zamanı). */
export async function passwordChangedAt(userId: string): Promise<string | null> {
  const s = await getSession();
  if (!s || s.user.id !== userId) return null;
  const ctx = await auth.$context;
  const acc = (await ctx.internalAdapter.findAccounts(userId)).find((a) => a.providerId === "credential");
  return acc ? new Date(acc.updatedAt).toISOString() : null;
}

/* ── E-posta değişikliği isteği (giriş adresini patron değiştirir) ── */

const emailRequestSchema = z.object({
  email: z.string().trim().toLowerCase().email("Geçerli bir e-posta yaz").max(191),
  note: z.string().trim().max(240, "Not en fazla 240 karakter").optional(),
});

export async function requestEmailChange(input: unknown): Promise<Result> {
  const block = await viewOnlyBlock();
  if (block) return { ok: false, error: block };
  const s = (await getSession())!;
  const parsed = emailRequestSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Bilgiler geçersiz" };
  const { email, note } = parsed.data;
  if (email === s.user.email.toLowerCase()) return { ok: false, error: "Bu zaten şu anki adresin" };
  if (s.user.role === "OWNER") return { ok: false, error: "Patron adresini Ekip sayfasındaki kendi kartından değiştirir" };
  const { sendEmailRequest } = await import("./email-request");
  const sent = await sendEmailRequest({ userId: s.user.id, name: s.user.name, current: s.user.email, next: email, note: note || undefined });
  if (!sent) return { ok: false, error: "İsteği alacak bir patron bulunamadı" };
  return { ok: true };
}

/* ── İki adımlı giriş (e-posta kodu) ─────────────────────────────── */

export type TwoFactorState = { on: boolean; since: string | null };

/** Kişinin iki adımlı giriş durumu */
export async function twoFactorStatus(): Promise<TwoFactorState> {
  const s = await getSession();
  if (!s) return { on: false, since: null };
  await authReady();
  const ctx = await auth.$context;
  const { twoFactorSince } = await import("@/server/auth/two-factor");
  const since = twoFactorSince((await ctx.internalAdapter.findUserById(s.user.id)) as Record<string, unknown> | null);
  return { on: !!since, since: since?.toISOString() ?? null };
}

/** Açmanın ilk adımı: kişinin e-postasına bir kod gönderilir (adresine gerçekten ulaşabildiği doğrulansın) */
export async function startTwoFactorSetup(): Promise<{ ok: true; email: string; devCode?: string } | { ok: false; error: string; wait?: number }> {
  const block = await viewOnlyBlock();
  if (block) return { ok: false, error: block };
  const s = (await getSession())!;
  const { devTwoFactorCode, startSetup } = await import("@/server/auth/two-factor");
  const { hit } = await import("@/server/auth/limiter");
  if (!hit(`2fa-setup:${s.user.id}`, 6, 15 * 60_000)) return { ok: false, error: "Çok fazla kod istendi. Biraz sonra tekrar dene." };
  if ((await twoFactorStatus()).on) return { ok: false, error: "İki adımlı giriş zaten açık" };
  const r = await startSetup({ id: s.user.id, email: s.user.email });
  if (!r.ok) return { ok: false, wait: r.wait, error: `Yeni kod için ${r.wait} saniye bekle` };
  return { ok: true, email: s.user.email, devCode: devTwoFactorCode(s.user.email) };
}

const setupCodeSchema = z.object({ code: z.string().regex(/^\d{6}$/, "6 haneli kodu gir"), trust: z.boolean().default(true) });

/** Kod doğruysa iki adımlı giriş açılır; bu cihaz (istenirse) 30 gün hatırlanır */
export async function confirmTwoFactorSetup(input: unknown): Promise<Result & { restart?: boolean }> {
  const block = await viewOnlyBlock();
  if (block) return { ok: false, error: block };
  const s = (await getSession())!;
  const parsed = setupCodeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "6 haneli kodu gir" };
  const tf = await import("@/server/auth/two-factor");
  const res = await tf.checkSetupCode(s.user.id, parsed.data.code);
  if (!res.ok) {
    if (res.reason === "wrong") return { ok: false, error: res.left === 1 ? "Kod hatalı. Son bir hakkın kaldı." : "Kod hatalı, tekrar dene" };
    return {
      ok: false,
      restart: true,
      error: res.reason === "locked" ? "Çok fazla hatalı deneme. Yeni bir kod iste." : "Kodun süresi doldu. Yeni bir kod iste.",
    };
  }
  const since = new Date();
  await authReady();
  const ctx = await auth.$context;
  await ctx.internalAdapter.updateUser(s.user.id, { twoFactorAt: since });
  if (parsed.data.trust) await tf.trustThisDevice(s.user.id, since);
  const { securityNotice } = await import("@/server/auth/security");
  await securityNotice(
    s.user.id,
    "İki adımlı giriş açıldı",
    "Artık şifrenden sonra e-postana gelen kod da sorulacak. Sen açmadıysan hemen şifreni değiştir.",
  );
  return { ok: true };
}

/** Kapatmak için şifre sorulur (oturumu açık bırakılmış bir cihazdan kapatılamasın) */
export async function disableTwoFactor(input: unknown): Promise<Result> {
  const block = await viewOnlyBlock();
  if (block) return { ok: false, error: block };
  const s = (await getSession())!;
  const parsed = z.object({ password: z.string().min(1, "Şifreni yaz").max(128) }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "Şifreni yaz" };
  const { hit } = await import("@/server/auth/limiter");
  if (!hit(`2fa-off:${s.user.id}`, 6, 15 * 60_000)) return { ok: false, error: "Çok fazla deneme oldu. Biraz sonra tekrar dene." };
  await authReady();
  const ctx = await auth.$context;
  const acc = (await ctx.internalAdapter.findAccounts(s.user.id)).find((a) => a.providerId === "credential");
  const valid = !!acc?.password && (await ctx.password.verify({ hash: acc.password, password: parsed.data.password }));
  if (!valid) return { ok: false, error: "Şifre doğru değil" };
  await ctx.internalAdapter.updateUser(s.user.id, { twoFactorAt: null });
  const { forgetThisDevice } = await import("@/server/auth/two-factor");
  await forgetThisDevice(s.user.id);
  const { securityNotice } = await import("@/server/auth/security");
  await securityNotice(
    s.user.id,
    "İki adımlı giriş kapatıldı",
    "Girişte artık yalnızca şifren soruluyor. Sen kapatmadıysan hemen şifreni değiştir ve yeniden aç.",
  );
  return { ok: true };
}
