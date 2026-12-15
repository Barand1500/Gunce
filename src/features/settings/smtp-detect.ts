"use server";

import { resolveMx } from "node:dns/promises";
import { z } from "zod";
import { can } from "@/server/auth/permissions";
import { getSession } from "@/server/auth/session";

/*
 * Giden posta "Otomatik ayarla": e-posta adresinin alan adından sağlayıcıyı bulur.
 * Önce bilinen ücretsiz posta alan adları; değilse alan adının MX kaydına bakılır
 * (Google Workspace, Microsoft 365, Yandex, Zoho, iCloud…); hiçbiri değilse barındırma
 * firmalarının (cPanel/Plesk) alışılmış adresi mail.<alan-adı> önerilir.
 * Yalnızca alan adı için DNS sorgusu yapılır; adres ya da şifre hiçbir yere gönderilmez.
 */

export type SmtpGuess = {
  host: string;
  port: string;
  security: "SSL/TLS" | "STARTTLS";
  provider: string;
  /** Kullanıcıya küçük not (ör. Gmail için uygulama şifresi) */
  note?: string;
  /** Nasıl bulundu: bilinen alan adı / MX kaydı / tahmin */
  via: "known" | "mx" | "guess";
};

type Result = { ok: true; guess: SmtpGuess } | { ok: false; error: string };

const GMAIL = {
  host: "smtp.gmail.com",
  port: "465",
  security: "SSL/TLS",
  provider: "Gmail",
  note: "Google hesabında iki adımlı doğrulama açıp bir “uygulama şifresi” oluşturman gerekir.",
} as const;
const OUTLOOK = {
  host: "smtp-mail.outlook.com",
  port: "587",
  security: "STARTTLS",
  provider: "Outlook",
} as const;

const KNOWN: Record<string, Omit<SmtpGuess, "via">> = {
  "gmail.com": GMAIL,
  "googlemail.com": GMAIL,
  "outlook.com": OUTLOOK,
  "hotmail.com": OUTLOOK,
  "live.com": OUTLOOK,
  "msn.com": OUTLOOK,
  "yandex.com": { host: "smtp.yandex.com", port: "465", security: "SSL/TLS", provider: "Yandex" },
  "yandex.com.tr": { host: "smtp.yandex.com", port: "465", security: "SSL/TLS", provider: "Yandex" },
  "yandex.ru": { host: "smtp.yandex.com", port: "465", security: "SSL/TLS", provider: "Yandex" },
  "icloud.com": { host: "smtp.mail.me.com", port: "587", security: "STARTTLS", provider: "iCloud" },
  "me.com": { host: "smtp.mail.me.com", port: "587", security: "STARTTLS", provider: "iCloud" },
  "yahoo.com": { host: "smtp.mail.yahoo.com", port: "465", security: "SSL/TLS", provider: "Yahoo" },
  "zoho.com": { host: "smtp.zoho.com", port: "465", security: "SSL/TLS", provider: "Zoho" },
};

/** MX kaydının sonu → sağlayıcı */
const BY_MX: { test: RegExp; guess: Omit<SmtpGuess, "via"> }[] = [
  {
    test: /(^|\.)(google\.com|googlemail\.com)$/,
    guess: { ...GMAIL, provider: "Google Workspace" },
  },
  {
    test: /\.mail\.protection\.outlook\.com$/,
    guess: { host: "smtp.office365.com", port: "587", security: "STARTTLS", provider: "Microsoft 365" },
  },
  { test: /(^|\.)yandex\.(net|ru|com)$/, guess: { host: "smtp.yandex.com", port: "465", security: "SSL/TLS", provider: "Yandex 360" } },
  { test: /(^|\.)zoho\.eu$/, guess: { host: "smtp.zoho.eu", port: "465", security: "SSL/TLS", provider: "Zoho (AB)" } },
  { test: /(^|\.)zoho\.(com|in)$/, guess: { host: "smtp.zoho.com", port: "465", security: "SSL/TLS", provider: "Zoho" } },
  { test: /(^|\.)icloud\.com$/, guess: { host: "smtp.mail.me.com", port: "587", security: "STARTTLS", provider: "iCloud" } },
  {
    test: /(^|\.)(yahoodns\.net)$/,
    guess: { host: "smtp.mail.yahoo.com", port: "465", security: "SSL/TLS", provider: "Yahoo" },
  },
];

const input = z.string().trim().toLowerCase().email().max(254);

/** MX sorgusu: en fazla 2,5 sn beklenir */
async function mxHosts(domain: string) {
  try {
    const rows = await Promise.race([
      resolveMx(domain),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("zaman aşımı")), 2500)),
    ]);
    return rows.sort((a, b) => a.priority - b.priority).map((r) => r.exchange.toLowerCase().replace(/\.$/, ""));
  } catch {
    return [];
  }
}

export async function detectSmtp(email: unknown): Promise<Result> {
  const s = await getSession();
  if (!s || !can(s.user, "settings.manage")) return { ok: false, error: "Bunu yalnızca patron yapabilir" };
  const parsed = input.safeParse(email);
  if (!parsed.success) return { ok: false, error: "Önce geçerli bir e-posta adresi yaz" };
  const domain = parsed.data.split("@")[1];

  const known = KNOWN[domain];
  if (known) return { ok: true, guess: { ...known, via: "known" } };

  const mx = await mxHosts(domain);
  for (const host of mx) {
    const hit = BY_MX.find((x) => x.test.test(host));
    if (hit) return { ok: true, guess: { ...hit.guess, via: "mx" } };
  }

  // Barındırma firmaları (cPanel, Plesk, Türk firmalarının çoğu): mail.<alan-adı>, SSL 465
  return {
    ok: true,
    guess: {
      host: `mail.${domain}`,
      port: "465",
      security: "SSL/TLS",
      provider: mx.length ? "Kendi sunucun" : "Barındırma firması",
      note: mx.length
        ? undefined
        : "Alan adının posta kaydı bulunamadı; barındırma firmanın verdiği adresi kontrol et.",
      via: "guess",
    },
  };
}
