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
