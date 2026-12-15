import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import { parseUserAgent } from "@/lib/user-agent";
import type { Notification } from "../types";
import { db } from "../db";
import { isDemo } from "./auth";
import { demo } from "./demo";

/*
 * Güvenlik yardımcıları: yeni cihaz fark etme ve güvenlik bildirimleri.
 *
 * Her tarayıcıya bir kez uzun ömürlü, httpOnly bir "cihaz" çerezi verilir (rastgele, kişiye bağlı değil).
 * Sunucuda yalnızca özeti (SHA-256) tutulur. Bir kişi daha önce görmediğimiz bir cihazdan girerse
 * kişiye "Yeni bir cihazdan giriş" bildirimi düşer. Kişinin İLK cihazı sessizce kaydedilir.
 */

const DEVICE_COOKIE = "gunce-device";
const isProd = process.env.NODE_ENV === "production";
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

/** Bu tarayıcının cihaz kimliği (yoksa oluşturup çereze yazar). Yalnızca Server Action içinde çağrılır. */
async function deviceId() {
  const jar = await cookies();
  const existing = jar.get(DEVICE_COOKIE)?.value;
  if (existing && /^[A-Za-z0-9_-]{20,64}$/.test(existing)) return existing;
  const id = randomBytes(24).toString("base64url");
  jar.set(DEVICE_COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge: 60 * 60 * 24 * 400,
  });
  return id;
}

/**
 * Başarılı girişten hemen sonra çağrılır. Cihaz yeniyse (ve kişinin bildiğimiz başka cihazı varsa)
 * kişiye güvenlik bildirimi yazar. Hata olursa girişi asla bozmaz.
 */
export async function noteLogin(userId: string) {
  try {
    const hash = sha256(await deviceId());
    const device = parseUserAgent((await headers()).get("user-agent"));
    const now = new Date();

    if (isDemo) {
      const all = demo().devices;
      const mine = all.get(userId) ?? new Map();
      all.set(userId, mine);
      const seen = mine.get(hash);
      if (seen) {
        seen.lastSeenAt = now;
        return;
      }
      const isFirst = mine.size === 0;
      mine.set(hash, { label: device.label, firstSeenAt: now, lastSeenAt: now });
      if (!isFirst) pushNotice(userId, device.label, now);
      return;
    }

    const prisma = db();
    const seen = await prisma.knownDevice.findUnique({ where: { userId_deviceHash: { userId, deviceHash: hash } } });
    if (seen) {
      await prisma.knownDevice.update({ where: { id: seen.id }, data: { lastSeenAt: now } });
      return;
    }
    const count = await prisma.knownDevice.count({ where: { userId } });
    await prisma.knownDevice.create({ data: { id: randomUUID(), userId, deviceHash: hash, label: device.label.slice(0, 120) } });
    if (count > 0) {
      const n = notice(userId, device.label, now);
      await prisma.notification.create({ data: { ...n, createdAt: now } });
    }
  } catch (e) {
    console.warn("[Günce] cihaz kaydı yapılamadı", e);
  }
}

function notice(userId: string, label: string, at: Date) {
  return {
    id: `sec-${randomUUID()}`,
    userId,
    type: "SECURITY",
    // Başlık kısa kalsın (bildirim listesinde tek satır); cihaz gövdede
    title: "Yeni bir cihazdan giriş yapıldı",
    body: `${label}. Sen değilsen hemen şifreni değiştir ve o oturumu kapat.`,
    href: "/hesabim#oturumlar",
    createdAt: at,
  };
}

function pushNotice(userId: string, label: string, at: Date) {
  const list = demo().notifications;
  list.unshift(notice(userId, label, at));
  if (list.length > 300) list.length = 300;
}

/** Kişinin sunucudaki güvenlik bildirimleri (en yeni önce, son 20). */
export async function securityNotifications(userId: string): Promise<Notification[]> {
  try {
    const rows = isDemo
      ? demo().notifications.filter((n) => n.userId === userId).slice(0, 20)
      : await db().notification.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 20 });
    return rows.map((n) => ({
      id: n.id,
      type: "SECURITY",
      title: n.title,
      body: n.body,
      href: n.href,
      createdAt: new Date(n.createdAt).toISOString(),
      read: "readAt" in n ? Boolean(n.readAt) : false,
    }));
  } catch {
    return [];
  }
}
