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
 *
 * Yığılma olmasın: aynı türden cihazdan (ör. gizli sekmeyle her gün yeniden girilince) son 24 saatte
 * okunmamış bir uyarı zaten varsa yenisi eklenmez; o uyarının saati ve "kaç kez" bilgisi güncellenir.
 */

const REPEAT_WINDOW_MS = 24 * 60 * 60 * 1000;
const SECURITY_TITLE = "Yeni bir cihazdan giriş yapıldı";

function noticeBody(label: string, times: number) {
  const repeat = times > 1 ? ` · son 24 saatte ${times} kez` : "";
  return `${label}${repeat}. Sen değilsen hemen şifreni değiştir ve o oturumu kapat.`;
}

/** Bu uyarı aynı cihaz türü için mi; öyleyse kaç kez sayıldığı */
function sameDevice(body: string, label: string) {
  if (!body.startsWith(`${label}.`) && !body.startsWith(`${label} · `)) return null;
  return Number(/(\d+) kez/.exec(body.slice(label.length))?.[1] ?? 1);
}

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
      const recent = await prisma.notification.findMany({
        where: { userId, type: "SECURITY", readAt: null, createdAt: { gte: new Date(now.getTime() - REPEAT_WINDOW_MS) } },
        orderBy: { createdAt: "desc" },
        take: 10,
      });
      const prev = recent.map((n) => ({ n, times: sameDevice(n.body, device.label) })).find((x) => x.times != null);
      if (prev) {
        await prisma.notification.update({
          where: { id: prev.n.id },
          data: { body: noticeBody(device.label, prev.times! + 1), createdAt: now },
        });
      } else {
        await prisma.notification.create({ data: { ...notice(userId, device.label, now), createdAt: now } });
      }
    }
  } catch (e) {
    console.warn("[Günce] cihaz kaydı yapılamadı", e);
  }
}

function notice(userId: string, label: string, at: Date) {
  return {
    // Sütun 36 karakter: önek eklenmez
    id: randomUUID(),
    userId,
    type: "SECURITY",
    // Başlık kısa kalsın (bildirim listesinde tek satır); cihaz gövdede
    title: SECURITY_TITLE,
    body: noticeBody(label, 1),
    href: "/hesabim#oturumlar",
    createdAt: at,
  };
}

function pushNotice(userId: string, label: string, at: Date) {
  const list = demo().notifications;
  const i = list.findIndex(
    (n) => n.userId === userId && n.type === "SECURITY" && at.getTime() - n.createdAt.getTime() < REPEAT_WINDOW_MS && sameDevice(n.body, label) != null,
  );
  if (i >= 0) {
    // Aynı cihaz türünden tekrar: listede yenisi açılmaz, eskisi güncellenip en üste çıkar
    const [prev] = list.splice(i, 1);
    list.unshift({ ...prev, body: noticeBody(label, sameDevice(prev.body, label)! + 1), createdAt: at });
    return;
  }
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
      // Sunucu bildirimleri: güvenlik uyarıları ve ekipten gelen istekler (ör. e-posta değişikliği)
      type: n.type === "REQUEST" ? ("REQUEST" as const) : n.type === "CALENDAR" ? ("CALENDAR" as const) : n.type === "EXPENSE" ? ("EXPENSE" as const) : n.type === "HANDBOOK" ? ("HANDBOOK" as const) : n.type === "LEAVE" ? ("LEAVE" as const) : n.type === "GOAL" ? ("GOAL" as const) : n.type === "SURVEY" ? ("SURVEY" as const) : ("SECURITY" as const),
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

/**
 * Kişinin kendi hesabındaki güvenlik değişikliği (ör. iki adımlı giriş açıldı/kapandı) için bildirim.
 * Sen değilsen fark et diye: tüm cihazlarında görünür. Hata olursa işlemi bozmaz.
 */
export async function securityNotice(userId: string, title: string, body: string, href = "/hesabim") {
  try {
    const at = new Date();
    const row = { id: randomUUID(), userId, type: "SECURITY", title, body, href, createdAt: at };
    if (isDemo) {
      const list = demo().notifications;
      list.unshift(row);
      if (list.length > 300) list.length = 300;
      return;
    }
    await db().notification.create({ data: row });
  } catch (e) {
    console.warn("[Günce] güvenlik bildirimi yazılamadı", e);
  }
}
