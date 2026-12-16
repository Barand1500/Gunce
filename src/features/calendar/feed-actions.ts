"use server";

import { headers } from "next/headers";
import { auth, authReady } from "@/server/auth/auth";
import { getSession, viewOnlyBlock } from "@/server/auth/session";
import { getModules } from "@/server/modules";
import { feedToken } from "./feed";

/*
 * Takvim aboneliği eylemleri — yalnızca oturumdaki kişinin KENDİ bağlantısı.
 * Bakış modunda (patron başkasının gözünden bakarken) bağlantı ne gösterilir ne değiştirilir.
 */

export type FeedResult = { ok: true; url: string | null } | { ok: false; error: string };

async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  return process.env.BETTER_AUTH_URL ?? process.env.APP_URL ?? `${proto}://${host}`;
}

async function current() {
  const s = await getSession();
  if (!s) return { error: "Oturumun kapanmış. Tekrar giriş yap." } as const;
  if (s.impersonatedBy) return { error: "Bakış modundasın: abonelik bağlantısı kişinin kendisine özel." } as const;
  if (!(await getModules()).takvim) return { error: "Takvim kapalı." } as const;
  await authReady();
  const ctx = await auth.$context;
  const u = (await ctx.internalAdapter.findUserById(s.user.id)) as Record<string, unknown> | null;
  const v = Number(u?.calFeed);
  // Kapatılınca son sürüm eksi işaretle saklanır: yeniden açınca eski bağlantılar dirilmez
  const last = Number.isInteger(v) ? Math.abs(v) : 0;
  return { userId: s.user.id, version: v > 0 ? v : null, last, ctx } as const;
}

async function urlFor(userId: string, version: number) {
  return `${(await origin()).replace(/\/$/, "")}/api/takvim/${await feedToken(userId, version)}.ics`;
}

/** Kişinin abonelik bağlantısı (kapalıysa null) */
export async function getMyCalendarFeed(): Promise<FeedResult> {
  const c = await current();
  if ("error" in c) return { ok: false, error: c.error! };
  return { ok: true, url: c.version ? await urlFor(c.userId, c.version) : null };
}

/** Aç ya da yenile: yeni sürüm → eski bağlantı anında çalışmaz olur */
export async function renewMyCalendarFeed(): Promise<FeedResult> {
  const block = await viewOnlyBlock();
  if (block) return { ok: false, error: block };
  const c = await current();
  if ("error" in c) return { ok: false, error: c.error! };
  const next = c.last + 1;
  await c.ctx.internalAdapter.updateUser(c.userId, { calFeed: next });
  return { ok: true, url: await urlFor(c.userId, next) };
}

/** Kapat: bağlantı ölür, takvim uygulaması bir sonraki okumada hata alır */
export async function disableMyCalendarFeed(): Promise<FeedResult> {
  const block = await viewOnlyBlock();
  if (block) return { ok: false, error: block };
  const c = await current();
  if ("error" in c) return { ok: false, error: c.error! };
  if (c.version) await c.ctx.internalAdapter.updateUser(c.userId, { calFeed: -c.version });
  return { ok: true, url: null };
}
