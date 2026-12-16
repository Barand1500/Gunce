import "server-only";
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { auth, authReady } from "./auth";
import { demo } from "./demo";

/*
 * İki adımlı giriş (e-posta kodu) — kişi Hesabım'dan açar.
 *
 *  1. Şifre doğru → oturum AÇILMAZ. Kısa ömürlü bir "bekleyen giriş" kaydı oluşur, kimliği httpOnly çerezde,
 *     6 haneli kod e-postaya gider.
 *  2. Kod doğru → oturum açılır. Kod sunucuda yalnızca özetiyle (SHA-256) tutulur, 10 dakika geçerli,
 *     en fazla 5 deneme, tek kullanımlık, karşılaştırma sabit zamanlı.
 *  3. "Bu cihazda 30 gün sorma": imzalı (HMAC) bir çerez. İki adımlı giriş kapatılıp yeniden açılınca
 *     (twoFactorAt değişir) bütün eski izinler kendiliğinden geçersiz olur.
 *
 * Better Auth'un /sign-in/email ve /sign-in/email-otp uçları bu kişiler için kapalıdır (auth.ts › hooks):
 * yalnızca bu dosyadaki `withSecondFactor` içinden, ikinci adım geçildikten sonra oturum açılabilir.
 * Demo "Hızlı giriş" bilerek bu kapının dışında (yalnızca yerelde, veritabanı yokken çalışır).
 */

export const CODE_TTL_MS = 10 * 60_000;
export const MAX_ATTEMPTS = 5;
export const RESEND_COOLDOWN_MS = 60_000;
const TRUST_DAYS = 30;
const CHALLENGE_COOKIE = "gunce-iki-adim";
const isProd = process.env.NODE_ENV === "production";

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64url");

export { secondFactorPassed, twoFactorSince, withSecondFactor } from "./second-factor";

/* ─── Kod üretimi, saklama, doğrulama ───────────────────── */

type Stored = { userId: string; email: string; code: string; attempts: number; sentAt: number; remember?: boolean };

const newCode = () => String(randomInt(0, 1_000_000)).padStart(6, "0");
const codeHash = (code: string, salt: string) => sha256(`${salt}|${code}`);

function sameHash(a: string, b: string) {
  const x = Buffer.from(a, "hex");
  const y = Buffer.from(b, "hex");
  return x.length === y.length && timingSafeEqual(x, y);
}

async function ctx() {
  await authReady();
  return auth.$context;
}

async function save(identifier: string, data: Stored, expiresAt: Date) {
  const c = await ctx();
  await c.internalAdapter.deleteVerificationByIdentifier(identifier);
  await c.internalAdapter.createVerificationValue({ identifier, value: JSON.stringify(data), expiresAt });
}

async function read(identifier: string): Promise<{ data: Stored; expiresAt: Date } | null> {
  const row = await (await ctx()).internalAdapter.findVerificationValue(identifier);
  if (!row) return null;
  try {
    return { data: JSON.parse(row.value) as Stored, expiresAt: new Date(row.expiresAt) };
  } catch {
    return null;
  }
}

/** E-postaya kod gönderimi. TODO(Aşama 7): nodemailer + Ayarlar'daki SMTP. Canlıda kod asla günlüğe yazılmaz. */
async function deliver(email: string, code: string, purpose: "giriş" | "kurulum") {
  if (!isProd) {
    demo().otps.set(`${email.toLowerCase()}|two-factor`, code);
    console.info(`[Günce] iki adımlı ${purpose} kodu → ${email}: ${code}`);
    return;
  }
  console.warn("[Günce] iki adımlı giriş kodu üretildi ama e-posta gönderimi henüz bağlı değil (SMTP, Aşama 7).");
}

/** Geliştirmede son gönderilen kod (ekranda gösterilir). Canlıda hep undefined. */
export function devTwoFactorCode(email: string) {
  return isProd ? undefined : demo().otps.get(`${email.toLowerCase()}|two-factor`);
}

export type CheckResult =
  | { ok: true; data: Stored }
  | { ok: false; reason: "missing" | "expired" | "locked" | "wrong"; left?: number };

/**
 * Kodu doğrular. Kayıt atomik olarak alınır (aynı anda iki tahmin yarışamaz); yanlışsa deneme sayısı
 * artırılıp geri yazılır, doğruysa silinmiş kalır (tek kullanımlık).
 */
async function check(identifier: string, code: string): Promise<CheckResult> {
  const c = await ctx();
  const row = await c.internalAdapter.consumeVerificationValue(identifier);
  if (!row) return { ok: false, reason: "missing" };
  let data: Stored;
  try {
    data = JSON.parse(row.value) as Stored;
  } catch {
    return { ok: false, reason: "missing" };
  }
  if (new Date(row.expiresAt).getTime() < Date.now()) return { ok: false, reason: "expired" };
  if (data.attempts >= MAX_ATTEMPTS) return { ok: false, reason: "locked" };
  if (/^\d{6}$/.test(code) && sameHash(codeHash(code, identifier), data.code)) return { ok: true, data };
  const attempts = data.attempts + 1;
  if (attempts >= MAX_ATTEMPTS) return { ok: false, reason: "locked" };
  await c.internalAdapter.createVerificationValue({
    identifier,
    value: JSON.stringify({ ...data, attempts }),
    expiresAt: new Date(row.expiresAt),
  });
  return { ok: false, reason: "wrong", left: MAX_ATTEMPTS - attempts };
}

/* ─── Giriş: bekleyen giriş (challenge) ─────────────────── */

const loginId = (challenge: string) => `gunce-2fa-giris:${sha256(challenge)}`;

/** Şifre doğrulandıktan sonra: kodu üretir, e-postaya gönderir, bekleyen girişi çereze bağlar */
export async function startLoginChallenge(user: { id: string; email: string }, remember: boolean) {
  const challenge = randomBytes(32).toString("base64url");
  const id = loginId(challenge);
  const code = newCode();
  await save(
    id,
    { userId: user.id, email: user.email, code: codeHash(code, id), attempts: 0, sentAt: Date.now(), remember },
    new Date(Date.now() + CODE_TTL_MS),
  );
  (await cookies()).set(CHALLENGE_COOKIE, challenge, {
    httpOnly: true,
    sameSite: "strict",
    secure: isProd,
    path: "/",
    maxAge: CODE_TTL_MS / 1000,
  });
  await deliver(user.email, code, "giriş");
}

async function challengeCookie() {
  const v = (await cookies()).get(CHALLENGE_COOKIE)?.value;
  return v && /^[A-Za-z0-9_-]{43}$/.test(v) ? v : null;
}

/** Bekleyen girişin e-postası (kod ekranı için) */
export async function pendingLogin(): Promise<{ email: string; sentAt: number } | null> {
  const ch = await challengeCookie();
  if (!ch) return null;
  const r = await read(loginId(ch));
  if (!r || r.expiresAt.getTime() < Date.now()) return null;
  return { email: r.data.email, sentAt: r.data.sentAt };
}

export async function checkLoginCode(code: string): Promise<CheckResult> {
  const ch = await challengeCookie();
  if (!ch) return { ok: false, reason: "missing" };
  const res = await check(loginId(ch), code);
  if (res.ok || res.reason !== "wrong") (await cookies()).delete(CHALLENGE_COOKIE);
  return res;
}

/** Yeni kod: eskisi geçersiz olur, deneme hakkı yenilenir. Bekleme süresi dolmadıysa kalan saniyeyi döner. */
export async function resendLoginCode(): Promise<{ ok: true } | { ok: false; wait?: number; gone?: boolean }> {
  const ch = await challengeCookie();
  if (!ch) return { ok: false, gone: true };
  const id = loginId(ch);
  const r = await read(id);
  if (!r || r.expiresAt.getTime() < Date.now()) return { ok: false, gone: true };
  const wait = r.data.sentAt + RESEND_COOLDOWN_MS - Date.now();
  if (wait > 0) return { ok: false, wait: Math.ceil(wait / 1000) };
  const code = newCode();
  await save(id, { ...r.data, code: codeHash(code, id), attempts: 0, sentAt: Date.now() }, new Date(Date.now() + CODE_TTL_MS));
  (await cookies()).set(CHALLENGE_COOKIE, ch, { httpOnly: true, sameSite: "strict", secure: isProd, path: "/", maxAge: CODE_TTL_MS / 1000 });
  await deliver(r.data.email, code, "giriş");
  return { ok: true };
}

export async function cancelLoginChallenge() {
  const ch = await challengeCookie();
  if (ch) await (await ctx()).internalAdapter.deleteVerificationByIdentifier(loginId(ch));
  (await cookies()).delete(CHALLENGE_COOKIE);
}

/* ─── Kurulum (Hesabım): açmadan önce e-postaya gelen kodu doğrula ─── */

const setupId = (userId: string) => `gunce-2fa-kurulum:${userId}`;

export async function startSetup(user: { id: string; email: string }): Promise<{ ok: true } | { ok: false; wait: number }> {
  const id = setupId(user.id);
  const prev = await read(id);
  const wait = prev ? prev.data.sentAt + RESEND_COOLDOWN_MS - Date.now() : 0;
  if (prev && prev.expiresAt.getTime() > Date.now() && wait > 0) return { ok: false, wait: Math.ceil(wait / 1000) };
  const code = newCode();
  await save(
    id,
    { userId: user.id, email: user.email, code: codeHash(code, id), attempts: 0, sentAt: Date.now() },
    new Date(Date.now() + CODE_TTL_MS),
  );
  await deliver(user.email, code, "kurulum");
  return { ok: true };
}

export async function checkSetupCode(userId: string, code: string) {
  return check(setupId(userId), code);
}

/* ─── "Bu cihazda 30 gün sorma" ─────────────────────────── */

const trustCookie = (userId: string) => `gunce-guven-${sha256(userId).slice(0, 12)}`;

async function trustSig(userId: string, exp: number, since: Date) {
  const secret = (await ctx()).secret;
  return createHmac("sha256", secret).update(`gunce-2fa-guven|${userId}|${exp}|${since.getTime()}`).digest("base64url");
}

export async function trustThisDevice(userId: string, since: Date) {
  const exp = Date.now() + TRUST_DAYS * 86_400_000;
  (await cookies()).set(trustCookie(userId), `${b64(userId)}.${exp}.${await trustSig(userId, exp, since)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge: TRUST_DAYS * 86_400,
  });
}

export async function isTrustedDevice(userId: string, since: Date) {
  const v = (await cookies()).get(trustCookie(userId))?.value;
  const m = v && /^([A-Za-z0-9_-]+)\.(\d{13})\.([A-Za-z0-9_-]{43})$/.exec(v);
  if (!m || Buffer.from(m[1], "base64url").toString("utf8") !== userId) return false;
  const exp = Number(m[2]);
  if (exp < Date.now()) return false;
  const a = Buffer.from(await trustSig(userId, exp, since));
  const b = Buffer.from(m[3]);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function forgetThisDevice(userId: string) {
  (await cookies()).delete(trustCookie(userId));
}
