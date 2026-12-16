import { z } from "zod";
import { passwordOk } from "./password";

const email = z.string().trim().min(1, "E-posta gerekli").email("Geçerli bir e-posta gir");

export const passwordLoginSchema = z.object({
  email,
  password: z.string().min(1, "Şifre gerekli"),
  remember: z.boolean().default(true),
});

export const sendCodeSchema = z.object({ email });

export const verifyCodeSchema = z.object({
  email,
  code: z.string().regex(/^\d{6}$/, "6 haneli kodu gir"),
});

const newPassword = z
  .string()
  .min(8, "En az 8 karakter")
  .refine(passwordOk, "Balonu biraz daha yükselt: kurallardan en az üçü");

const code = z.string().regex(/^\d{6}$/, "6 haneli kodu gir");

export const resetPasswordSchema = z.object({ email, code, password: newPassword });

export const acceptInviteSchema = z.object({
  code: z.string().min(1),
  name: z
    .string()
    .trim()
    .refine((v) => v.split(/\s+/).length >= 2, "Ad ve soyadını yaz"),
  password: newPassword,
});

export type PasswordLoginInput = z.input<typeof passwordLoginSchema>;

export type ActionResult =
  | {
      ok: true;
      /** Yalnızca geliştirmede: e-postaya giden kod (ekranda gösterilir) */
      devCode?: string;
      /** Şifre doğru ama iki adımlı giriş açık: oturum açılmadı, kod e-postaya gitti */
      twoFactor?: { email: string };
    }
  | { ok: false; error?: string; fieldErrors?: Record<string, string | undefined> };

/** zod hatalarını { alan: "ilk mesaj" } biçimine çevirir. */
export function toFieldErrors(error: z.ZodError) {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}
