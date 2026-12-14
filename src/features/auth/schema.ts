import { z } from "zod";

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

export type PasswordLoginInput = z.input<typeof passwordLoginSchema>;

export type ActionResult =
  | { ok: true }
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
