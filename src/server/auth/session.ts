import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Role, User } from "../types";
import { auth, authReady } from "./auth";

/**
 * Veri erişim katmanının kimlik kapısı (DAL).
 * Oturum her istekte sunucuda okunur ve doğrulanır; sayfalar/eylemler kullanıcıyı yalnızca buradan alır.
 * `cache` → aynı istek içinde birden çok çağrı tek okuma yapar.
 */

export type SessionInfo = {
  user: User;
  sessionId: string;
  expiresAt: string;
  /** Bakış modu: oturumu açan patronun kimliği (yoksa normal oturum) */
  impersonatedBy?: string;
};

const ROLES: Role[] = ["OWNER", "MANAGER", "EMPLOYEE"];

function toUser(u: Record<string, unknown>): User {
  const role = ROLES.includes(u.role as Role) ? (u.role as Role) : "EMPLOYEE";
  return {
    id: String(u.id),
    name: String(u.name ?? ""),
    email: String(u.email ?? ""),
    role,
    title: String(u.title ?? ""),
    branchId: String(u.branchId ?? ""),
    avatar: u.avatar ? String(u.avatar) : undefined,
    phone: u.phone ? String(u.phone) : undefined,
  };
}

/** Oturum (yoksa null). Pasif hesaplar oturumsuz sayılır. */
export const getSession = cache(async (): Promise<SessionInfo | null> => {
  await authReady();
  const res = await auth.api.getSession({ headers: await headers() });
  if (!res) return null;
  const raw = res.user as unknown as Record<string, unknown>;
  if (raw.isActive === false) return null;
  return {
    user: toUser(raw),
    sessionId: res.session.id,
    expiresAt: new Date(res.session.expiresAt).toISOString(),
    impersonatedBy: (res.session as { impersonatedBy?: string | null }).impersonatedBy ?? undefined,
  };
});

/**
 * Oturumdaki kişi; yoksa:
 *  • çerez hiç yoksa → giriş ekranı
 *  • çerez var ama oturum geçersiz (süresi dolmuş / kapatılmış) → çerez temizlenir, "Oturumun uykuya daldı" ekranı
 */
export async function getCurrentUser(): Promise<User> {
  const s = await getSession();
  if (s) return s.user;
  const h = await headers();
  const back = encodeURIComponent(h.get("x-gunce-path") ?? "/panel");
  const hadCookie = /(?:^|;\s*)(?:__Secure-)?better-auth\.session_token=/.test(h.get("cookie") ?? "");
  redirect(hadCookie ? `/api/oturum?geri=${back}` : `/giris?geri=${back}`);
}

/** Yalnızca belirtilen rollere açık sayfalar için: yetkisizse kendi paneline döner. */
export async function requireRole(...roles: Role[]): Promise<User> {
  const user = await getCurrentUser();
  if (!roles.includes(user.role)) redirect("/panel");
  return user;
}

/**
 * Bakış modunda (patron başkasının gözünden bakarken) yazma işlemleri yapılmaz.
 * Yazan her Server Action başta bunu çağırır: engel varsa kullanıcıya gösterilecek mesajı döner.
 */
export async function viewOnlyBlock(): Promise<string | null> {
  const s = await getSession();
  if (!s) return "Oturumun kapanmış. Tekrar giriş yap.";
  return s.impersonatedBy ? "Bakış modundasın: burada yalnızca bakabilirsin." : null;
}
