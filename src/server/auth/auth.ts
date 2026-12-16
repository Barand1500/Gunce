import "server-only";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { memoryAdapter } from "better-auth/adapters/memory";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { admin, emailOTP } from "better-auth/plugins";
import { createAccessControl } from "better-auth/plugins/access";
import { defaultStatements } from "better-auth/plugins/admin/access";
import { db, hasDatabase } from "../db";
import { demo } from "./demo";
import { secondFactorPassed, twoFactorSince } from "./second-factor";

/**
 * Kimlik doğrulama (Better Auth).
 *
 * • Şifre ile giriş + e-posta kodu ile giriş + kodla şifre yenileme.
 * • Kimse kendi kendine hesap açamaz: hesaplar yalnızca davetle (ya da patron tarafından) oluşur.
 * • Şifreler sunucuda scrypt ile özetlenir; tarayıcıya hiçbir şekilde yazılmaz.
 * • Oturum çerezi httpOnly; oturumlar veritabanında tutulur ve "Hesabım"dan kapatılabilir.
 *
 * DATABASE_URL yoksa DEMO MODU: bellekte örnek kişiler (bkz. ./demo.ts).
 */

export const isDemo = !hasDatabase;

/*
 * Better Auth "admin" eklentisi yalnızca BAKIŞ MODU için kullanılır:
 * patron, patron olmayan birinin ekranını "Çık" diyene kadar onun gözünden görebilir.
 * Diğer yönetim uçlarının (kişi silme, rol verme…) hiçbirine yetki verilmez; bunlar Günce'nin
 * kendi eylemleriyle ve kendi yetki tablosuyla (permissions.ts) yapılır.
 */
const ac = createAccessControl(defaultStatements);
const accessRoles = {
  OWNER: ac.newRole({ user: ["impersonate"], session: [] }),
  MANAGER: ac.newRole({ user: [], session: [] }),
  EMPLOYEE: ac.newRole({ user: [], session: [] }),
};
/** Bakış modu oturumunun ömrü (saniye) */
// Bakış modunda görünür bir süre sınırı yok; yalnızca unutulursa diye 12 saatte kendiliğinden kapanır.
export const VIEW_AS_SECONDS = 12 * 60 * 60;
const isProd = process.env.NODE_ENV === "production";

const baseURL = process.env.BETTER_AUTH_URL ?? process.env.APP_URL ?? "http://localhost:3000";

/** Ek güvenilen adresler (virgülle): ör. sunucunun IP'si ya da ikinci alan adı */
const extraOrigins = (process.env.TRUSTED_ORIGINS ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const secret =
  process.env.BETTER_AUTH_SECRET ??
  process.env.AUTH_SECRET ??
  // Yalnızca demo modu için (veritabanı yok). Veritabanıyla çalışırken BETTER_AUTH_SECRET zorunludur.
  (isDemo ? "gunce-yerel-demo-anahtari-canlida-kullanmayin-0001" : undefined);

/** E-posta kodlarının gönderimi. TODO(Aşama 7): nodemailer + Ayarlar'daki SMTP bilgileri. */
async function deliverOtp(email: string, otp: string, type: string) {
  if (!isProd) {
    demo().otps.set(`${email.toLowerCase()}|${type}`, otp);
    console.info(`[Günce] ${type} kodu → ${email}: ${otp}`);
    return;
  }
  // Canlıda kod asla günlüğe yazılmaz.
  console.warn(`[Günce] ${type} kodu üretildi ama e-posta gönderimi henüz bağlı değil (SMTP, Aşama 7).`);
}

export const auth = betterAuth({
  appName: "Günce",
  baseURL,
  secret,
  database: isDemo ? memoryAdapter(demo().db) : prismaAdapter(db(), { provider: "mysql" }),

  trustedOrigins: async (request) => {
    const list: (string | null)[] = [baseURL, ...extraOrigins];
    // Yerelde ağdaki başka bir cihazdan (ör. telefondan) açıldığında da çalışsın
    if (!isProd && request) list.push(new URL(request.url).origin, request.headers.get("origin"));
    return list;
  },

  user: {
    additionalFields: {
      role: { type: "string", required: false, defaultValue: "EMPLOYEE", input: false },
      title: { type: "string", required: false, defaultValue: "", input: false },
      avatar: { type: "string", required: false, input: false },
      phone: { type: "string", required: false, input: false },
      branchId: { type: "string", required: false, input: false },
      isActive: { type: "boolean", required: false, defaultValue: true, input: false },
      /** İki adımlı giriş: açıldığı an (kapalıysa boş). Bu andan önce verilen "cihazı hatırla" izinleri geçersiz. */
      twoFactorAt: { type: "date", required: false, input: false },
      /** Takvim aboneliği (.ics) bağlantısının sürümü: boş → kapalı; "yenile" bir artırır, eski bağlantı ölür */
      calFeed: { type: "number", required: false, input: false },
    },
  },

  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    revokeSessionsOnPasswordReset: true,
  },

  session: {
    expiresIn: 60 * 60 * 24 * 14, // 14 gün ("Beni hatırla")
    updateAge: 60 * 60 * 24, // her gün kullanıldıkça uzar
  },

  rateLimit: {
    enabled: true,
    window: 60,
    max: 120,
    customRules: {
      "/sign-in/email": { window: 300, max: 8 },
      "/sign-in/email-otp": { window: 300, max: 8 },
      "/email-otp/send-verification-otp": { window: 300, max: 5 },
      "/email-otp/request-password-reset": { window: 300, max: 5 },
    },
  },

  /*
   * İki adımlı giriş açık kişiler: şifreyle ya da yalnızca e-posta koduyla DOĞRUDAN oturum açılamaz.
   * Oturum yalnızca ikinci adım geçildikten sonra sunucu kodundan açılır (two-factor.ts › withSecondFactor).
   * Hata metni yanlış şifre / yanlış kodla aynı: hesabın iki adımlı olup olmadığı dışarı sızmaz.
   */
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/sign-in/email" && ctx.path !== "/sign-in/email-otp") return;
      const email = typeof ctx.body?.email === "string" ? ctx.body.email.toLowerCase() : "";
      if (!email) return;
      const found = await ctx.context.internalAdapter.findUserByEmail(email);
      const user = found?.user as Record<string, unknown> | undefined;
      if (!user || !twoFactorSince(user) || secondFactorPassed(String(user.id))) return;
      throw ctx.path === "/sign-in/email"
        ? new APIError("UNAUTHORIZED", { message: "Invalid email or password" })
        : new APIError("BAD_REQUEST", { message: "Invalid OTP" });
    }),
  },

  plugins: [
    admin({
      ac,
      roles: accessRoles,
      defaultRole: "EMPLOYEE",
      adminRoles: ["OWNER"], // patron başka bir patronun gözünden bakamaz
      impersonationSessionDuration: VIEW_AS_SECONDS,
      bannedUserMessage: "Bu hesap kapalı.",
    }),
    emailOTP({
      otpLength: 6,
      expiresIn: 10 * 60,
      allowedAttempts: 5,
      disableSignUp: true,
      storeOTP: "hashed",
      async sendVerificationOTP({ email, otp, type }) {
        void deliverOtp(email, otp, type);
      },
    }),
    nextCookies(), // her zaman en sonda: Server Action içinden çerez yazabilmek için
  ],
});

/** Demo modunda bellek verisinin hazır olmasını bekler (canlıda anında döner). */
export async function authReady() {
  if (isDemo) await demo().ready;
}

/** Geliştirmede son gönderilen kod (ekranda gösterilir). Canlıda hep undefined. */
export function devOtp(email: string, type: "sign-in" | "forget-password") {
  if (isProd) return undefined;
  return demo().otps.get(`${email.toLowerCase()}|${type}`);
}

export type AuthSession = typeof auth.$Infer.Session;
