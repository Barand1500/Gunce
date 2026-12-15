/**
 * Davet türleri ve küçük yardımcılar (istemci + sunucu ortak).
 * Davet oluşturma/doğrulama yalnızca sunucuda yapılır: src/server/auth/invites.ts
 */
export type InviteRole = "EMPLOYEE" | "MANAGER";

export type Invite = {
  name: string;
  email: string;
  title: string;
  role: InviteRole;
  branch: string;
  /** Daveti gönderen */
  by: string;
  /** Son geçerlilik (ms) */
  exp: number;
};

export type InviteLookup =
  | { status: "ok"; invite: Invite }
  | { status: "expired"; invite: Invite }
  | { status: "invalid" };

export const INVITE_DAYS = 7;

const BRANCHES: Record<string, string> = { nev: "Nevşehir", ant: "Antalya" };
export const branchName = (id: string) => BRANCHES[id] ?? id;
export const roleName = (r: InviteRole) => (r === "MANAGER" ? "Şube Müdürü" : "Çalışan");
