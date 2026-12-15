import "server-only";
import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import type { Role } from "../types";
import { db } from "../db";
import { auth, authReady, isDemo } from "./auth";
import { demo } from "./demo";

/**
 * Davetler (sunucu tarafı).
 *
 * • Canlı (veritabanı): kod rastgele 24 bayt; tabloda yalnızca SHA-256 özeti tutulur,
 *   tek kullanımlıktır ve 7 gün geçerlidir.
 * • Demo: veritabanı yok; davet bilgisi linkin içinde taşınır ama sunucu anahtarıyla
 *   İMZALANIR (HMAC) — kimse kendine "müdür" daveti uyduramaz. Kullanılan kodlar bellekte tutulur.
 */

export const INVITE_DAYS = 7;
const DAY = 86_400_000;

export type InviteInfo = {
  name: string;
  email: string;
  title: string;
  role: Exclude<Role, "OWNER">;
  branch: string;
  /** Daveti gönderenin adı */
  by: string;
  /** Son geçerlilik (ms) */
  exp: number;
};

export type InviteLookup =
  | { status: "ok"; invite: InviteInfo }
  | { status: "expired"; invite: InviteInfo }
  | { status: "used" }
  | { status: "invalid" };

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
const b64url = (b: Buffer) => b.toString("base64url");

function signingKey() {
  const key = process.env.BETTER_AUTH_SECRET ?? process.env.AUTH_SECRET;
  if (key) return key;
  // Sabit anahtar yalnızca veritabanısız demo modunda; canlıda BETTER_AUTH_SECRET zorunlu.
  if (!isDemo) throw new Error("BETTER_AUTH_SECRET tanımlı değil");
  return "gunce-yerel-demo-anahtari-canlida-kullanmayin-0001";
}
const sign = (payload: string) => b64url(createHmac("sha256", signingKey()).update(payload).digest()).slice(0, 32);

/* ── Oluşturma ─────────────────────────────────────────────────── */

export async function createInviteCode(
  info: Omit<InviteInfo, "exp" | "by">,
  invitedBy: { id: string; name: string },
): Promise<string> {
  const exp = Date.now() + INVITE_DAYS * DAY;
  if (isDemo) {
    const payload = b64url(
      Buffer.from(JSON.stringify([info.name, info.email, info.title, info.role, info.branch, invitedBy.name, exp]), "utf8"),
    );
    return `${payload}.${sign(payload)}`;
  }
  const code = b64url(randomBytes(24));
  await db().invite.create({
    data: {
      id: randomUUID(),
      codeHash: sha256(code),
      email: info.email.toLowerCase(),
      name: info.name,
      title: info.title,
      role: info.role,
      branchId: info.branch || null,
      invitedById: invitedBy.id,
      expiresAt: new Date(exp),
    },
  });
  return code;
}

/* ── Okuma ─────────────────────────────────────────────────────── */

/** Yalnızca geliştirmede: /davet/ornek ve /davet/suresi-dolmus ile ekranı denemek için. */
function sample(code: string, now: number): InviteLookup | undefined {
  if (process.env.NODE_ENV === "production") return;
  const base = {
    name: "Deniz Yıldız",
    email: "deniz@guzelteknoloji.com",
    title: "Frontend Geliştirici",
    role: "EMPLOYEE" as const,
    branch: "nev",
    by: "Murat Yılmaz",
  };
  if (code === "ornek") return { status: "ok", invite: { ...base, exp: now + 5 * DAY } };
  if (code === "suresi-dolmus") return { status: "expired", invite: { ...base, exp: now - 2 * DAY } };
}

function readSigned(code: string): InviteInfo | null {
  const [payload, sig] = code.split(".");
  if (!payload || !sig) return null;
  const good = sign(payload);
  if (good.length !== sig.length || !timingSafeEqual(Buffer.from(good), Buffer.from(sig))) return null;
  try {
    const [name, email, title, role, branch, by, exp] = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!name || !email || typeof exp !== "number" || (role !== "EMPLOYEE" && role !== "MANAGER")) return null;
    return { name, email, title, role, branch, by, exp };
  } catch {
    return null;
  }
}

export async function lookupInvite(code: string): Promise<InviteLookup> {
  const now = Date.now();
  const s = sample(code, now);
  if (s) return s;

  if (isDemo) {
    const info = readSigned(code);
    if (!info) return { status: "invalid" };
    if (demo().usedInvites.has(code)) return { status: "used" };
    return info.exp < now ? { status: "expired", invite: info } : { status: "ok", invite: info };
  }

  const row = await db().invite.findUnique({ where: { codeHash: sha256(code) }, include: { invitedBy: true } });
  if (!row) return { status: "invalid" };
  if (row.usedAt) return { status: "used" };
  const invite: InviteInfo = {
    name: row.name,
    email: row.email,
    title: row.title,
    role: row.role === "MANAGER" ? "MANAGER" : "EMPLOYEE",
    branch: row.branchId ?? "",
    by: row.invitedBy.name,
    exp: row.expiresAt.getTime(),
  };
  return row.expiresAt.getTime() < now ? { status: "expired", invite } : { status: "ok", invite };
}

/* ── Kabul ─────────────────────────────────────────────────────── */

export type AcceptResult = { ok: true; email: string } | { ok: false; error: string };

/** Daveti doğrular, kişiyi oluşturur, şifresini özetleyip kaydeder ve daveti kapatır. */
export async function redeemInvite(code: string, name: string, password: string): Promise<AcceptResult> {
  await authReady();
  const found = await lookupInvite(code);
  if (found.status === "used") return { ok: false, error: "Bu davet zaten kullanılmış. Giriş yapmayı dene." };
  if (found.status !== "ok") return { ok: false, error: "Davetin süresi dolmuş ya da link bozuk." };
  const info = found.invite;
  const email = info.email.toLowerCase();

  const ctx = await auth.$context;
  if (await ctx.internalAdapter.findUserByEmail(email)) {
    return { ok: false, error: "Bu e-postayla zaten bir hesap var. Giriş yapabilirsin." };
  }

  const user = await ctx.internalAdapter.createUser(
    {
      name,
      email,
      emailVerified: true,
      role: info.role,
      title: info.title,
      branchId: info.branch || null,
      avatar: null,
      isActive: true,
    },
    { method: "admin" },
  );
  await ctx.internalAdapter.linkAccount({
    accountId: user.id,
    providerId: "credential",
    userId: user.id,
    password: await ctx.password.hash(password),
  });

  if (isDemo) demo().usedInvites.add(code);
  else await db().invite.update({ where: { codeHash: sha256(code) }, data: { usedAt: new Date() } });

  return { ok: true, email };
}
